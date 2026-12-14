import { sql, type Kysely, type Transaction } from "kysely";
import type { Basisdata } from "@/db/skema";
import type { KueriDaftarPenawaran, RingkasPenawaran, ResponsDaftarPenawaran } from "@/kontrak/penawaran/kontrak";
import { buatGalat } from "@/umum/galat";
import { tanggalWib, waktuWib } from "@/umum/waktu";
import { POLA_UUID } from "./baca";

/**
 * Daftar penawaran untuk web manajemen (kontrak `penawaran.daftarPenawaran`, TASK-042a).
 *
 * - Satu baris per penawaran: versi terbarunya. Versi lama tetap bisa dibuka dari rincian.
 * - Status efektif sama dengan `statusEfektif` di `baca.ts`: draf dengan persetujuan diskon yang menunggu dibaca
 *   `MENUNGGU_PERSETUJUAN_INTERNAL`, dan penawaran terkirim yang lewat masa berlakunya (WIB) dibaca `KEDALUWARSA`.
 *   Aturannya ditulis di SQL agar saringan status dan halaman kursor tetap benar.
 * - Halaman memakai kursor (`diubah_pada`, `id`) versi, terbaru lebih dulu.
 */

type Db = Kysely<Basisdata> | Transaction<Basisdata>;

const UKURAN_HALAMAN = 30;

interface Kursor {
  w: string;
  i: string;
}

function bacaKursor(teks: string | undefined): Kursor | null {
  if (teks === undefined) return null;
  try {
    const k = JSON.parse(Buffer.from(teks, "base64url").toString("utf8")) as Partial<Kursor>;
    if (typeof k.w === "string" && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{6}$/.test(k.w) && typeof k.i === "string" && POLA_UUID.test(k.i)) {
      return { w: k.w, i: k.i };
    }
  } catch {
    // Kursor rusak ditolak di bawah.
  }
  throw buatGalat("VALIDASI_GAGAL", "Kursor halaman tidak valid. Muat ulang daftar penawaran.");
}

const tulisKursor = (k: Kursor): string => Buffer.from(JSON.stringify(k), "utf8").toString("base64url");

/** `%` dan `_` di kata cari diperlakukan sebagai huruf biasa. */
const polaCari = (kata: string): string => `%${kata.replace(/[\\%_]/g, (h) => `\\${h}`)}%`;

/** Status efektif versi `v` dalam SQL; sama dengan `statusEfektif` di `baca.ts`. */
const sqlStatusEfektif = (hariIni: string) => sql<RingkasPenawaran["status"]>`CASE
      WHEN v.status = 'DRAF' AND EXISTS (
        SELECT 1 FROM persetujuan ps WHERE ps.id = v.persetujuan_diskon_id AND ps.status = 'MENUNGGU'
      ) THEN 'MENUNGGU_PERSETUJUAN_INTERNAL'
      WHEN v.status = 'TERKIRIM' AND v.berlaku_sampai < ${hariIni}::date THEN 'KEDALUWARSA'
      ELSE v.status END`;

