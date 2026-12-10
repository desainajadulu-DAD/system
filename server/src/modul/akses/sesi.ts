import { createHash, randomBytes } from "node:crypto";
import { sql, type Kysely, type Transaction } from "kysely";
import type { z } from "zod";
import { denganTransaksi } from "@/db/transaksi";
import type { Basisdata } from "@/db/skema";
import {
  skemaPeran,
  skemaPermintaanMasuk,
  skemaResponsMasuk,
  skemaResponsSesi,
  type ResponsMasuk,
} from "@/kontrak/akses/kontrak";
import { skemaPermintaanAlasan, type DetailPengguna } from "@/kontrak/pengguna/kontrak";
import { buatGalat, validasi, type KodeGalat } from "@/umum/galat";
import { waktuWib } from "@/umum/waktu";
import { catatAudit, type EntriBaruAudit } from "@/modul/audit/layanan";
import { ambilDetailPengguna } from "./baca-pengguna";
import { cocokkanKataSandi, hashKataSandi } from "./kata-sandi";

/**
 * Login, sesi, kunci gagal login, dan blokir jarak jauh (TASK-011; F-010, F-012; AKS-02, AKS-04, AKS-06; PRD 8.2).
 *
 * - Token sesi acak 32 byte; basis data hanya menyimpan SHA-256-nya.
 * - 5 kali kata sandi salah berturut-turut mengunci akun 15 menit (sesuai pesan `AKUN_TERKUNCI`).
 *   Hitungan gagal disimpan (commit) sebelum galat dikirim, jadi galat tidak membatalkan hitungannya.
 * - Owner dan Manager wajib verifikasi dua langkah (AKS-03): mereka mendapat token tantangan, bukan sesi.
 *   Pemeriksaan kodenya dibuat di TASK-012.
 * - Hak akses endpoint (hanya Owner untuk blokir, N16) diperiksa di route; pemeriksa umum dibuat di TASK-013.
 */

export const BATAS_GAGAL_MASUK = 5;
export const MENIT_KUNCI = 15;
/** Masa sesi 30 hari, keputusan Owner 10 Desember 2026 (N12). Dipindah ke pengaturan di TASK-015. */
export const HARI_SESI = 30;
/** Masa token tantangan dua langkah (keputusan teknis): cukup untuk membuka aplikasi autentikator. */
export const MENIT_TANTANGAN = 5;
/** Waktu terakhir dipakai cukup diperbarui sekali per 5 menit agar setiap permintaan tidak menulis ke basis data. */
const MENIT_JEDA_TERAKHIR_DIPAKAI = 5;

const PERAN_DUA_LANGKAH = new Set(["OWNER", "MANAGER"]);

/** Tindakan modul akses di jejak audit; objeknya selalu akun (`PENGGUNA`). */
export type TindakanAuditAkses =
  | "MASUK_BERHASIL"
  | "MASUK_GAGAL"
  | "AKUN_TERKUNCI"
  | "TANTANGAN_DUA_LANGKAH_DIBUAT"
  | "KELUAR"
  | "SESI_DICABUT"
  | "AKUN_DIBLOKIR"
  | "AKUN_DIBUKA"
  | "DUA_LANGKAH_DIDAFTARKAN"
  | "DUA_LANGKAH_DIAKTIFKAN"
  | "KODE_VERIFIKASI_SALAH"
  | "KODE_CADANGAN_DIPAKAI";

/**
 * Catat tindakan akses ke jejak audit di transaksi yang sama (TASK-014). Nomor HP dan kata sandi tidak pernah
 * ikut dicatat; `penggunaId` kosong bila nomor HP tidak terdaftar.
 */
export function auditAkun(
  trx: Transaction<Basisdata>,
  tindakan: TindakanAuditAkses,
  penggunaId: string | null,
  pelakuId: string | null,
  opsi: Pick<EntriBaruAudit, "dataSebelum" | "dataSesudah" | "alasan" | "perangkat"> = {},
): Promise<void> {
  return catatAudit(trx, { pelakuId, tindakan, jenisObjek: "PENGGUNA", objekId: penggunaId, ...opsi });
}

export function buatToken(): string {
  return randomBytes(32).toString("base64url");
}

