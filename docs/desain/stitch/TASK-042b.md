# TASK-042b — Desain Stitch: pembayaran dan verifikasi (web manajemen)

Dibuat 14 Desember 2026 dengan **Stitch** (keputusan N46) lewat server MCP `stitch`.

- Proyek Stitch: `projects/1867080544938818336` ("DAD — TASK-042b Pembayaran dan Verifikasi (web manajemen)"), perangkat DESKTOP, privat di akun Stitch Owner.
- Sistem desain Stitch: `assets/7b457f88f25a479688089795fdfd2bc9` (dibuat Stitch dari prompt): ungu `#784FAF` utama, teal `#28AAB1` sekunder, oranye `#F29F21` aksen, Plus Jakarta Sans, mode terang, angka uang tabular rata kanan (`docs/desain/arah-visual.md`).
- Model: Gemini Flash-Lite. Dua percobaan pertama dengan model bawaan tidak menghasilkan layar (habis waktu tanpa hasil), jadi dibuat ulang dengan prompt yang lebih ringkas.

## Layar

| Layar | Berkas | ID layar Stitch |
|---|---|---|
| Daftar pembayaran (antrean verifikasi) | `TASK-042b/1-daftar-pembayaran.webp` | `ac02ebf78cbd418497e09e827f50d6c2` |
| Verifikasi pembayaran, bukti berdampingan dengan rincian | `TASK-042b/2-verifikasi-pembayaran.webp` | `58fd53ce19614a5dabc2752805911a1d` |
| Pembayaran pesanan: ringkasan dana, riwayat, catat pembayaran | `TASK-042b/3-pembayaran-pesanan.webp` | `b66f1f2559ab4aedaaccbc61d342f6ba` |
| Rincian refund dan catat transfer refund | `TASK-042b/4-rincian-refund.webp` | `832c0e52e1fd4fa9b0e200d626073a4e` |

## Prompt (ringkas)

1. **Daftar pembayaran:** label DEMO; judul dan keterangan "Bukti foto bukan bukti dana"; ringkasan jumlah dan total; saringan cari, chip status, pilihan metode; tabel dicatat, pesanan dan pelanggan, jenis, metode, nominal, pencatat, jumlah bukti, status, tombol "Periksa" (nonaktif "Anda pencatatnya"); halaman kursor.
2. **Verifikasi:** kiri foto bukti dengan gambar kecil dan catatan "Foto bukti hanya pendukung"; kanan rincian, daftar "Cocokkan dulu" tiga butir, sumber pencocokan (mutasi rekening atau tutup kasir), tombol Tolak dan Verifikasi (nonaktif sampai semua dicentang).
3. **Pembayaran pesanan:** kiri ringkasan dana, riwayat pembayaran, refund; kanan formulir catat pembayaran (Tunai nonaktif "Terima tunai di kasir", nominal dengan pintasan sisa tagihan, rekening resmi DEMO, foto bukti) dan ajukan refund.
4. **Rincian refund:** tahapan diajukan, disetujui Owner, transfer dicatat; rincian; formulir catat transfer refund dengan foto wajib dan catatan "Tidak ada refund tunai dari laci".

## Yang diambil dan yang diubah saat diterapkan ke Next.js

| Hasil Stitch | Keputusan | Alasan |
|---|---|---|
| Tata dua kolom, foto bukti berdampingan dengan rincian | Diambil | Kriteria TASK-042b; pemeriksa melihat foto dan angka tanpa berpindah layar |
| Daftar "Cocokkan dulu" wajib dicentang sebelum Verifikasi aktif | Diambil | Sama dengan Android (N55 d); penjaga di layar, server tetap pemeriksa akhir |
| Tombol "Perbesar" dan "Unduh" foto | **Tidak dipakai** | Foto belum disimpan server di tahap ini (penyimpanan berkas TASK-050); pratinjau DEMO berupa kotak keterangan |
| Penomoran halaman | **Diubah** ke "Halaman berikutnya" dan "Ke halaman pertama" | Daftar memakai kursor seperti pesanan (N53 j) |
| Angka dan nama di rancangan ("Syarat DP (30%)", nomor rekening BCA, nama kasir, tanggal 2023) | **Tidak dipakai** | Layar memakai data contoh kontrak berlabel DEMO; persentase DP dan rekening tidak boleh dikarang |
| Unggah "PNG, JPG atau PDF", "Max 5MB per file" | **Diubah** ke JPG, PNG, WebP tanpa batas ukuran tertulis | Tipe mengikuti kontrak (`TIPE_BERKAS_BUKTI`); batas ukuran unggahan masih "Belum diatur" di pengaturan |
| Tombol "Cetak invoice", "Bagikan", "Pesanan baru" di kepala | **Tidak dipakai** | Invoice dibuat di TASK-035; bukan bagian alur pembayaran ini |
| Tahapan refund berupa langkah mendatar | Diambil | BYR-10 |
| Tombol Verifikasi berwarna teal | **Diubah** ke tombol utama ungu | Mengikuti komponen `TombolUtama` yang sudah ada; teal dipakai untuk angka dana terverifikasi |

## Hasil di web

Tangkapan layar Chromium lebar 1440 px dari data contoh DEMO (keputusan N57), setelah tinjauan tampilan memperbaiki kolom samping yang meluber dan pemilih berkas berteks Inggris.

| Layar | Berkas | Peran |
|---|---|---|
| Antrean verifikasi: ringkasan jumlah dan total, saringan, alasan "Anda yang mencatat" di baris | `TASK-042b/web/1-daftar-pembayaran.webp` | Manager |
| Verifikasi: foto bukti (kotak DEMO) berdampingan dengan rincian, "Cocokkan dulu" lengkap | `TASK-042b/web/2-verifikasi-pembayaran.webp` | Manager |
| Pencatat sendiri: alasan tampil, Tolak dan Verifikasi nonaktif | `TASK-042b/web/3-pencatat-sendiri.webp` | Manager |
| Pembayaran pesanan: ringkasan dana, riwayat, refund, catat pembayaran (Tunai nonaktif), ajukan refund | `TASK-042b/web/4-pembayaran-pesanan.webp` | Admin |
| Rekening dan QRIS belum diatur Owner: formulir catat tidak tampil, alasan "Belum diatur" | `TASK-042b/web/5-belum-diatur.webp` | Admin |
| Rincian refund: tahapan, rincian, catat transfer refund | `TASK-042b/web/6-rincian-refund.webp` | Manager |
