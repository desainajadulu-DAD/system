# TASK-040 — Desain Stitch: daftar dan detail pesanan (Android)

Dibuat 14 Desember 2026 dengan **Stitch** (keputusan N46) lewat server MCP `stitch`.

- Proyek Stitch: `projects/251373482276134287` ("DAD — TASK-040 Pesanan (Android)"), privat di akun Stitch Owner.
- Sistem desain Stitch: `assets/39cd5bc3776348dda9dd48534d0bbd94` ("Desain Aja Dulu Internal"): ungu `#784FAF` utama, Plus Jakarta Sans, mode terang, warna status dari `docs/desain/arah-visual.md`.

## Layar

| Layar | Berkas | ID layar Stitch | Cara dibuat |
|---|---|---|---|
| Daftar pesanan dengan saringan | `TASK-040/1-daftar-pesanan.webp` | `5120d41cc4ab4303b896e5b129d28cb1` | `generate_screen_from_text` |
| Detail pesanan gabungan (Admin) | `TASK-040/2-detail-pesanan.webp` | `79f974ee3834499d99f0d20769274069` | `generate_screen_from_text` |

## Prompt (ringkas)

1. **Daftar:** bilah atas "Pesanan" dengan label DEMO dan ikon cari; chip status yang bisa digulir ("Semua aktif", lalu status PRD 5.2); baris saringan Jalur, Penanggung jawab, Tenggat, dan "Terlambat saja" (PSN-09); kartu padat berisi nomor, judul, pelanggan, chip status, chip jalur (gabungan menampilkan status per jalur), tenggat, tanda merah **Terlambat** (PSN-05), penanggung jawab, dan sisa tagihan; tarik untuk segarkan; tanpa tombol tambah karena pesanan dibuat dari penawaran yang disetujui (PSN-01).
2. **Detail:** kepala pesanan (status, jalur, tenggat, penanggung jawab, rujukan penawaran); kartu **pekerjaan per jalur** dengan item dan tindakan jalur itu; kartu **pembayaran** yang memisahkan dana terverifikasi dan yang masih menunggu verifikasi ("belum dihitung lunas"); **garis waktu status**; catatan; tombol merah "Ajukan pembatalan ke Owner".

## Yang diambil dan yang diubah saat diterapkan ke Compose

| Hasil Stitch | Keputusan | Alasan |
|---|---|---|
| Chip status per kelompok warna, tanda Terlambat merah | Diambil | Sama dengan `ChipStatus` dan aturan warna `arah-visual.md` |
| Chip jalur gabungan dengan status per jalur | Diambil | PSN-03: status pesanan gabungan dihitung dari pekerjaannya |
| Ikon printer di samping judul daftar | **Dibuang** | Judul layar lain tidak berikon; bilah atas memakai `BilahAtas` bersama |
| Teks "Tarik ke bawah untuk segarkan" yang selalu tampil | **Diubah** | Diganti indikator tarik untuk segarkan bawaan Material 3 yang muncul saat ditarik |
| Angka tenggat dan sisa pada kartu 2–5 | **Tidak dipakai** | Stitch mengisi angka sendiri; layar memakai data contoh kontrak `pesanan/daftar-berhasil.json` |
| Tombol tindakan di dalam kartu jalur | Diambil | Tindakan per pekerjaan (`pekerjaanId`) tampil di jalurnya |
| "Ajukan pembatalan ke Owner" di dasar layar | **Dipindah** ke lembar "Aksi pesanan" | Tindakan atas pesanan keseluruhan dan "Ubah catatan" dikumpulkan di satu lembar bawah, agar tombol merah tidak tertekan tidak sengaja saat menggulir |
| Kartu pembayaran | Diambil, **disembunyikan** untuk peran tanpa hak pembayaran | Kontrak mengirim `pembayaran: null` untuk Desainer dan Kepala Produksi |
| Navigasi bawah "Lainnya" | Mengikuti aplikasi | Menu bawah mengikuti peran (`MenuUtama.kt`) |

| Tindakan seluruh pesanan (Mulai desain, Langsung produksi) | **Ditambahkan** di kartu kepala | Rancangan Stitch hanya memuat tindakan per jalur; tindakan pesanan menunggu DP tetap terlihat (nonaktif dengan alasan), bukan tersembunyi di lembar |
| Tombol "Aksi pesanan" | **Menempel** di bawah layar | Detail panjang; tombol tetap terjangkau tanpa menggulir ke dasar |

## Hasil di Compose

Tangkapan layar Robolectric (411×891 dp) dari `TampilanPesananTest`, disimpan di `TASK-040/compose/`:

| Berkas | Isi |
|---|---|
| `1-daftar-pesanan-terang.webp`, `2-daftar-pesanan-gelap.webp` | Daftar Owner, tema terang dan gelap, label DEMO |
| `3-daftar-pesanan-desainer.webp` | Daftar Desainer tanpa sisa tagihan |
| `4`–`6-detail-pesanan-*.webp` | Detail Admin: kepala, pekerjaan per jalur, pembayaran, garis waktu |
| `7-detail-pesanan-konfirmasi.webp` | Dialog konfirmasi "Lulus QC spanduk?" |
| `8-detail-pesanan-aksi-gelap.webp` | Lembar "Aksi pesanan" (ubah catatan, ajukan pembatalan) |
| `9-detail-pesanan-desainer.webp` | Detail Desainer tanpa pembayaran, harga, dan tindakan |
| `10-detail-pesanan-menunggu-dp.webp` | Pesanan menunggu DP: Mulai desain nonaktif dengan alasan |

Persetujuan Owner atas desain ini dicatat di pull request TASK-040.
