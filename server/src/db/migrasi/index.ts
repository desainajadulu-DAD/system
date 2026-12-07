import type { Migration } from "kysely/migration";
import * as m0001 from "./0001_fungsi_tolak_ubah_hapus";

/**
 * Daftar migrasi berurutan. Nama kunci = nama berkas tanpa `.ts`.
 * Setiap berkas migrasi baru wajib didaftarkan di sini (dijaga tes `tes/integrasi/migrasi.test.ts`).
 * Migrasi yang sudah berjalan di produksi tidak boleh diedit; buat migrasi baru.
 */
export const daftarMigrasi: Record<string, Migration> = {
  "0001_fungsi_tolak_ubah_hapus": m0001,
};
