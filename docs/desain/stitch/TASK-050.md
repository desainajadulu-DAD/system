# TASK-050 — Desain Stitch: halaman unggah file pelanggan (web HP)

Dibuat 15 Desember 2026 dengan **Stitch** (keputusan N46) lewat server MCP `stitch`.

- Proyek Stitch: `projects/8765385155639989343` (proyek web HP pelanggan, sama dengan TASK-033), privat di akun Stitch Owner.
- Sistem desain Stitch: `assets/4397487453583353646` ("DAD Material 3"): ungu `#784FAF`, teal `#28AAB1`, oranye `#F29F21`, arang `#2D3136`, Plus Jakarta Sans, sudut 12. Jenis perangkat: MOBILE.

## Layar

| Layar | Berkas | ID layar Stitch |
|---|---|---|
| Kirim file desain (panduan, area unggah, sedang dikirim dengan bilah kemajuan, galat per berkas, file yang sudah diterima) | `TASK-050/1-unggah-file.webp` | `150ff59e94d44df39ccf974ba68dfe58` |

Dibuat dengan `generate_screen_from_text`. Prompt melarang harga dan nominal uang di halaman ini.

## Yang diambil dan yang diubah saat diterapkan ke Next.js (`/u/[kode]`)

| Hasil Stitch | Keputusan | Alasan |
|---|---|---|
| Kop logo, judul "Kirim file desain", nomor pesanan, nama pelanggan | Diambil | Sama dengan halaman penawaran `/p/[kode]`; kelas CSS dipakai bersama |
| Tombol unduh di kop | **Tidak dipakai** | Halaman ini untuk mengirim, bukan mengunduh |
| Kartu panduan tiga baris | Diambil, **isi dari server** | Jenis, ukuran, dan jumlah maksimal berasal dari pengaturan toko bagian Unggahan, bukan angka tetap |
| Area unggah bergaris putus-putus "Ketuk untuk memilih file" | Diambil sebagai tombol (bisa diketuk, difokus papan ketik, dan menerima seret-lepas) | Aksesibilitas: area sentuh besar dan bisa dipakai tanpa layar sentuh |
| Daftar "Sedang dikirim" dengan bilah kemajuan dan tombol batal | Diambil | Berkas dikirim satu per satu dengan kemajuan nyata; batal menghentikan kiriman |
| Baris galat merah per berkas | Diambil | Pesan dari server (jenis dari isi berkas, ukuran, batas jumlah) |
| Daftar "File yang sudah diterima" dengan centang teal | Diambil; baris bisa diketuk | Dibuka lewat URL bertanda tangan berumur 5 menit |
| Waktu "Diterima 15 Des 2026, 14.20" | Diambil | Format waktu WIB yang sama dengan halaman lain |
| Kaki halaman (WhatsApp, lokasi workshop, tahun) | **Tidak dipakai** | Tahun buatan Stitch salah (2025) dan kaki tidak dibutuhkan di halaman satu tugas |
| Contoh nama berkas dan ukuran | **Tidak dipakai** | Data contoh berlabel DEMO hanya di kontrak `server/src/kontrak/berkas/contoh/` |
