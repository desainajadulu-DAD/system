# TASK-056 — Desain Stitch: layar SPK dan antrean (Android)

Dibuat 15 Desember 2026 dengan **Stitch** (keputusan N46) lewat server MCP `stitch`.

- Proyek Stitch: `projects/251373482276134287` (proyek Android DAD), privat di akun Stitch Owner.
- Sistem desain Stitch: `assets/4397487453583353646`: ungu `#784FAF`, teal `#28AAB1`, oranye `#F29F21`, arang `#2D3136`, Plus Jakarta Sans, mode terang. Jenis perangkat: MOBILE.

## Layar

| Layar | Berkas | ID layar Stitch |
|---|---|---|
| Antrean SPK (tab per jalur, kelompok per tahap aktif, kartu dengan bilah tahap, penanggung jawab, tenggat, tanda terlambat) | `TASK-056/1-antrean-spk.webp` | `c372b06729964e5eb30051b47120dc02` |
| Rincian SPK (spesifikasi, file final, lokasi dan Buka di Google Maps, tahap berurutan, foto progres, kendala, tombol hentikan) | `TASK-056/2-detail-spk.webp` | `88a2ab3811b74b37a7d7e389fc8cf702` |
| SPK tertahan (kartu klarifikasi, kolom jawaban, tombol tahap nonaktif beralasan) | `TASK-056/3-spk-tertahan.webp` | `e7ea68146e2e4a92a8714db66ca46f7c` |

Semua dibuat dengan `generate_screen_from_text`. Prompt melarang harga, nominal, dan data pembayaran di layar SPK.

## Yang diambil dan yang diubah saat diterapkan ke Compose

| Hasil Stitch | Keputusan | Alasan |
|---|---|---|
| Tab antrean per jalur dengan jumlah | Diambil, **tab dari server** (`tabTersedia`) | Antrean per peran: pelaksana hanya melihat jalurnya (N64 c) |
| Kartu SPK dengan bilah tahap "2 dari 4" dan tahap aktif | Diambil | SPK-03; tab Proyek dikelompokkan per tahap aktif |
| Tombol "Ambil foto progres" mengambang | **Diganti** tombol di daftar tindakan | Tombol hanya dari daftar `tindakan` server, nonaktif dengan alasan bila belum boleh |
| Tanda "foto menunggu sinyal" | Diambil | Foto progres lewat antrean unggah; jumlah yang tertunda tampil di kartu dan rincian |
| Peta mini lokasi proyek | **Diganti** kartu alamat + tombol **Buka di Google Maps** | Tanpa kunci API peta; titik bila ada, pencarian alamat bila belum ditandai |
| Ukuran material dan biaya bahan di contoh Stitch | **Tidak dipakai** | Stitch mengarang angka; spesifikasi berasal dari salinan pesanan di server, tanpa uang |
| Tombol merah "Hentikan dan minta klarifikasi" | Diambil, dengan dialog alasan wajib | SPK-06; kirim aktif setelah alasan minimal 5 huruf |
| Tombol "Setujui lanjut" untuk semua peran di SPK tertahan | **Diubah** menjadi "Jawab dan lanjutkan" untuk Owner, Admin, Kepala produksi | Peran lain melihat tombol nonaktif dengan alasannya |
| Input bahan aktual dan sisa | **Ditunda** | SPK-05 menyusul bersama modul STK (N64 i) |

## Hasil di Compose

Tangkapan layar Robolectric dari `TampilanProduksiTest`, disimpan di `TASK-056/compose/`:

| Berkas | Isi |
|---|---|
| `1-antrean-spk-proyek.png` | Tab Proyek, kelompok per tahap aktif, SPK terlambat di atas |
| `2-antrean-spk-cetak.png` | Antrean Desainer: hanya tab Cetak dan Tertahan |
| `3-rincian-spk.png` | Rincian SPK proyek: kepala, lokasi dan Buka di Google Maps, spesifikasi |
| `4-rincian-spk-tahap.png` | Tahap berurutan dengan tombol tahap aktif |
| `5-foto-menunggu-sinyal.png` | Foto progres dititipkan ke antrean unggah, tanda menunggu sinyal |
| `6-dialog-klarifikasi.png` | Dialog hentikan dan minta klarifikasi, alasan wajib |
| `7-spk-tertahan.png` | SPK tertahan: kartu klarifikasi dan kolom jawaban untuk Kepala produksi |
| `8-rincian-spk-tablet.png` | Tablet 1280×800 dp, isi dibatasi lebar baca |
| `9-rincian-spk-cetak-gelap.png` | SPK Jalur Cetak dalam mode gelap, tanpa kartu lokasi |