export function hashToken(token: string): Buffer {
  return createHash("sha256").update(token, "utf8").digest();
}

/** Nomor HP disimpan selalu `08…` (trigger basis data); masukan `628…`/`+628…` diubah sama. */
function normalkanNomorHp(nomorHp: string): string {
  return nomorHp.replace(/^\+?62/, "0");
}

let hashTiruan: Promise<string> | undefined;
/** Hash pengganti agar nomor tidak terdaftar memakan waktu sama dengan kata sandi salah. */
function ambilHashTiruan(): Promise<string> {
  hashTiruan ??= hashKataSandi(buatToken());
  return hashTiruan;
}

type HasilMasuk = { ok: true; respons: ResponsMasuk } | { ok: false; kode: KodeGalat };

/**
 * Baris penguncian akun, dibuat bila belum ada lalu dikunci `FOR UPDATE` agar percobaan bersamaan
 * (kata sandi maupun kode dua langkah) dihitung berurutan.
 */
export async function kunciPenguncian(
  trx: Transaction<Basisdata>,
  penggunaId: string,
): Promise<{ gagal_berturut: number; terkunci: boolean }> {
  await trx
    .insertInto("penguncian_masuk")
    .values({ pengguna_id: penggunaId })
    .onConflict((oc) => oc.column("pengguna_id").doNothing())
    .execute();
  return trx
    .selectFrom("penguncian_masuk")
    .select(["gagal_berturut", sql<boolean>`coalesce(terkunci_sampai > now(), false)`.as("terkunci")])
    .where("pengguna_id", "=", penggunaId)
    .forUpdate()
    .executeTakeFirstOrThrow();
}

/** Simpan hitungan gagal; `kunci` mengunci akun selama {@link MENIT_KUNCI} menit. */
export async function tulisPenguncian(
  trx: Transaction<Basisdata>,
  penggunaId: string,
  gagal: number,
  kunci: boolean,
): Promise<void> {
  await trx
    .updateTable("penguncian_masuk")
    .set({
      gagal_berturut: gagal,
      terkunci_sampai: kunci ? sql<Date>`now() + make_interval(mins => ${MENIT_KUNCI})` : null,
      diubah_pada: sql<Date>`now()`,
      versi: sql<number>`versi + 1`,
    })
    .where("pengguna_id", "=", penggunaId)
    .execute();
}

