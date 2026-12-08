import type { Kysely } from "kysely";
import { buatDb } from "@/db/koneksi";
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
