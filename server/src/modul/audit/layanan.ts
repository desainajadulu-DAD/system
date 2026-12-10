import { sql, type Kysely, type Transaction } from "kysely";
import type { Basisdata } from "@/db/skema";
import { skemaKueriCariAudit, skemaResponsCariAudit, type EntriAudit } from "@/kontrak/audit/kontrak";
import { buatGalat, validasi } from "@/umum/galat";
import { waktuWib } from "@/umum/waktu";

/**
 * Jejak audit (TASK-014; F-014; APV-03, APV-04, APV-05; R10).
 * `catatAudit()` adalah satu-satunya cara menulis jejak audit dan wajib dipanggil dengan transaksi tindakannya,
 * sehingga bila tindakan gagal, catatannya ikut batal, dan bila tindakan tersimpan, catatannya pasti ada.
 */

export interface EntriBaruAudit {
  /** Akun yang melakukan tindakan; `null` untuk percobaan tanpa akun. */
  pelakuId: string | null;
  /** Kode tindakan huruf besar, misalnya `AKUN_DIBLOKIR`. */
  tindakan: string;
  /** Jenis objek huruf besar, misalnya `PENGGUNA`. */
  jenisObjek: string;
  objekId?: string | null;
  dataSebelum?: Record<string, unknown> | null;
  dataSesudah?: Record<string, unknown> | null;
  alasan?: string | null;
  perangkat?: string | null;
}

/** Nama kunci yang tidak boleh masuk jejak audit (PRD 8.2, skill DAD Postgres bagian 9). */
const KUNCI_RAHASIA = /sandi|token|rahasia|hash|secret|password|otp|^pin$|_pin$|pin_/i;

function bersihkan(nilai: unknown): unknown {
  if (Array.isArray(nilai)) return nilai.map(bersihkan);
  if (nilai !== null && typeof nilai === "object") {
    return Object.fromEntries(
      Object.entries(nilai)
        .filter(([kunci]) => !KUNCI_RAHASIA.test(kunci))
        .map(([kunci, isi]) => [kunci, bersihkan(isi)]),
    );
  }
  return nilai;
}

const keJson = (data: Record<string, unknown> | null | undefined): string | null =>
  data === null || data === undefined ? null : JSON.stringify(bersihkan(data));

/** Tulis satu entri jejak audit di dalam transaksi tindakan. */
export async function catatAudit(trx: Transaction<Basisdata>, entri: EntriBaruAudit): Promise<void> {
  // Penjaga waktu jalan: tipe saja tidak mencegah pemanggil memberi Kysely biasa lewat cast.
  const koneksi: Kysely<Basisdata> = trx;
  if (!koneksi.isTransaction) throw new Error("catatAudit() wajib dipanggil di dalam transaksi tindakan (R10).");
  await trx
    .insertInto("jejak_audit")
    .values({
      pelaku_id: entri.pelakuId,
      tindakan: entri.tindakan,
      jenis_objek: entri.jenisObjek,
      objek_id: entri.objekId ?? null,
      data_sebelum: keJson(entri.dataSebelum),
      data_sesudah: keJson(entri.dataSesudah),
      alasan: entri.alasan?.trim() || null,
      perangkat: entri.perangkat?.trim().slice(0, 200) || null,
    })
    .execute();
}

const BATAS_BAWAAN = 50;
const POLA_KURSOR = /^(\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{6}Z)\|([0-9a-f-]{36})$/;

function bacaKursor(kursor: string): { waktu: string; id: string } {
  const cocok = POLA_KURSOR.exec(Buffer.from(kursor, "base64url").toString("utf8"));
  if (!cocok) throw buatGalat("VALIDASI_GAGAL", "Kursor halaman tidak valid. Ulangi pencarian dari awal.");
  return { waktu: cocok[1], id: cocok[2] };
}

/** GET /api/v1/audit. Kueri berasal dari URL, jadi semua nilai berupa teks. */
export async function cariAudit(
  db: Kysely<Basisdata>,
  kueri: unknown,
): Promise<{ entri: EntriAudit[]; kursorBerikutnya: string | null }> {
  const k = validasi(skemaKueriCariAudit, kueri);
  const batas = k.batas ?? BATAS_BAWAAN;
  const kursor = k.sebelum === undefined ? null : bacaKursor(k.sebelum);

  let q = db
    .selectFrom("jejak_audit as a")
    .leftJoin("pengguna as p", "p.id", "a.pelaku_id")
    .select([
      "a.id",
      "a.dibuat_pada",
      // Waktu mikrodetik untuk kursor; `Date` JavaScript hanya milidetik.
      sql<string>`to_char(a.dibuat_pada AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"')`.as("waktu_kursor"),
      "a.pelaku_id",
      "p.nama as nama_pelaku",
      "a.tindakan",
      "a.jenis_objek",
      "a.objek_id",
      "a.data_sebelum",
      "a.data_sesudah",
      "a.alasan",
      "a.perangkat",
    ]);
  if (k.pelaku !== undefined) q = q.where("a.pelaku_id", "=", k.pelaku);
  if (k.jenisObjek !== undefined) q = q.where("a.jenis_objek", "=", k.jenisObjek);
  if (k.objekId !== undefined) q = q.where("a.objek_id", "=", k.objekId);
  // Rentang tanggal WIB, `sampai` ikut dihitung sampai akhir harinya.
  if (k.dari !== undefined)
    q = q.where("a.dibuat_pada", ">=", sql<Date>`(${k.dari}::date)::timestamp AT TIME ZONE 'Asia/Jakarta'`);
  if (k.sampai !== undefined) {
    q = q.where("a.dibuat_pada", "<", sql<Date>`(${k.sampai}::date + 1)::timestamp AT TIME ZONE 'Asia/Jakarta'`);
  }
  if (kursor) q = q.where(sql<boolean>`(a.dibuat_pada, a.id) < (${kursor.waktu}::timestamptz, ${kursor.id}::uuid)`);

  const baris = await q
    .orderBy("a.dibuat_pada", "desc")
    .orderBy("a.id", "desc")
    .limit(batas + 1)
    .execute();
  const halaman = baris.slice(0, batas);
  const terakhir = halaman.at(-1);

  return skemaResponsCariAudit.parse({
    entri: halaman.map((b) => ({
      id: b.id,
      waktu: waktuWib(b.dibuat_pada),
      pelaku: b.pelaku_id === null ? null : { id: b.pelaku_id, nama: b.nama_pelaku ?? "(akun tidak ditemukan)" },
      tindakan: b.tindakan,
      jenisObjek: b.jenis_objek,
      objekId: b.objek_id,
      dataSebelum: b.data_sebelum,
      dataSesudah: b.data_sesudah,
      alasan: b.alasan,
      perangkat: b.perangkat,
    })),
    kursorBerikutnya:
      baris.length > batas && terakhir
        ? Buffer.from(`${terakhir.waktu_kursor}|${terakhir.id}`).toString("base64url")
        : null,
  });
}