/** POST /api/v1/akses/masuk. Melempar `GalatAplikasi` untuk setiap penolakan. */
export async function masuk(db: Kysely<Basisdata>, masukan: unknown): Promise<ResponsMasuk> {
  const data = validasi(skemaPermintaanMasuk, masukan);
  const namaPerangkat = data.namaPerangkat.trim();
  if (namaPerangkat === "") throw buatGalat("VALIDASI_GAGAL", "Nama perangkat wajib diisi.");
  const hasil = await denganTransaksi(db, async (trx): Promise<HasilMasuk> => {
    const akun = await trx
      .selectFrom("pengguna as p")
      .innerJoin("peran_pengguna as pp", "pp.pengguna_id", "p.id")
      .innerJoin("peran as r", "r.id", "pp.peran_id")
      .select(["p.id", "p.nama", "p.status", "p.kata_sandi_hash", "r.kode as peran"])
      .where("p.nomor_hp", "=", normalkanNomorHp(data.nomorHp))
      .executeTakeFirst();

    if (!akun) {
      await cocokkanKataSandi(data.kataSandi, await ambilHashTiruan());
      await auditAkun(trx, "MASUK_GAGAL", null, null, {
        perangkat: namaPerangkat,
        dataSesudah: { sebab: "NOMOR_TIDAK_TERDAFTAR" },
      });
      return { ok: false, kode: "KREDENSIAL_SALAH" };
    }

    const kunci = await kunciPenguncian(trx, akun.id);
    if (kunci.terkunci) return { ok: false, kode: "AKUN_TERKUNCI" };

    if (!(await cocokkanKataSandi(data.kataSandi, akun.kata_sandi_hash))) {
      const gagal = kunci.gagal_berturut + 1;
      if (gagal >= BATAS_GAGAL_MASUK) {
        await tulisPenguncian(trx, akun.id, 0, true);
        await auditAkun(trx, "AKUN_TERKUNCI", akun.id, null, {
          perangkat: namaPerangkat,
          dataSesudah: { menit: MENIT_KUNCI, sebab: "KATA_SANDI_SALAH" },
        });
        return { ok: false, kode: "AKUN_TERKUNCI" };
      }
      await tulisPenguncian(trx, akun.id, gagal, false);
      await auditAkun(trx, "MASUK_GAGAL", akun.id, null, {
        perangkat: namaPerangkat,
        dataSesudah: { gagalBerturut: gagal },
      });
      return { ok: false, kode: "KREDENSIAL_SALAH" };
    }

    if (akun.status === "DIBLOKIR") return { ok: false, kode: "AKUN_DIBLOKIR" };
    if (akun.status === "NONAKTIF") return { ok: false, kode: "AKUN_NONAKTIF" };

    if (PERAN_DUA_LANGKAH.has(akun.peran)) {
      const token = buatToken();
      const tantangan = await trx
        .insertInto("tantangan_dua_langkah")
        .values({
          pengguna_id: akun.id,
          token_hash: hashToken(token),
          nama_perangkat: namaPerangkat,
          kedaluwarsa_pada: sql<Date>`now() + make_interval(mins => ${MENIT_TANTANGAN})`,
          dibuat_oleh: akun.id,
        })
        .returning("kedaluwarsa_pada")
        .executeTakeFirstOrThrow();
      await auditAkun(trx, "TANTANGAN_DUA_LANGKAH_DIBUAT", akun.id, akun.id, { perangkat: namaPerangkat });
      return {
        ok: true,
        respons: {
          langkah: "verifikasi_dua_langkah",
          tokenTantangan: token,
          kedaluwarsa: waktuWib(tantangan.kedaluwarsa_pada),
        },
      };
    }

    // Untuk Owner dan Manager hitungan gagal baru dikosongkan setelah kode dua langkah benar; bila dikosongkan di
    // sini, penyerang yang tahu kata sandi bisa menebak kode tanpa pernah terkunci.
    if (kunci.gagal_berturut > 0) await tulisPenguncian(trx, akun.id, 0, false);
    const sesi = await buatSesi(trx, akun.id, namaPerangkat);
    await auditAkun(trx, "MASUK_BERHASIL", akun.id, akun.id, { perangkat: namaPerangkat });
    return {
      ok: true,
      respons: {
        langkah: "selesai",
        sesi: {
          token: sesi.token,
          kedaluwarsa: sesi.kedaluwarsa,
          pengguna: {
            id: akun.id,
            nama: akun.nama,
            peran: skemaPeran.parse(akun.peran),
          },
        },
      },
    };
  });

  if (!hasil.ok) throw buatGalat(hasil.kode);
  return skemaResponsMasuk.parse(hasil.respons);
}

/**
 * Buat sesi baru untuk akun yang sudah lolos login (dipakai juga oleh verifikasi dua langkah, TASK-012).
 * Perangkat dengan nama sama dipakai ulang agar daftar perangkat di layar Owner tidak berlipat.
 */
export async function buatSesi(
  trx: Transaction<Basisdata>,
  penggunaId: string,
  namaPerangkat: string,
): Promise<{ token: string; kedaluwarsa: string }> {
  const ada = await trx
    .selectFrom("perangkat")
    .select("id")
    .where("pengguna_id", "=", penggunaId)
    .where("nama", "=", namaPerangkat)
    .orderBy("dibuat_pada", "desc")
    .executeTakeFirst();
  const perangkatId =
    ada?.id ??
    (
      await trx
        .insertInto("perangkat")
        .values({
          pengguna_id: penggunaId,
          nama: namaPerangkat,
          dibuat_oleh: penggunaId,
        })
        .returning("id")
        .executeTakeFirstOrThrow()
    ).id;

  const token = buatToken();
  const sesi = await trx
    .insertInto("sesi")
    .values({
      pengguna_id: penggunaId,
      perangkat_id: perangkatId,
      token_hash: hashToken(token),
      kedaluwarsa_pada: sql<Date>`now() + make_interval(days => ${HARI_SESI})`,
      dibuat_oleh: penggunaId,
    })
    .returning("kedaluwarsa_pada")
    .executeTakeFirstOrThrow();
  await trx
    .updateTable("pengguna")
    .set({ terakhir_aktif_pada: sql<Date>`now()` })
    .where("id", "=", penggunaId)
    .execute();
  return { token, kedaluwarsa: waktuWib(sesi.kedaluwarsa_pada) };
}

