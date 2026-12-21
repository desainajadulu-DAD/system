import { sql, type Kysely } from "kysely";
import { connection } from "next/server";
import { ambilDb } from "@/db/koneksi";
import type { Basisdata, TindakanHakAkses } from "@/db/skema";
import type { skemaPeran } from "@/kontrak/akses/kontrak";
import { buatGalat, responsGalat } from "@/umum/galat";
import type { z } from "zod";
import { wajibSesi } from "./http";
import type { SesiAktif } from "./sesi";

/**
 * Pemeriksa hak akses per endpoint (TASK-013; F-013; AKS-05, R11).
 *
 * Setiap route API dibungkus `endpoint(izin, kerja)`. Deklarasi `izin` wajib dan menempel di penangan yang
 * diekspor, sehingga tes memindai semua route dan gagal bila ada endpoint tanpa deklarasi.
 * Hak akses selalu diperiksa di server dari tabel `hak_akses` (matriks peran × modul × tindakan), bukan di aplikasi.
 */

export type Peran = z.infer<typeof skemaPeran>;

/** Kode modul PRD bagian 4 yang dipakai matriks `hak_akses` (migrasi 0005). */
export type KodeModul =
  | "AKS" | "PGT" | "MST" | "PLG" | "PNW" | "PSN" | "DSN" | "SPK" | "QC" | "SRT" | "BYR" | "KSR" | "TTS"
  | "NTF" | "KMP" | "ABS" | "SOP" | "GAJ" | "KAS" | "STK" | "HPP" | "APV" | "LAP" | "KNL" | "MIG";

export type Izin =
  /** Tanpa login, misalnya login itu sendiri. Alasan wajib agar endpoint publik selalu disengaja. */
  | { jenis: "publik"; alasan: string }
  /** Semua akun internal yang sedang masuk. */
  | { jenis: "login" }
  /** Hanya peran tertentu, untuk fitur di luar matriks modul (misalnya asisten AI). */
  | { jenis: "peran"; peran: readonly Peran[] }
  /** Peran yang punya tindakan ini pada modul ini di tabel `hak_akses`. */
  | { jenis: "modul"; modul: KodeModul; tindakan: TindakanHakAkses };

export interface KonteksEndpoint<P> {
  permintaan: Request;
  db: Kysely<Basisdata>;
  /** Kosong hanya untuk endpoint publik. */
  sesi: SesiAktif | null;
  params: P;
}

type KonteksWajib<P> = Omit<KonteksEndpoint<P>, "sesi"> & { sesi: SesiAktif };

// Tes rute statis dapat memanggil langsung. Pemeriksa tipe Next.js membaca tanda tangan
// terakhir, yang selalu menerima konteks dari router, termasuk untuk rute tanpa parameter.
export type PenanganEndpoint<P> =
  ((permintaan: Request) => Promise<Response>) &
  ((permintaan: Request, konteks: { params: Promise<P> }) => Promise<Response>) &
  { readonly izin: Izin };

/** Apakah peran punya tindakan pada modul (peran nonaktif tidak punya hak apa pun). */
export async function punyaHak(
  db: Kysely<Basisdata>,
  peran: string,
  modul: KodeModul,
  tindakan: TindakanHakAkses,
): Promise<boolean> {
  const baris = await db
    .selectFrom("hak_akses as h")
    .innerJoin("peran as r", "r.id", "h.peran_id")
    .select(sql<number>`1`.as("ada"))
    .where("r.kode", "=", peran)
    .where("r.aktif", "=", true)
    .where("h.modul", "=", modul)
    .where("h.tindakan", "=", tindakan)
    .executeTakeFirst();
  return baris !== undefined;
}

async function periksaIzin(db: Kysely<Basisdata>, permintaan: Request, izin: Izin): Promise<SesiAktif | null> {
  if (izin.jenis === "publik") return null;
  const sesi = await wajibSesi(db, permintaan);
  const peran = sesi.respons.pengguna.peran;
  const boleh =
    izin.jenis === "login" ||
    (izin.jenis === "peran" && izin.peran.includes(peran)) ||
    (izin.jenis === "modul" && (await punyaHak(db, peran, izin.modul, izin.tindakan)));
  if (!boleh) throw buatGalat("AKSES_DITOLAK");
  return sesi;
}

/**
 * Bungkus penangan route: `connection()`, pemeriksaan sesi dan hak akses, lalu galat jadi respons `{ kode, pesan }`.
 * Endpoint publik mendapat `sesi: null`; endpoint lain selalu mendapat sesi yang sah.
 */
export function endpoint<P = Record<string, never>>(
  izin: { jenis: "publik"; alasan: string },
  kerja: (konteks: KonteksEndpoint<P>) => Promise<Response>,
): PenanganEndpoint<P>;
export function endpoint<P = Record<string, never>>(
  izin: Exclude<Izin, { jenis: "publik" }>,
  kerja: (konteks: KonteksWajib<P>) => Promise<Response>,
): PenanganEndpoint<P>;
export function endpoint<P>(izin: Izin, kerja: (konteks: KonteksWajib<P>) => Promise<Response>): PenanganEndpoint<P> {
  const penangan = async (permintaan: Request, konteks?: { params: Promise<P> }): Promise<Response> => {
    await connection();
    try {
      const db = ambilDb();
      const sesi = await periksaIzin(db, permintaan, izin);
      // Untuk endpoint publik `sesi` null; overload publik mengetik konteksnya dengan benar.
      return await kerja({ permintaan, db, sesi: sesi as SesiAktif, params: await (konteks?.params ?? Promise.resolve({} as P)) });
    } catch (galat) {
      return responsGalat(galat);
    }
  };
  return Object.assign(penangan, { izin });
}

/**
 * Data milik sendiri (misalnya slip gaji dan absensi): karyawan hanya boleh membuka datanya sendiri,
 * kecuali perannya berhak `LIHAT` modul itu (misalnya Owner untuk semua slip gaji).
 */
export async function wajibMilikSendiriAtauHak(
  db: Kysely<Basisdata>,
  sesi: SesiAktif,
  pemilikId: string,
  modul: KodeModul,
): Promise<void> {
  if (sesi.penggunaId === pemilikId) return;
  if (await punyaHak(db, sesi.respons.pengguna.peran, modul, "LIHAT")) return;
  throw buatGalat("AKSES_DITOLAK");
}