export async function daftarPenawaran(db: Db, kueri: KueriDaftarPenawaran, sekarang = new Date()): Promise<ResponsDaftarPenawaran> {
  const hariIni = tanggalWib(sekarang);
  const kursor = bacaKursor(kueri.kursor);
  const statusEfektif = sqlStatusEfektif(hariIni);

  let q = db
    .selectFrom("versi_penawaran as v")
    .innerJoin("penawaran as p", "p.id", "v.penawaran_id")
    .innerJoin("inquiry as i", "i.id", "p.inquiry_id")
    .innerJoin("pelanggan as g", "g.id", "p.pelanggan_id")
    .leftJoin("pesanan as ps", "ps.versi_penawaran_id", "v.id")
    .select(["v.id", "v.nomor_versi", "v.total_rp", "v.diubah_pada", "p.nomor", "i.id as inquiry_id", "i.nomor as inquiry_nomor"])
    .select(["g.id as pelanggan_id", "g.nama as pelanggan_nama", "g.nama_usaha", "ps.id as pesanan_id", "ps.nomor as pesanan_nomor"])
    .select([
      statusEfektif.as("status_efektif"),
      sql<string | null>`to_char(v.berlaku_sampai, 'YYYY-MM-DD')`.as("berlaku"),
      sql<string>`to_char(v.diubah_pada AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US')`.as("kursor_waktu"),
      sql<("CETAK" | "PROYEK")[]>`ARRAY(SELECT DISTINCT b.jalur FROM item_penawaran b WHERE b.versi_penawaran_id = v.id ORDER BY b.jalur)`.as(
        "jalur",
      ),
    ])
    .where(sql<boolean>`v.nomor_versi = (SELECT max(x.nomor_versi) FROM versi_penawaran x WHERE x.penawaran_id = v.penawaran_id)`);

  if (kueri.status !== undefined) q = q.where(sql<boolean>`(${statusEfektif}) = ${kueri.status}`);
  if (kueri.jalur !== undefined) {
    const jalur = kueri.jalur;
    q = q.where((eb) =>
      eb.exists(eb.selectFrom("item_penawaran as b").select("b.id").whereRef("b.versi_penawaran_id", "=", "v.id").where("b.jalur", "=", jalur)),
    );
  }
  if (kueri.cari !== undefined) {
    const pola = polaCari(kueri.cari);
    q = q.where((eb) =>
      eb.or([eb("p.nomor", "ilike", pola), eb("i.nomor", "ilike", pola), eb("g.nama", "ilike", pola), eb("g.nama_usaha", "ilike", pola)]),
    );
  }
  if (kursor !== null) {
    q = q.where(sql<boolean>`(v.diubah_pada, v.id) < (${kursor.w}::timestamp AT TIME ZONE 'UTC', ${kursor.i}::uuid)`);
  }

  const baris = await q.orderBy("v.diubah_pada", "desc").orderBy("v.id", "desc").limit(UKURAN_HALAMAN + 1).execute();
  const halaman = baris.slice(0, UKURAN_HALAMAN);
  const terakhir = halaman.at(-1);
  return {
    penawaran: halaman.map(
      (v): RingkasPenawaran => ({
        id: v.id,
        nomor: v.nomor,
        versi: v.nomor_versi,
        status: v.status_efektif,
        inquiry: { id: v.inquiry_id, nomor: v.inquiry_nomor },
        pelanggan: { id: v.pelanggan_id, nama: v.pelanggan_nama, namaUsaha: v.nama_usaha },
        jalur: v.jalur,
        totalRp: Number(v.total_rp),
        berlakuSampai: v.berlaku,
        pesanan: v.pesanan_id === null || v.pesanan_nomor === null ? null : { id: v.pesanan_id, nomor: v.pesanan_nomor },
        diubahPada: waktuWib(v.diubah_pada),
      }),
    ),
    kursorBerikutnya: baris.length > UKURAN_HALAMAN && terakhir !== undefined ? tulisKursor({ w: terakhir.kursor_waktu, i: terakhir.id }) : null,
  };
}

export interface KonteksPenawaran {
  /** Id penawaran (bukan id versi); dipakai `POST /penawaran/{id}/pesanan`. */
  penawaranId: string;
  /** Semua versi penawaran ini, terbaru lebih dulu, untuk pemilih versi di rincian. */
  versi: { id: string; versi: number; status: RingkasPenawaran["status"] }[];
  /** Pesanan yang sudah dibuat dari penawaran ini; `null` bila belum. */
  pesanan: { id: string; nomor: string } | null;
}

/** Keterangan pendamping rincian penawaran untuk web manajemen: daftar versi dan pesanan yang sudah dibuat. */
export async function bacaKonteksPenawaran(db: Db, versiId: string, sekarang = new Date()): Promise<KonteksPenawaran> {
  if (!POLA_UUID.test(versiId)) throw buatGalat("TIDAK_DITEMUKAN", "Penawaran tidak ditemukan.");
  const asal = await db.selectFrom("versi_penawaran").select("penawaran_id").where("id", "=", versiId).executeTakeFirst();
  if (asal === undefined) throw buatGalat("TIDAK_DITEMUKAN", "Penawaran tidak ditemukan.");
  const [versi, pesanan] = await Promise.all([
    db
      .selectFrom("versi_penawaran as v")
      .select(["v.id", "v.nomor_versi"])
      .select(sqlStatusEfektif(tanggalWib(sekarang)).as("status_efektif"))
      .where("v.penawaran_id", "=", asal.penawaran_id)
      .orderBy("v.nomor_versi", "desc")
      .execute(),
    db.selectFrom("pesanan").select(["id", "nomor"]).where("penawaran_id", "=", asal.penawaran_id).executeTakeFirst(),
  ]);
  return {
    penawaranId: asal.penawaran_id,
    versi: versi.map((v) => ({ id: v.id, versi: v.nomor_versi, status: v.status_efektif })),
    pesanan: pesanan ?? null,
  };
}
