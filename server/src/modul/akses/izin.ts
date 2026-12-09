import type { Kysely } from "kysely";
import { connection } from "next/server";
import { ambilDb } from "@/db/koneksi";
import type { Basisdata, TindakanHakAkses } from "@/db/skema";
import { buatGalat, responsGalat } from "@/umum/galat";
import { periksaSesi, type SesiBerlaku } from "./sesi";
import { ambilTokenDariPermintaan } from "./token-sesi";

/**
 * Pemeriksa hak akses per endpoint (TASK-013; F-013; AKS-05, R11).
 *
 * Setiap route handler di `src/app/api` wajib dibuat lewat {@link denganIzin} dengan satu deklarasi:
 * - `publik`: tanpa sesi (masuk, dua langkah, kesehatan, keluar);
 * - `sesi`: sesi berlaku dari peran apa pun (misalnya memeriksa sesi sendiri);
 * - `hak`: sesi berlaku dan peran memegang `tindakan` pada `modul` di tabel `hak_akses`.
 *
 * Matriks dibaca dari basis data (data awal migrasi 0005, keputusan N18), jadi server dan basis data
 * memakai satu sumber kebenaran. Menyembunyikan tombol di aplikasi tidak dianggap pengamanan (AKS-05).
 * Tes `tes/integrasi/izin.test.ts` memindai semua `route.ts` dan gagal bila ada handler tanpa deklarasi.
 */

/** Kode modul PRD bagian 4 yang dipakai matriks hak akses (sama dengan migrasi 0005). */
export const MODUL_HAK_AKSES = [
  "AKS", "PGT", "MST", "PLG", "PNW", "PSN", "DSN", "SPK", "QC", "SRT", "BYR", "KSR", "TTS",
  "NTF", "KMP", "ABS", "SOP", "GAJ", "KAS", "STK", "HPP", "APV", "LAP", "KNL", "MIG", "MBR",
] as const;
export type ModulHakAkses = (typeof MODUL_HAK_AKSES)[number];

const TINDAKAN_HAK_AKSES: readonly TindakanHakAkses[] = ["LIHAT", "KELOLA", "SETUJUI"];

export type AksesPublik = { readonly jenis: "publik" };
export type AksesBersesi =
  | { readonly jenis: "sesi" }
  | { readonly jenis: "hak"; readonly modul: ModulHakAkses; readonly tindakan: TindakanHakAkses };
export type DeklarasiAkses = AksesPublik | AksesBersesi;

export const AKSES_PUBLIK: AksesPublik = { jenis: "publik" };
export const AKSES_SESI: AksesBersesi = { jenis: "sesi" };

/** Deklarasi `hak`: peran wajib memegang `tindakan` pada `modul`. */
export function hakAkses(modul: ModulHakAkses, tindakan: TindakanHakAkses): AksesBersesi {
  return { jenis: "hak", modul, tindakan };
}

/** Parameter segmen dinamis rute, misalnya `{ id }` untuk `pengguna/[id]`. */
export type ParamRute = Record<string, string>;
/** Rute tanpa segmen dinamis. */
type TanpaParam = Record<string, never>;

export interface KonteksRute<P extends ParamRute> {
  params: Promise<P>;
}

export interface KonteksBersesi<P extends ParamRute> extends KonteksRute<P> {
  db: Kysely<Basisdata>;
  sesi: SesiBerlaku;
}

/** Isi endpoint yang ditulis di `route.ts`. */
export type HandlerPublik<P extends ParamRute> = (permintaan: Request, konteks: KonteksRute<P>) => Promise<Response>;
export type HandlerBersesi<P extends ParamRute> = (permintaan: Request, konteks: KonteksBersesi<P>) => Promise<Response>;

/** Bentuk handler yang diekspor ke Next.js. Rute tanpa segmen dinamis boleh dipanggil tanpa konteks (tes). */
export type HandlerRute<P extends ParamRute> = string extends keyof P
  ? (permintaan: Request, konteks?: KonteksRute<P>) => Promise<Response>
  : (permintaan: Request, konteks: KonteksRute<P>) => Promise<Response>;

const deklarasiTerdaftar = new WeakMap<object, DeklarasiAkses>();

/** Deklarasi hak akses sebuah handler; `undefined` bila handler tidak dibuat lewat {@link denganIzin}. */
export function deklarasiAksesDari(handler: unknown): DeklarasiAkses | undefined {
  return typeof handler === "function" ? deklarasiTerdaftar.get(handler) : undefined;
}

function deklarasiSah(deklarasi: unknown): deklarasi is DeklarasiAkses {
  if (typeof deklarasi !== "object" || deklarasi === null || !("jenis" in deklarasi)) return false;
  const d = deklarasi as Record<string, unknown>;
  if (d.jenis === "publik" || d.jenis === "sesi") return true;
  return (
    d.jenis === "hak" &&
    MODUL_HAK_AKSES.includes(d.modul as ModulHakAkses) &&
    TINDAKAN_HAK_AKSES.includes(d.tindakan as TindakanHakAkses)
  );
}

