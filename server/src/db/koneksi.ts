import { Kysely, PostgresDialect } from "kysely";
import { Pool } from "pg";
import { bacaKonfigurasi } from "@/umum/konfigurasi";
import type { Basisdata } from "./skema";

/** Batas waktu membuka koneksi baru, agar permintaan tidak menggantung saat basis data mati. */
const BATAS_WAKTU_KONEKSI_MD = 3_000;

/** Buat instans Kysely baru dengan pool koneksi sendiri. Pemanggil wajib `destroy()` bila selesai. */
export function buatDb(url: string, poolMaks: number): Kysely<Basisdata> {
  const pool = new Pool({
    connectionString: url,
    max: poolMaks,
    connectionTimeoutMillis: BATAS_WAKTU_KONEKSI_MD,
    application_name: "dad-server",
  });
  // Galat koneksi diam (misalnya server basis data dimulai ulang) jangan sampai mematikan proses.
  pool.on("error", (galat) => {
    console.error("[pool-basis-data]", galat.message);
  });
  return new Kysely<Basisdata>({ dialect: new PostgresDialect({ pool }) });
}

let dbBersama: Kysely<Basisdata> | undefined;

/** Instans basis data bersama untuk server (role aplikasi), dibuat saat pertama dipakai. */
export function ambilDb(): Kysely<Basisdata> {
  if (dbBersama === undefined) {
    const konfigurasi = bacaKonfigurasi();
    dbBersama = buatDb(konfigurasi.databaseUrl, konfigurasi.dbPoolMaks);
  }
  return dbBersama;
}
