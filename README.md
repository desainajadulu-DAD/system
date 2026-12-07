# Sistem Desain Aja Dulu (DAD)

Repositori pusat sistem bisnis digital Desain Aja Dulu, workshop dan printshop di Kota Tebing Tinggi.

## Tujuan

Satu sistem untuk seluruh alur kerja: pelanggan, penawaran, pesanan, DP dan pembayaran, desain, produksi, QC, serah terima, dan laporan. Semua bagian memakai satu sumber data.

## Bagian sistem

| Bagian | Pengguna | Teknologi | Status |
|---|---|---|---|
| Aplikasi Android internal (POS dan manajemen) | Tim DAD | Kotlin + Jetpack Compose | Belum dimulai |
| Server dan basis data | Semua bagian | Next.js API + PostgreSQL | Belum dimulai |
| Web manajemen | Owner, Manager, Admin | Next.js | Belum dimulai |
| Portal dan aplikasi member pelanggan | Pelanggan | Tautan status, Android | Belum dimulai |
| Situs publik dan promosi | Calon pelanggan | Next.js (desainajadulu.com) | Sudah berjalan |

## Tim dan peran

| Nama | Peran |
|---|---|
| Surya | Owner dan CEO, penanggung jawab dan persetujuan akhir |
| Ananda Syafira | Manager, kontrol keuangan dan pekerjaan karyawan |
| Ayura | Admin: layanan pelanggan, kasir, kontrol produk dan QC, alur kerja pesanan |
| Bima | Desainer: desain, revisi, proses cetak |
| Bunga | Periklanan: media sosial dan SEO |
| Heru | Kepala produksi workshop: SPK, QC, serah terima, dan instalasi workshop |

## Isi repositori

| Lokasi | Isi |
|---|---|
| `CLAUDE.md` | Aturan proyek untuk Claude dan pengembang |
| `docs/PRD.md` | PRD lengkap sistem DAD: kebutuhan berkode, status, data, arsitektur, pedoman Claude Code, UAT, roadmap |
| `docs/alur-pengembangan.md` | Alur per fitur: Frontend → Backend → Testing → Deploy (staging, lalu produksi) |
| `docs/PRD-LENGKAP.md` | PRD dan seluruh workflow dalam satu berkas (dibuat otomatis) |
| `docs/FITUR.md` | Daftar fitur dengan prioritas dan gelombang |
| `docs/TASKS.md` | Urutan kerja untuk Claude Code, mulai TASK-001 |
| `scripts/pasang-skill.ps1`, `scripts/pasang-skill.sh` | Pemasang semua skill MVP di PC |
| `docs/bisnis/01-katalog-workshop.md` | Katalog produk dan layanan Workshop (W01–W06) |
| `docs/bisnis/02-master-satuan.md` | Standar satuan produk Printshop dan Workshop |
| `docs/bisnis/03-sop-operasional.md` | SOP operasional dari inquiry sampai tutup order |
| `docs/bisnis/04-blueprint-database.md` | Rancangan modul, tabel, status, dan tahapan implementasi |
| `docs/model-dua-jalur.md` | Model sistem: satu inti, Jalur Cetak dan Jalur Proyek, pesanan gabungan |
| `docs/kanal-digital.md` | Google Maps dan seluruh media sosial di semua bagian sistem |
| `docs/fitur-tambahan.md` | Absensi, checklist SOP, penggajian, dan fitur lain beserta tahapnya |
| `docs/penggajian.md` | Riset aturan penggajian 2026 dan rancangan fitur gaji serta slip PDF |
| `docs/workflow-tim.md` | Alur kerja tim: peran, alur pesanan, status, rutinitas harian, approval, notifikasi |
| `docs/workflow-pelanggan.md` | Perjalanan pelanggan, kanal WhatsApp, tautan status, celah yang ditutup, strategi |
| `docs/alur-pembayaran.md` | Alur pembayaran pelanggan: metode, verifikasi, kasir, 20 kasus khusus, refund, kontrol |
| `docs/brand/` | Logo dan warna merek DAD |
| `docs/desain/arah-visual.md` | Arah visual aplikasi: warna cerah, font Plus Jakarta Sans, animasi |
| `docs/desain/komponen-dan-navigasi.md` | Komponen UI lengkap dan aturan tombol kembali ke menu sebelumnya |
| `docs/keputusan-terbuka.md` | Hal yang menunggu keputusan Owner |
| `docs/data-situs-publik.md` | Data situs publik sebagai pembanding |
| `docs/skill-pengembangan.md` | Skill Claude Code yang dipakai dan cara memasangnya di PC |
| `.claude/skills/prd-profesional/` | Skill penyusun PRD, terbaca otomatis oleh Claude Code |
| `.claude/skills/kerja-bertahap/` | Skill cara kerja Claude Code: satu task per sesi, tes dulu, gerbang kualitas |

## Mulai membangun

1. Siapkan PC sesuai `docs/PRD.md` bagian 9.1.
2. Dari folder repositori, jalankan `.\scripts\pasang-skill.ps1` (Windows) atau `bash scripts/pasang-skill.sh` (Linux/macOS).
3. Buka Claude Code di folder repositori dan ketik:
   ```text
   Kerjakan TASK-001 dari docs/TASKS.md dengan skill kerja-bertahap.
   ```
4. Setiap fitur dikerjakan Frontend → Backend → Testing → Deploy (`docs/alur-pengembangan.md`). Satu task per sesi. Setelah pull request di-merge, jalankan `/clear`, lalu lanjut ke task berikutnya.

## Tahapan

1. Menyiapkan repositori dan dokumen bisnis. **Selesai.**
2. Menyelesaikan keputusan inti. **Selesai**; sisa butir di `docs/keputusan-terbuka.md`.
3. Menulis PRD, daftar fitur, dan task. **Selesai** (6 Desember 2026).
4. Membangun per gelombang G0–G6 (`docs/PRD.md` bagian 12), dimulai dari TASK-001.