export interface SesiAktif {
  sesiId: string;
  penggunaId: string;
  respons: z.infer<typeof skemaResponsSesi>;
}

/**
 * Periksa token pada setiap permintaan (GET /api/v1/akses/sesi dan semua endpoint yang butuh login).
 * Sesi dicabut atau akun tidak aktif → `SESI_DICABUT`; tidak dikenal, keluar, atau lewat waktu → `SESI_KEDALUWARSA`.
 */
export async function periksaSesi(db: Kysely<Basisdata>, token: string): Promise<SesiAktif> {
  const baris = await db
    .selectFrom("sesi as s")
    .innerJoin("pengguna as p", "p.id", "s.pengguna_id")
    .innerJoin("peran_pengguna as pp", "pp.pengguna_id", "p.id")
    .innerJoin("peran as r", "r.id", "pp.peran_id")
    .select([
      "s.id as sesi_id",
      "s.kedaluwarsa_pada",
      "s.cara_berakhir",
      sql<boolean>`s.kedaluwarsa_pada <= now()`.as("lewat"),
      sql<boolean>`s.terakhir_dipakai_pada < now() - make_interval(mins => ${MENIT_JEDA_TERAKHIR_DIPAKAI})`.as(
        "perlu_diperbarui",
      ),
      "p.id",
      "p.nama",
      "p.status",
      "r.kode as peran",
    ])
    .where("s.token_hash", "=", hashToken(token))
    .executeTakeFirst();

  if (!baris || baris.cara_berakhir === "KELUAR" || baris.lewat) throw buatGalat("SESI_KEDALUWARSA");
  if (baris.cara_berakhir === "DICABUT" || baris.status !== "AKTIF") throw buatGalat("SESI_DICABUT");

  if (baris.perlu_diperbarui) {
    await db
      .updateTable("sesi")
      .set({ terakhir_dipakai_pada: sql<Date>`now()` })
      .where("id", "=", baris.sesi_id)
      .where("diakhiri_pada", "is", null)
      .execute();
  }

  return {
    sesiId: baris.sesi_id,
    penggunaId: baris.id,
    respons: skemaResponsSesi.parse({
      kedaluwarsa: waktuWib(baris.kedaluwarsa_pada),
      pengguna: { id: baris.id, nama: baris.nama, peran: baris.peran },
    }),
  };
}

/** POST /api/v1/akses/keluar. Selalu berhasil, termasuk untuk token tidak dikenal atau sudah berakhir. */
export async function keluar(db: Kysely<Basisdata>, token: string | null): Promise<{ status: "keluar" }> {
  if (token === null || token === "") return { status: "keluar" };
  await denganTransaksi(db, async (trx) => {
    const sesi = await trx
      .updateTable("sesi as s")
      .set({
        diakhiri_pada: sql<Date>`now()`,
        cara_berakhir: "KELUAR",
        diubah_pada: sql<Date>`now()`,
        diubah_oleh: sql<string>`s.pengguna_id`,
        versi: sql<number>`s.versi + 1`,
      })
      .from("perangkat as d")
      .whereRef("d.id", "=", "s.perangkat_id")
      .where("s.token_hash", "=", hashToken(token))
      .where("s.diakhiri_pada", "is", null)
      .returning(["s.pengguna_id", "s.id", "d.nama"])
      .executeTakeFirst();
    if (sesi) {
      await auditAkun(trx, "KELUAR", sesi.pengguna_id, sesi.pengguna_id, {
        perangkat: sesi.nama,
        dataSesudah: { sesiId: sesi.id },
      });
    }
  });
  return { status: "keluar" };
}

