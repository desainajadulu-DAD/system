# Aturan Proyek — Sistem Desain Aja Dulu (DAD)

Berkas ini dibaca Claude di setiap sesi. Semua aturan di sini wajib diikuti.

## 1. Bahasa

- Bahasa Indonesia adalah bahasa resmi proyek: penjelasan, dokumentasi, komentar kode, pesan commit, judul dan isi pull request.
- Seluruh antarmuka aplikasi (menu, tombol, notifikasi, pesan kesalahan, panduan) wajib berbahasa Indonesia.
- Nama variabel boleh bahasa Inggris bila mengikuti standar pustaka; selebihnya utamakan bahasa Indonesia yang jelas.
- Istilah Inggris (bisnis atau teknis) diberi penjelasan singkat dalam bahasa Indonesia.

## 2. Cara kerja

- **Kerja terstruktur.** Setiap pekerjaan dipecah menjadi daftar tugas, dikerjakan berurutan, dan dicentang saat selesai.
- **Tidak ada pekerjaan langsung di cabang `main`.** Semua perubahan lewat cabang baru dan pull request.
- **PRD dan kode baru hanya dibuat setelah Owner (Surya) memberi izin tegas.**
- **Jangan mengarang angka bisnis.** Harga, HPP, MOQ, durasi, dan batas approval hanya dari Owner atau dokumen di `docs/bisnis/`.
- **Data yang bertentangan dicatat**, tidak dipilih diam-diam. Tambahkan ke `docs/keputusan-terbuka.md`.
- Commit kecil dan bermakna; satu commit untuk satu perubahan.

## 3. Teknologi (keputusan 6 Desember 2026)

| Bagian | Teknologi |
|---|---|
| Aplikasi Android (patokan utama) | Kotlin + Jetpack Compose |
| Server dan API | Next.js (TypeScript) |
| Basis data | PostgreSQL |
| Web manajemen (komputer) | Next.js |
| Situs publik dan promosi | Next.js yang sudah berjalan di desainajadulu.com |

Semua permukaan memakai **satu server dan satu basis data** sebagai satu sumber kebenaran.

## 4. Skill wajib (lisensi MIT)

| Skill | Sumber | Dipakai untuk |
|---|---|---|
| Superpowers | `obra/superpowers` | Brainstorming, rencana, pengujian lebih dulu (TDD), tinjauan kode |
| Diagram Design | `cathrynlavery/diagram-design` | Diagram arsitektur dan alur |
| Material 3 | `hamen/material-3-skill` | Standar tampilan aplikasi Android |
| PRD Profesional | skill akun `prd-profesional` | Menyusun PRD, daftar fitur, dan task |

Skill baru hanya ditambahkan bila lisensinya MIT dan sudah diperiksa.
Skill pemeriksa App Store/Play Store ditunda sampai mendekati rilis.
Alat perburuan bug ofensif (red-team) tidak dipakai di proyek ini.

## 5. Pemeriksaan kualitas

Fitur belum selesai sebelum semua pemeriksaan ini lulus:

- **Android:** `ktlint`, `detekt`, tes unit, dan tes antarmuka Compose.
- **Server dan web:** ESLint, pemeriksa tipe TypeScript (`tsc`), tes otomatis, `npm audit`.
- Pengujian manual di minimal satu HP Android asli dan satu tablet.

## 6. Aturan bisnis yang tidak boleh dilanggar

Ringkasan dari `docs/bisnis/04-blueprint-database.md` dan `03-sop-operasional.md`:

- Uang disimpan sebagai **bilangan bulat rupiah**, tidak pernah floating point.
- Transaksi stok dan pembayaran **tidak dihapus atau diedit langsung**; koreksi lewat transaksi pembalik (reversal) atau penyesuaian.
- Data master yang pernah dipakai transaksi **dinonaktifkan, bukan dihapus**.
- Transaksi menyimpan **salinan (snapshot)** deskripsi, harga, dan spesifikasi saat dibuat.
- Pesanan masuk produksi hanya setelah **DP 50% terverifikasi** dari mutasi rekening, bukan dari tangkapan layar.
- Setiap tindakan sensitif tercatat di **jejak audit** (audit log).
- Hak akses mengikuti peran dan prinsip akses seminimal mungkin (least privilege). Akun bersama tidak diizinkan.

## 7. Peta folder

| Folder | Isi |
|---|---|
| `docs/bisnis/` | Dokumen bisnis dari Owner (katalog, satuan, SOP, blueprint basis data) |
| `docs/keputusan-terbuka.md` | Hal yang menunggu keputusan Owner |
| `docs/data-situs-publik.md` | Data dari desainajadulu.com untuk pembanding |
| `server/`, `android/`, `web/` | Dibuat saat mulai menulis kode |
