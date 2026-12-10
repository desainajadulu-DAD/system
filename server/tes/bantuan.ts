import { sql, type Kysely } from "kysely";
import { buatDb } from "@/db/koneksi";
import { up as isiDataAwalAkses } from "@/db/migrasi/0005_data_awal_peran_hak_akses";
import type { Basisdata } from "@/db/skema";

/** Nama basis data dari URL koneksi PostgreSQL. */
export function namaBasisData(url: string): string {
  return decodeURIComponent(new URL(url).pathname.replace(/^\//, ""));
}

/**
 * Pengaman: tes boleh mengosongkan dan memundurkan migrasi,
 * jadi hanya boleh berjalan di basis data yang namanya berakhiran `_tes`.
 */
export function pastikanBasisDataTes(url: string | undefined, namaVariabel: string): string {
  if (url === undefined || url === "") {
    throw new Error(`${namaVariabel} belum diisi. Salin server/.env.example menjadi server/.env.test.`);
  }
  const nama = namaBasisData(url);
  if (!nama.endsWith("_tes")) {
    throw new Error(
      `Tes ditolak: ${namaVariabel} menunjuk basis data "${nama}". Tes hanya boleh memakai basis data berakhiran "_tes".`,
    );
  }
  return url;
}

/** Koneksi role migrasi ke basis data tes. */
export function buatDbMigrasiTes(): Kysely<Basisdata> {
  return buatDb(pastikanBasisDataTes(process.env.MIGRASI_DATABASE_URL, "MIGRASI_DATABASE_URL"), 2);
}

/** Koneksi role aplikasi ke basis data tes. */
export function buatDbAplikasiTes(): Kysely<Basisdata> {
  return buatDb(pastikanBasisDataTes(process.env.DATABASE_URL, "DATABASE_URL"), 2);
}

/**
 * Kosongkan tabel akses (akun, peran, sesi) lalu isi lagi data awal peran dan hak akses.
 * Memakai role migrasi karena `TRUNCATE` bukan hak role aplikasi dan akun memang tidak bisa di-`DELETE`.
 */
export async function kosongkanDataAkses(db: Kysely<Basisdata>): Promise<void> {
  await sql`TRUNCATE jejak_audit, kode_cadangan, dua_langkah, tantangan_dua_langkah, penguncian_masuk, sesi, perangkat, peran_pengguna, hak_akses, peran, pengguna`.execute(db);
  await isiDataAwalAkses(db as unknown as Kysely<unknown>);
}
