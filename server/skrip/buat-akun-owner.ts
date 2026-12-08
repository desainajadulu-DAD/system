/**
 * Buat akun Owner pertama, sekali saja (TASK-010 langkah 3):
 *   npm run akun:owner
 *
 * Membaca `DATABASE_URL`, `OWNER_NAMA`, `OWNER_NOMOR_HP`, dan `OWNER_KATA_SANDI` dari variabel lingkungan
 * atau `.env`. Kata sandi tidak pernah ditulis ke layar atau log. Setelah berhasil, hapus
 * `OWNER_KATA_SANDI` dari `.env` dan ganti kata sandi lewat aplikasi.
 */
import { config as muatEnv } from "dotenv";
import { buatDb } from "@/db/koneksi";
import { buatAkunOwnerAwal, GalatAkunOwner } from "@/modul/akses/akun-owner";
import { bacaKonfigurasi } from "@/umum/konfigurasi";

async function utama(): Promise<void> {
  muatEnv({ quiet: true });
  const { databaseUrl } = bacaKonfigurasi();
  const db = buatDb(databaseUrl, 1);
  try {
    await buatAkunOwnerAwal(db, {
      nama: process.env.OWNER_NAMA,
      nomorHp: process.env.OWNER_NOMOR_HP,
      kataSandi: process.env.OWNER_KATA_SANDI,
    });
    console.warn("Akun Owner dibuat. Hapus OWNER_KATA_SANDI dari .env sekarang.");
  } finally {
    await db.destroy();
  }
}

utama().catch((galat: unknown) => {
  console.error(galat instanceof GalatAkunOwner ? galat.message : galat instanceof Error ? galat.message : galat);
  process.exitCode = 1;
});
