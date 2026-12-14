# TASK-042a — Desain Stitch: penawaran dan pesanan (web manajemen)

Dibuat 14 Desember 2026 dengan **Stitch** (keputusan N46) lewat server MCP `stitch`.

- Proyek Stitch: `projects/14791646789933366438` ("DAD — TASK-042a Penawaran dan Pesanan (web manajemen)"), perangkat DESKTOP, privat di akun Stitch Owner.
- Sistem desain Stitch: `assets/4397487453583353646`: ungu `#784FAF` utama, teal `#28AAB1` sekunder, oranye `#F29F21` aksen, Plus Jakarta Sans, mode terang, angka uang tabular rata kanan (`docs/desain/arah-visual.md`).

## Layar

| Layar | Berkas | ID layar Stitch | Cara dibuat |
|---|---|---|---|
| Daftar pesanan dengan saringan | `TASK-042a/1-daftar-pesanan.webp` | `ffdfc3cfd50344218ade7e764626ea1b` | `generate_screen_from_text` |
| Detail pesanan dua kolom | `TASK-042a/2-detail-pesanan.webp` | `a0b4f8bee6d049b8887c764f388a178c` | `generate_screen_from_text` |
| Daftar penawaran | `TASK-042a/3-daftar-penawaran.webp` | `ec09653fc5e74107b8fb1a69e670d766` | `generate_screen_from_text` |
| Detail penawaran dengan pemilih versi | `TASK-042a/4-detail-penawaran.webp` | `92151a54441c4eb0a623e64bcbcbe6b4` | `generate_screen_from_text` |

## Prompt (ringkas)

1. **Daftar pesanan:** bilah samping kelompok Operasional; bilah saringan (cari, status, jalur, penanggung jawab, tenggat, "Hanya terlambat"); tabel nomor, judul dan pelanggan, jalur, status, tenggat (merah bila terlambat), penanggung jawab, sisa tagihan; lihat cepat di lembar samping.
2. **Detail pesanan:** kepala (nomor, pelanggan, chip status dan jalur, fakta tenggat dan penanggung jawab); kolom kiri pekerjaan per jalur dan garis waktu; kolom kanan lengket berisi tindakan, pembayaran, dan catatan internal.
3. **Daftar penawaran:** saringan cari, status, jalur; tabel nomor dengan versi, pelanggan dan judul, jalur, status, berlaku sampai (merah bila lewat), total, diubah.
4. **Detail penawaran:** kepala dengan pemilih versi ("v1 Ditolak", "v2 Terkirim"); kiri rincian pekerjaan, termin, ketentuan; kanan lengket ringkasan uang dan tindakan (Buat pesanan, Unduh PDF, Salin tautan pelanggan, Buat versi baru).

## Yang diambil dan yang diubah saat diterapkan ke Next.js

| Hasil Stitch | Keputusan | Alasan |
|---|---|---|
| Tata dua kolom dengan kolom kanan lengket | Diambil | Tindakan dan uang tetap terlihat saat rincian digulir |
| Tabel dengan baris terlambat bergaris merah | Diambil | PSN-05; memakai token `--dad-warna-error` |
| Penomoran halaman 1, 2, 3 | **Diubah** ke "Halaman berikutnya" dan "Ke halaman pertama" | Server memakai kursor (N53 j), jumlah halaman tidak diketahui |
| Urut per kolom | **Tidak dipakai** | Kontrak daftar selalu terbaru diubah lebih dulu; urut lain belum dibutuhkan (N54) |
| Saringan "Penanggung jawab" di daftar penawaran | **Tidak dipakai** | Penawaran tidak punya penanggung jawab di kontrak |
| Pemilih versi berupa tab | Diambil sebagai tautan bulat `aria-current` | Setiap versi punya alamat sendiri, jadi tombol kembali bekerja |
| Tombol "Buat pesanan" nonaktif "Menunggu jawaban pelanggan" | Diambil | Tampil sejak terkirim; disembunyikan saat masih draf |
| Kartu "Jawaban pelanggan" | **Tidak dipakai** | Kontrak rincian belum memuat isi keputusan pelanggan; statusnya sudah tampil di chip |
| Tombol "Ganti tautan pelanggan" | **Ditambahkan** | Endpoint `tautan-baru` (N51) butuh alasan; memakai dialog berbahaya |
| Angka dan nama di rancangan | **Tidak dipakai** | Layar memakai data contoh kontrak berlabel DEMO |

## Hasil di web

Tangkapan layar Chromium 1440 piksel dengan data contoh, peran Owner, di `TASK-042a/web/`:

| Berkas | Isi |
|---|---|
| `1-daftar-pesanan.webp` | Daftar pesanan, saringan bawaan "Belum selesai" |
| `2-detail-pesanan.webp` | Detail pesanan gabungan: pekerjaan per jalur, garis waktu, tindakan, pembayaran, catatan |
| `3-daftar-penawaran.webp` | Daftar penawaran: versi, status, berlaku sampai, total |
| `4-detail-penawaran.webp` | Detail penawaran yang tertahan persetujuan diskon: kirim nonaktif dengan alasan |

Persetujuan Owner atas desain ini dicatat di pull request TASK-042a.
