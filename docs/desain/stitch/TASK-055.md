# TASK-055 — Desain Stitch: layar desain (Android)

Dibuat 15 Desember 2026 dengan **Stitch** (keputusan N46) lewat server MCP `stitch`.

- Proyek Stitch: `projects/251373482276134287` (proyek Android DAD), privat di akun Stitch Owner.
- Sistem desain Stitch: `assets/4397487453583353646`: ungu `#784FAF`, teal `#28AAB1`, oranye `#F29F21`, arang `#2D3136`, Plus Jakarta Sans, mode terang. Jenis perangkat: MOBILE.

## Layar

| Layar | Berkas | ID layar Stitch |
|---|---|---|
| Antrean desain (tab Dikerjakan, Menunggu pelanggan, Revisi masuk, Siap cetak; kartu dengan versi dan bilah revisi) | `TASK-055/1-antrean-desain.webp` | `26034d26b52f4004be9ce0845693de98` |
| Rincian desain (jatah revisi, brief, file asli, riwayat versi dengan catatan revisi, unggah draf, kirim ke pelanggan) | `TASK-055/2-detail-desain.webp` | `630dbc2a2e2f474799232294d2cd4c19` |
| Cek siap cetak (file final, daftar centang, tombol nonaktif sampai lengkap) | `TASK-055/3-siap-cetak.webp` | `e7143dfb57524500acf56e9439e7a5de` |

Semua dibuat dengan `generate_screen_from_text`. Prompt melarang harga, nominal, dan data pembayaran di layar desain (F-051: desainer tidak melihat pembayaran).

## Yang diambil dan yang diubah saat diterapkan ke Compose

| Hasil Stitch | Keputusan | Alasan |
|---|---|---|
| Empat tab antrean sesuai tahap kerja | Diambil, nama tab ke-4 menjadi "Cek siap cetak" | Sama dengan tab kontrak `CEK_SIAP_CETAK`; jumlah per tab dari server |
| Kartu dengan nomor pesanan, judul, pelanggan, versi, tenggat, tanda terlambat | Diambil | DSN-02; tanpa harga |
| Bilah jatah revisi, merah bila melewati jatah | Diambil | DSN-03; jatah yang belum diatur ditulis "jatah belum diatur", tidak ditebak |
| Angka dpi, bleed dalam milimeter, dan nama bank di contoh Stitch | **Tidak dipakai** | Stitch mengarang angka teknis dan bisnis; butir cek siap cetak dan keterangannya dikirim server (`cekSiapCetak.butir`) |
| Linimasa versi dengan catatan revisi pelanggan disorot | Diambil | Catatan revisi adalah tugas desainer berikutnya |
| Tombol "Setujui" atas nama pelanggan | **Tidak dipakai** | DSN-04: persetujuan hanya dari tautan status pelanggan (TASK-058); staf hanya menandai siap ditinjau |
| Tombol "Unggah draf versi 3" dan "Tandai siap ditinjau pelanggan" | Diambil, **hanya dari daftar `tindakan` server** | Tombol yang belum boleh tampil nonaktif dengan alasannya |
| Pratinjau gambar draf | **Diganti** baris berkas (tipe, nama, ukuran) | Data contoh tidak punya berkas asli; pratinjau menyusul saat API berkas tersedia (TASK-049, TASK-050) |
| Checklist siap cetak dengan tombol nonaktif sampai lengkap | Diambil | DSN-05; server tetap memeriksa ulang semua butir |
| Pintu masuk dari menu Produksi | **Ditambahkan** tanpa layar Stitch tersendiri | Pusat Produksi memakai pola baris menu Lainnya (antrean desain dan antrean pesanan kasir) |

## Hasil di Compose

Tangkapan layar Robolectric (411×891 dp) dari `TampilanDesainTest`, disimpan di `TASK-055/compose/`:

| Berkas | Isi |
|---|---|
| `1-antrean-desain.png` | Tab Dikerjakan, saringan "Hanya pekerjaan saya", dua kartu DEMO |
| `2-antrean-revisi.png` | Tab Revisi masuk: revisi melebihi jatah dan menunggu biaya tambahan |
| `3-rincian-desain.png` | Riwayat versi dengan catatan revisi pelanggan; tombol unggah draf dan kirim nonaktif beralasan |
| `4-unggah-draf.png` | Dialog unggah draf: catatan dan pilih berkas |
| `5-revisi-melebihi-jatah.png` | Tombol mulai revisi nonaktif dengan alasan biaya tambahan |
| `6-cek-siap-cetak.png` | Cek siap cetak belum dicentang, tombol nonaktif "4 butir belum dicentang" |
| `7-cek-siap-cetak-lengkap.png` | Semua butir dicentang, tombol aktif |
| `8-rincian-final-gelap.png` | Desain final dalam mode gelap |