const POLA_UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Kunci baris akun tujuan; `TIDAK_DITEMUKAN` bila tidak ada. */
async function kunciAkun(trx: Transaction<Basisdata>, id: string) {
  if (!POLA_UUID.test(id)) throw buatGalat("TIDAK_DITEMUKAN");
  const akun = await trx
    .selectFrom("pengguna")
    .select(["id", "status"])
    .where("id", "=", id)
    .forUpdate()
    .executeTakeFirst();
  if (!akun) throw buatGalat("TIDAK_DITEMUKAN");
  return akun;
}

async function detailSetelah(db: Kysely<Basisdata>, id: string): Promise<DetailPengguna> {
  const detail = await ambilDetailPengguna(db, id);
  if (!detail) throw buatGalat("TIDAK_DITEMUKAN");
  return detail;
}

/** POST /api/v1/pengguna/{id}/blokir. Trigger basis data mencabut semua sesinya di transaksi yang sama. */
export async function blokirPengguna(
  db: Kysely<Basisdata>,
  pelakuId: string,
  id: string,
  masukan: unknown,
): Promise<DetailPengguna> {
  const { alasan } = validasi(skemaPermintaanAlasan, masukan);
  if (id === pelakuId) throw buatGalat("TIDAK_BOLEH_AKUN_SENDIRI");
  await denganTransaksi(db, async (trx) => {
    const akun = await kunciAkun(trx, id);
    if (akun.status !== "AKTIF") throw buatGalat("STATUS_AKUN_TIDAK_SESUAI");
    await ubahStatus(trx, id, "DIBLOKIR", alasan, pelakuId);
    await auditAkun(trx, "AKUN_DIBLOKIR", id, pelakuId, {
      dataSebelum: { status: akun.status },
      dataSesudah: { status: "DIBLOKIR" },
      alasan,
    });
  });
  return detailSetelah(db, id);
}

/** POST /api/v1/pengguna/{id}/buka-blokir. Karyawan masuk lagi dengan kata sandinya. */
export async function bukaBlokirPengguna(
  db: Kysely<Basisdata>,
  pelakuId: string,
  id: string,
  masukan: unknown,
): Promise<DetailPengguna> {
  const { alasan } = validasi(skemaPermintaanAlasan, masukan);
  await denganTransaksi(db, async (trx) => {
    const akun = await kunciAkun(trx, id);
    if (akun.status !== "DIBLOKIR") throw buatGalat("STATUS_AKUN_TIDAK_SESUAI");
    await ubahStatus(trx, id, "AKTIF", null, pelakuId);
    await auditAkun(trx, "AKUN_DIBUKA", id, pelakuId, {
      dataSebelum: { status: akun.status },
      dataSesudah: { status: "AKTIF" },
      alasan,
    });
  });
  return detailSetelah(db, id);
}

async function ubahStatus(
  trx: Transaction<Basisdata>,
  id: string,
  status: "AKTIF" | "DIBLOKIR",
  alasan: string | null,
  pelakuId: string,
): Promise<void> {
  await trx
    .updateTable("pengguna")
    .set({
      status,
      alasan_status: alasan,
      diubah_pada: sql<Date>`now()`,
      diubah_oleh: pelakuId,
      versi: sql<number>`versi + 1`,
    })
    .where("id", "=", id)
    .execute();
}

/** POST /api/v1/pengguna/{id}/cabut-sesi. Semua perangkat keluar; akun tetap aktif. */
export async function cabutSesiPengguna(db: Kysely<Basisdata>, pelakuId: string, id: string): Promise<DetailPengguna> {
  await denganTransaksi(db, async (trx) => {
    await kunciAkun(trx, id);
    const hasil = await trx
      .updateTable("sesi")
      .set({
        diakhiri_pada: sql<Date>`now()`,
        cara_berakhir: "DICABUT",
        diubah_pada: sql<Date>`now()`,
        diubah_oleh: pelakuId,
        versi: sql<number>`versi + 1`,
      })
      .where("pengguna_id", "=", id)
      .where("diakhiri_pada", "is", null)
      .executeTakeFirst();
    await auditAkun(trx, "SESI_DICABUT", id, pelakuId, { dataSesudah: { jumlahSesi: Number(hasil.numUpdatedRows) } });
  });
  return detailSetelah(db, id);
}
