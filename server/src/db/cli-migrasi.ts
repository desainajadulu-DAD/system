/**
 * Perintah migrasi:
 *   npm run db:migrasi  -> jalankan semua migrasi yang belum berjalan
 *   npm run db:mundur   -> mundurkan satu migrasi terakhir
 * Memakai MIGRASI_DATABASE_URL (role pemilik skema) dari `.env`.
 * Di produksi, koreksi dilakukan dengan migrasi maju baru, bukan `db:mundur`.
 */
import { config as muatEnv } from "dotenv";
import { bacaKonfigurasiMigrasi } from "@/umum/konfigurasi";
import { buatDb } from "./koneksi";
import { jalankanMigrasiSampaiTerbaru, mundurkanSatuMigrasi } from "./migrator";

async function utama(): Promise<void> {
  muatEnv({ quiet: true });
  const arah = process.argv[2];
  if (arah !== "maju" && arah !== "mundur") {
    throw new Error('Arah migrasi harus "maju" atau "mundur".');
  }

  const { migrasiDatabaseUrl } = bacaKonfigurasiMigrasi();
  const db = buatDb(migrasiDatabaseUrl, 1);
  try {
    const hasil = arah === "maju" ? await jalankanMigrasiSampaiTerbaru(db) : await mundurkanSatuMigrasi(db);
    if (hasil.length === 0) {
      console.warn(arah === "maju" ? "Tidak ada migrasi baru." : "Tidak ada migrasi untuk dimundurkan.");
    }
    for (const nama of hasil) {
      console.warn(`${arah === "maju" ? "Maju" : "Mundur"}: ${nama}`);
    }
  } finally {
    await db.destroy();
  }
}

utama().catch((galat: unknown) => {
  console.error(galat instanceof Error ? galat.message : galat);
  process.exitCode = 1;
});
