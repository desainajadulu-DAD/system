# TASK-043a — Desain Stitch: pembatalan pesanan (web manajemen dan Android)

Dibuat 15 Desember 2026 dengan **Stitch** (keputusan N46) lewat server MCP `stitch`.

- Proyek Stitch: `projects/12585469186742876146` ("DAD — TASK-043a Pembatalan Pesanan (web dan Android)"), privat di akun Stitch Owner.
- Sistem desain Stitch: `assets/91a2f287cc6d4afd8a8bc75ae47f2f94` (dibuat Stitch dari prompt): ungu `#784FAF`, teal `#28AAB1`, oranye `#F29F21`, Plus Jakarta Sans, mode terang, angka uang tabular rata kanan (`docs/desain/arah-visual.md`).
- Model: Gemini Flash-Lite.

## Layar

| Layar | Berkas | ID layar Stitch |
|---|---|---|
| Web: batalkan pesanan (ringkasan yang sudah berjalan, formulir, alur status) | `TASK-043a/1-web-batalkan-pesanan.webp` | `9ddc7eeb13ab4ebfb833a2448f88d2bf` |
| Android: batalkan pesanan | `TASK-043a/2-android-batalkan-pesanan.webp` | `db311e5955d24435aeff74accbd98b35` |

## Prompt (ringkas)

1. **Web:** judul "Batalkan pesanan", jejak "Pesanan / nomor / Pembatalan", label DEMO; kiri kartu "Yang sudah berjalan" (pekerjaan, total, syarat DP, dana terverifikasi, DP tidak dikembalikan disorot oranye, kelebihan di atas DP); kanan formulir "Ajukan pembatalan ke Owner" (alasan wajib, biaya yang sudah keluar, catatan biaya, kotak info, tombol Kembali dan Ajukan pembatalan merah); bawah alur Diajukan → Disetujui Owner → Dijalankan.
2. **Android:** isi yang sama dalam satu kolom bergulir, tombol merah lebar penuh di bawah.

## Yang diambil dan yang diubah saat diterapkan

| Hasil Stitch | Keputusan | Alasan |
|---|---|---|
| Dua kolom: yang sudah berjalan di kiri, formulir di kanan | Diambil | PSN-07: pekerjaan dan biaya yang sudah keluar tampil sebelum mengajukan |
| Baris "DP tidak dikembalikan" disorot oranye | Diambil | Keputusan G2; aksen oranye untuk peringatan (`arah-visual.md`) |
| Tombol ajukan merah | Diambil | Tindakan yang sulit dibatalkan memakai varian bahaya |
| Alur tiga langkah Diajukan → Disetujui Owner → Dijalankan | Diambil, hanya tampil setelah ada pengajuan | Status dibaca dari pengajuan terakhir; tombol berganti menjadi "Jalankan pembatalan" setelah disetujui |
| Angka (Rp 5.500.000, "Syarat DP (50%)", DP tidak dikembalikan Rp 1.000.000) | **Tidak dipakai** | Angka rancangan tidak konsisten dan persen DP tidak boleh dikarang; layar memakai data kontrak berlabel DEMO |
| Kartu "Proyek aktif" dengan estimasi selesai dan nama mesin | **Tidak dipakai** | Data itu tidak ada di kontrak; diganti daftar pekerjaan per jalur dengan statusnya |
| Menu samping "PrintShop Pro", "Print Queue", "Inventory" | **Tidak dipakai** | Web memakai tata letak `(kelola)` yang sudah ada |
| Kolom biaya berisi "0" | **Diubah** menjadi kosong | Kosong berarti "belum diisi", bukan nol rupiah |
| Tombol "Kembali" di dialog | **Ditambah** | "Batal" di samping "Batalkan pesanan" mudah tertukar |
| Langkah kedua tahapan | **Diubah**: "Keputusan Owner" selama menunggu | "Disetujui Owner" baru tampil setelah benar-benar disetujui |

## Tangkapan layar hasil penerapan

- Web (Playwright, data contoh DEMO): `TASK-043a/web/` — 1 formulir Admin, 2 galat alasan, 3 dialog konfirmasi, 4 menunggu Owner, 5 tidak bisa dibatalkan (QC), 6 Owner di layar sempit.
- Android (Robolectric, data contoh DEMO): `TASK-043a/android/` — 11 formulir, 12 galat alasan, 13 dialog konfirmasi, 14 menunggu Owner, 15 jalankan pembatalan (gelap), 16 tidak bisa dibatalkan.
