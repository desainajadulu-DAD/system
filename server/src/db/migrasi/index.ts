import type { Migration } from "kysely/migration";
import * as m0001 from "./0001_fungsi_tolak_ubah_hapus";
import * as m0002 from "./0002_tabel_pengguna";
import * as m0003 from "./0003_tabel_peran_hak_akses";
import * as m0004 from "./0004_tabel_perangkat_sesi";
import * as m0005 from "./0005_data_awal_peran_hak_akses";
import * as m0006 from "./0006_penguncian_masuk_tantangan";
import * as m0007 from "./0007_dua_langkah";
import * as m0008 from "./0008_jejak_audit";
import * as m0009 from "./0009_tabel_pengaturan";
import * as m0010 from "./0010_data_awal_pengaturan";
import * as m0011 from "./0011_tabel_satuan_konversi";
import * as m0012 from "./0012_data_awal_satuan";
import * as m0013 from "./0013_hak_kelola_katalog_manager";
import * as m0014 from "./0014_kunci_idempotensi";
import * as m0015 from "./0015_tabel_produk";
import * as m0016 from "./0016_data_awal_produk";
import * as m0017 from "./0017_tabel_daftar_harga";
import * as m0018 from "./0018_tabel_pelanggan";
import * as m0019 from "./0019_tabel_kasir_pesanan_pembayaran";
import * as m0020 from "./0020_tabel_pengaturan_toko";
import * as m0021 from "./0021_salinan_pelanggan_pesanan";
import * as m0022 from "./0022_catatan_item_pesanan";
import * as m0023 from "./0023_antrean_pesanan_kasir";
import * as m0024 from "./0024_pengajuan_void_kasir";
import * as m0025 from "./0025_tabel_persetujuan";
import * as m0026 from "./0026_tabel_kejadian";
import * as m0027 from "./0027_tabel_inquiry_survei";
import * as m0028 from "./0028_tabel_penawaran";
import * as m0029 from "./0029_pengaturan_kanal";
import * as m0030 from "./0030_tautan_pelanggan";
import * as m0031 from "./0031_pesanan_dua_jalur";
import * as m0032 from "./0032_tabel_invoice";
import * as m0033 from "./0033_pembayaran_alokasi_dana";
import * as m0034 from "./0034_verifikasi_pembayaran";
import * as m0035 from "./0035_pembalik_refund";
import * as m0036 from "./0036_pembatalan_pesanan";
import * as m0037 from "./0037_perubahan_order";
import * as m0038 from "./0038_master_operasional";
import * as m0039 from "./0039_penyimpanan_berkas";
import * as m0040 from "./0040_spk";
import * as m0041 from "./0041_desain";
import * as m0042 from "./0042_qc";
import * as m0043 from "./0043_tautan_status";
import * as m0044 from "./0044_serah_terima";
import * as m0045 from "./0045_inventori_harga";
import * as m0046 from "./0046_alur_operasi";
import * as m0047 from "./0047_kendali_owner";
import * as m0048 from "./0048_lokasi_beban";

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
  "0006_penguncian_masuk_tantangan": m0006,
  "0007_dua_langkah": m0007,
  "0008_jejak_audit": m0008,
  "0009_tabel_pengaturan": m0009,
  "0010_data_awal_pengaturan": m0010,
  "0011_tabel_satuan_konversi": m0011,
  "0012_data_awal_satuan": m0012,
  "0013_hak_kelola_katalog_manager": m0013,
  "0014_kunci_idempotensi": m0014,
  "0015_tabel_produk": m0015,
  "0016_data_awal_produk": m0016,
  "0017_tabel_daftar_harga": m0017,
  "0018_tabel_pelanggan": m0018,
  "0019_tabel_kasir_pesanan_pembayaran": m0019,
  "0020_tabel_pengaturan_toko": m0020,
  "0021_salinan_pelanggan_pesanan": m0021,
  "0022_catatan_item_pesanan": m0022,
  "0023_antrean_pesanan_kasir": m0023,
  "0024_pengajuan_void_kasir": m0024,
  "0025_tabel_persetujuan": m0025,
  "0026_tabel_kejadian": m0026,
  "0027_tabel_inquiry_survei": m0027,
  "0028_tabel_penawaran": m0028,
  "0029_pengaturan_kanal": m0029,
  "0030_tautan_pelanggan": m0030,
  "0031_pesanan_dua_jalur": m0031,
  "0032_tabel_invoice": m0032,
  "0033_pembayaran_alokasi_dana": m0033,
  "0034_verifikasi_pembayaran": m0034,
  "0035_pembalik_refund": m0035,
  "0036_pembatalan_pesanan": m0036,
  "0037_perubahan_order": m0037,
  "0038_master_operasional": m0038,
  "0039_penyimpanan_berkas": m0039,
  "0040_spk": m0040,
  "0041_desain": m0041,
  "0042_qc": m0042,
  "0043_tautan_status": m0043,
  "0044_serah_terima": m0044,
  "0045_inventori_harga": m0045,
  "0046_alur_operasi": m0046,
  "0047_kendali_owner": m0047,
  "0048_lokasi_beban": m0048,
};
