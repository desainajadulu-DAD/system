import type { Migration } from "kysely/migration";
import * as m0001 from "./0001_fungsi_tolak_ubah_hapus";
import * as m0002 from "./0002_tabel_pengguna";
import * as m0003 from "./0003_tabel_peran_hak_akses";
import * as m0004 from "./0004_tabel_perangkat_sesi";
import * as m0005 from "./0005_data_awal_peran_hak_akses";
import * as m0006 from "./0006_kunci_gagal_masuk";
import * as m0007 from "./0007_tabel_dua_langkah";
import * as m0008 from "./0008_tabel_jejak_audit";
import * as m0009 from "./0009_tabel_pengaturan";
import * as m0010 from "./0010_data_awal_pengaturan";
import * as m0011 from "./0011_tabel_penghitung_dokumen";
import * as m0012 from "./0012_tabel_persetujuan";
import * as m0013 from "./0013_tabel_kejadian";

/**
 * Daftar migrasi berurutan. Nama kunci = nama berkas tanpa `.ts`.
 * Setiap berkas migrasi baru wajib didaftarkan di sini (dijaga tes `tes/integrasi/migrasi.test.ts`).
 * Migrasi yang sudah berjalan di produksi tidak boleh diedit; buat migrasi baru.
 */
export const daftarMigrasi: Record<string, Migration> = {
  "0001_fungsi_tolak_ubah_hapus": m0001,
  "0002_tabel_pengguna": m0002,
  "0003_tabel_peran_hak_akses": m0003,
  "0004_tabel_perangkat_sesi": m0004,
  "0005_data_awal_peran_hak_akses": m0005,
  "0006_kunci_gagal_masuk": m0006,
  "0007_tabel_dua_langkah": m0007,
  "0008_tabel_jejak_audit": m0008,
  "0009_tabel_pengaturan": m0009,
  "0010_data_awal_pengaturan": m0010,
  "0011_tabel_penghitung_dokumen": m0011,
  "0012_tabel_persetujuan": m0012,
  "0013_tabel_kejadian": m0013,
};