/** Apakah `peran` memegang `tindakan` pada `modul` menurut tabel `hak_akses`. */
export async function punyaHakAkses(
  db: Kysely<Basisdata>,
  peran: string,
  modul: ModulHakAkses,
  tindakan: TindakanHakAkses,
): Promise<boolean> {
  const baris = await db
    .selectFrom("hak_akses as h")
    .innerJoin("peran as r", "r.id", "h.peran_id")
    .select("h.id")
    .where("r.kode", "=", peran)
    .where("h.modul", "=", modul)
    .where("h.tindakan", "=", tindakan)
    .executeTakeFirst();
  return baris !== undefined;
}

/**
 * Bungkus route handler dengan pemeriksaan hak akses di server.
 * Urutan: sesi diperiksa dulu (`SESI_KEDALUWARSA` atau `SESI_DICABUT`, 401), lalu peran
 * (`AKSES_DITOLAK`, 403), baru isi permintaan dibaca. Semua galat dijawab seragam `{ kode, pesan }`.
 */
export function denganIzin<P extends ParamRute = TanpaParam>(
  deklarasi: AksesPublik,
  handler: HandlerPublik<P>,
): HandlerRute<P>;
export function denganIzin<P extends ParamRute = TanpaParam>(
  deklarasi: AksesBersesi,
  handler: HandlerBersesi<P>,
): HandlerRute<P>;
export function denganIzin<P extends ParamRute>(
  deklarasi: DeklarasiAkses,
  handler: HandlerPublik<P> | HandlerBersesi<P>,
): HandlerRute<P> {
  if (!deklarasiSah(deklarasi)) {
    throw new Error(`Deklarasi hak akses tidak valid: ${JSON.stringify(deklarasi)}`);
  }
  const salinan = Object.freeze({ ...deklarasi });

  const rute = async (permintaan: Request, konteks?: KonteksRute<P>): Promise<Response> => {
    // Wajib diperiksa saat permintaan, tidak boleh di-prerender saat build (Cache Components).
    await connection();
    const params = konteks?.params ?? Promise.resolve({} as P);
    try {
      if (salinan.jenis === "publik") {
        // Deklarasi publik hanya bisa dipasangkan dengan handler publik (overload pertama).
        return await (handler as HandlerPublik<P>)(permintaan, { params });
      }
      const db = ambilDb();
      const sesi = await periksaSesi(db, ambilTokenDariPermintaan(permintaan));
      if (
        salinan.jenis === "hak" &&
        !(await punyaHakAkses(db, sesi.pelaku.peran, salinan.modul, salinan.tindakan))
      ) {
        throw buatGalat("AKSES_DITOLAK");
      }
      return await (handler as HandlerBersesi<P>)(permintaan, { params, db, sesi });
    } catch (galat) {
      return responsGalat(galat);
    }
  };

  deklarasiTerdaftar.set(rute, salinan);
  return rute;
}

/** Pemilik data pribadi: pelaku dari sesi yang sudah diperiksa. */
export interface PelakuAkses {
  id: string;
  peran: string;
}

/** Cakupan data pribadi yang boleh dilihat: semua karyawan, atau hanya milik pelaku sendiri. */
export type CakupanDataPribadi = { semua: true } | { semua: false; penggunaId: string };

/**
 * Aturan data milik sendiri (TASK-013 langkah 3; ABS-01, GAJ-05).
 * Setiap karyawan boleh melihat datanya sendiri (absensi, slip gaji) tanpa baris di matriks;
 * data karyawan lain hanya untuk peran yang memegang `LIHAT` pada modul itu (misalnya Manager untuk GAJ).
 * Dipakai untuk menyaring daftar: `{ semua: false }` berarti kueri wajib dibatasi `penggunaId`.
 */
export async function cakupanDataPribadi(
  db: Kysely<Basisdata>,
  pelaku: PelakuAkses,
  modul: ModulHakAkses,
): Promise<CakupanDataPribadi> {
  if (await punyaHakAkses(db, pelaku.peran, modul, "LIHAT")) return { semua: true };
  return { semua: false, penggunaId: pelaku.id };
}

/**
 * Pastikan pelaku boleh melihat satu data pribadi milik `pemilikId`; bila tidak, `AKSES_DITOLAK`.
 * Data tanpa pemilik (`null`) hanya untuk peran yang memegang `LIHAT` pada modul itu.
 */
export async function pastikanBolehLihatDataPribadi(
  db: Kysely<Basisdata>,
  pelaku: PelakuAkses,
  modul: ModulHakAkses,
  pemilikId: string | null,
): Promise<void> {
  const cakupan = await cakupanDataPribadi(db, pelaku, modul);
  if (cakupan.semua || (pemilikId !== null && pemilikId === cakupan.penggunaId)) return;
  throw buatGalat("AKSES_DITOLAK");
}
