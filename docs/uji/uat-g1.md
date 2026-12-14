# Uji gelombang G1 (TASK-029)

G1 mencakup akun dan peran, pengaturan, jejak audit, persetujuan, master satuan dan produk, kalkulator, dan pelanggan. Dokumen ini mencatat bukti uji otomatis yang sudah lulus dan daftar uji manual yang dijalankan Owner bersama tim.

## 1. Tes otomatis (lulus 14 Desember 2026)

| Lapisan | Hasil | Cara menjalankan |
|---|---|---|
| Server: tes unit dan integrasi (semua gelombang, termasuk regresi kasir) | 81 berkas, 1.816 tes lulus | `cd server && npm test` (butuh Postgres Docker) |
| Web: tes ujung ke ujung Playwright (akun, pengguna, pengaturan, persetujuan, katalog, kalkulator, pelanggan, toko, navigasi kembali) | 113 tes lulus, dua kali berturut-turut | `cd server && npm run tes:e2e` |
| Android: tes unit dan Compose (login, katalog, kalkulator, pelanggan, kasir) | lulus | `cd android && ./gradlew testDebugUnitTest` |

| Skenario | Bukti |
|---|---|
| U18 Uji hak akses setiap peran | `server/tes/integrasi/izin-endpoint.test.ts`: semua endpoint memeriksa hak akses; setiap peran yang tidak berhak mendapat 403; matriks PGT, AKS, dan APV. Web: `tes/e2e/akses-pengguna-pengaturan-persetujuan.spec.ts` membuka dan menutup halaman per peran. |
| U19 Blokir akun jarak jauh | `server/tes/integrasi/sesi.test.ts` bagian "blokir jarak jauh oleh Owner (AKS-04)": blokir mencabut semua sesi dan menolak login; buka blokir mengaktifkan lagi. |
| Jalur gagal per peran | `izin-endpoint.test.ts` (matriks peran, data milik sendiri), `persetujuan.test.ts` (pemohon tidak memutuskan sendiri), `pelanggan.test.ts`, `master-*.test.ts`. |

Perbaikan tes yang ditemukan saat regresi (14 Desember 2026):
- `masuk.spec.ts`: tes menunggu formulir mengosongkan kata sandi sebelum percobaan berikutnya. Sebelumnya isian kadang ikut terhapus.
- `galeri-komponen.spec.ts`: langkah fokus keyboard diulang sampai halaman selesai hidrasi.

Tes Android terhadap server uji (`androidTest`) belum dijalankan karena butuh emulator atau HP asli; diganti uji manual di bawah.

## 2. Uji manual (menunggu Owner)

**Perangkat:** satu HP Android asli dan satu tablet toko, tersambung ke server staging (TASK-082) atau server uji.

### Akun dan hak akses (U18, U19)
- [ ] Owner, Manager, Admin, Desainer, Periklanan, Kepala produksi, dan Produksi masing-masing masuk dengan akunnya sendiri; menu hanya menampilkan yang boleh.
- [ ] Owner dan Manager wajib dua langkah (kode autentikator).
- [ ] Lima kali kata sandi salah mengunci akun 15 menit.
- [ ] Owner memblokir akun Admin dari web; HP Admin langsung keluar dan tidak bisa masuk lagi; buka blokir memulihkan.

### Pengaturan dan persetujuan
- [ ] Owner mengubah batas persetujuan dengan alasan; riwayat tampil.
- [ ] Permintaan di atas batas masuk antrean; Manager memeriksa, Owner menyetujui; pemohon tidak bisa menyetujui sendiri.

### Katalog, kalkulator, pelanggan
- [ ] Produk P01–P12 dan W01–W06 tampil sebagai draf sampai harga diisi Owner.
- [ ] Kalkulator menghitung harga sesuai daftar harga dan MOQ.
- [ ] Tambah pelanggan dengan titik Google Maps; nomor WhatsApp ganda diperingatkan.

### Tablet
- [ ] Semua layar di atas tampil rapi di tablet; tombol kembali kembali ke layar sebelumnya.

## 3. Rilis staging

Staging belum tersedia (TASK-082 menunggu keputusan D2). Kode G1 **siap deploy**. Tag `v0.1.0` dibuat setelah staging ada dan uji manual di atas lulus.
