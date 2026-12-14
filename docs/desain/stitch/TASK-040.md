# TASK-040 — Desain Stitch: layar pesanan Android (daftar, saringan, detail)

Dibuat 14 Desember 2026 dengan **Stitch** dan **Stitch Agent** (keputusan N46) lewat server MCP `stitch`.

- Proyek Stitch: `projects/251373482276134287` ("DAD — TASK-040 Pesanan (Android)"), privat di akun Stitch Owner.
- Sistem desain Stitch: `assets/4397487453583353646` ("DAD Material 3"), sama dengan TASK-033 dan TASK-039: ungu `#784FAF`, teal `#28AAB1`, oranye `#F29F21`, arang `#2D3136`, Plus Jakarta Sans, sudut 12.

## Layar

| Layar | Berkas | ID layar Stitch |
|---|---|---|
| Daftar pesanan: chip status, saringan jalur dan penanggung jawab, kartu dengan tanda terlambat | `TASK-040/1-daftar.webp` | `45a92a6955df4453b7c84ee62a501d87` |
| Detail pesanan: kepala, garis waktu status, item per jalur, pembayaran, tindakan | `TASK-040/2-detail.webp` | `c1be328dc08c4d63af8f6a8d3e088c62` |

Keduanya dibuat dengan `generate_screen_from_text`. Prompt meminta urutan tenggat terdekat, garis merah di tepi kiri kartu yang terlambat, label **DEMO** pada nama dan angka contoh, dan satu tombol utama untuk tindakan berikutnya.

## Yang diambil dan yang diubah saat diterapkan ke Compose

| Hasil Stitch | Keputusan | Alasan |
|---|---|---|
| Kartu dengan garis merah kiri dan lencana "Terlambat N hari" | Diambil | Pesanan terlambat terlihat tanpa membaca tanggal |
| Lencana jalur (Cetak/Proyek/Gabungan) dan chip status berwarna | Diambil | Memakai `WarnaStatusDad` yang sama dengan modul lain |
| Satu baris chip saringan (status, jalur, penanggung jawab) | **Diubah** | Dipecah menjadi dua baris: chip status per kode, lalu Terlambat, jalur, penanggung jawab, dan tenggat; status perlu satu ketukan |
| Nomor dan lencana sebaris | **Diubah** | Nomor di baris sendiri, lencana di bawahnya; nomor tidak terpotong di HP sempit |
| Ikon segarkan di atas daftar | **Diganti** | Tarik untuk segarkan (`DaftarDad`), sama dengan layar daftar lain |
| Bilah navigasi bawah | **Tidak diambil** | Menu mengikuti navigasi aplikasi internal yang sudah ada (N8) |
| Garis waktu dengan langkah "Penawaran disetujui", "DP terverifikasi" | **Diubah** | Memakai status pesanan resmi (PRD bagian 5) dari `riwayat` server; langkah berikutnya dihitung dari status dan sisa pembayaran |
| Tombol "Pindahkan ke QC" dan tombol kedua | **Diubah** | Tindakan utama dari server dengan dialog konfirmasi; tindakan lain di lembar "Aksi pesanan". "Catat pembayaran" ditunda ke modul pembayaran |
| Kotak "Menunggu verifikasi 1 bukti" | Diambil | Mengingatkan bahwa DP belum sah sebelum diverifikasi |

## Hasil penerapan (Compose)

Modul `android/fitur/pesanan`. Tangkapan layar dari tes Compose Robolectric dengan data contoh kontrak:

| Keadaan | Berkas |
|---|---|
| Daftar dengan pesanan terlambat di atas | `TASK-040/hasil-1-daftar.webp` |
| Detail PSN-2026-0003 (Gabungan, pembayaran sebagian) | `TASK-040/hasil-2-detail.webp` |
| Dialog konfirmasi pindah status | `TASK-040/hasil-3-konfirmasi.webp` |
| Detail untuk peran hanya baca (tanpa tindakan) | `TASK-040/hasil-4-detail-tanpa-tindakan.webp` |
