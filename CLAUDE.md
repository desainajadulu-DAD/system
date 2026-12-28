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
- **Alur per fitur: Frontend → Backend → Testing → Deploy** (keputusan Owner 7 Desember 2026). Frontend dengan data contoh sesuai kontrak API dan disetujui Owner dulu; backend memenuhi kontrak dan menyambungkan layar; testing ujung ke ujung dan di HP asli; deploy ke staging otomatis, ke produksi hanya lewat rilis bertag dengan persetujuan Owner. Rincian: `docs/alur-pengembangan.md`.
- **PRD dan kode baru hanya dibuat setelah Owner (Surya) memberi izin tegas.**
- **Keputusan mandiri** (keputusan Owner 10 Desember 2026): pilihan teknis dan desain diputuskan Claude sendiri tanpa bertanya, dicatat, dan dilaporkan; angka bisnis, aturan uang, hak akses, biaya, data pribadi, dan tindakan yang sulit dibatalkan tetap ditanyakan. Rincian: `.claude/skills/keputusan-mandiri/`.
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

## 4. Skill wajib per tahap (lisensi MIT)

Rincian, sumber, dan cara pasang: `docs/skill-pengembangan.md`.

| Tahap | Skill yang dipakai |
|---|---|
| Semua tahap | Superpowers (rencana, TDD, tinjauan kode, debugging) dan **Kerja Bertahap** (`.claude/skills/kerja-bertahap/`), wajib untuk setiap task; **Keputusan Mandiri** (`.claude/skills/keputusan-mandiri/`); **Token Saver** (`.claude/skills/token-saver-claude-code/`) bila batas pemakaian hampir habis atau untuk audit hemat token |
| Perencanaan | PRD Profesional (`.claude/skills/prd-profesional/`), Diagram Design |
| Desain UI/UX | **Stitch dan Stitch Agent wajib untuk setiap desain layar baru atau rancang ulang** (keputusan Owner 14 Desember 2026, N46): rancangan dibuat di Stitch lewat MCP `stitch`, mengikuti `docs/desain/arah-visual.md` dan `docs/brand/`, lalu hasilnya (tautan proyek, tangkapan layar, catatan) disimpan di `docs/desain/stitch/` sebelum diterapkan ke Compose atau Next.js; **layar yang dibangun wajib sama dengan rancangan Stitch** (tata letak, urutan kartu, komponen, ikon, kerapatan), penyimpangan hanya karena data, aturan bisnis, aksesibilitas, atau batas komponen dan dicatat, dan setiap PR layar wajib melampirkan **gambar perbandingan berdampingan** Stitch dan hasil (`docs/desain/stitch/TASK-XXX/banding-*.webp`) (N68); kunci API Stitch hanya di konfigurasi MCP lokal, rahasia jaringan, atau rahasia GitHub Actions `STITCH_API_KEY`, **tidak pernah di berkas repositori**. Aturan ini berlaku untuk **setiap agen AI** di repositori ini (`AGENTS.md`). UI UX Pro Max, **sekali di awal**, mengikuti `docs/desain/arah-visual.md` (warna, font, animasi) dan `docs/brand/`; hasilnya disimpan di `docs/desain/`; **Unslop Anything** (`.claude/skills/unslop-anything/`) untuk meninjau dan memoles layar jadi agar tidak terlihat generik atau membosankan, tanpa mengubah palet dan font yang sudah ditetapkan; **Tulisan Antarmuka** (`.claude/skills/tulisan-antarmuka/`) untuk setiap teks yang dibaca pengguna (istilah baku, pola tombol, pesan, uang, tanggal, WhatsApp) |
| Android | Material 3, Android Skills |
| Server dan web | Vercel React Best Practices; Motion.dev Animations untuk animasi web |
| Basis data | **DAD Postgres** (`.claude/skills/dad-postgres/`, wajib dan menang bila bertentangan), Postgres Best Practices, Database Migrations (migrasi), PostgreSQL Table Design (tabel baru), PostgreSQL Code Review (migrasi besar) |
| Testing web | **Uji E2E DAD** (`.claude/skills/uji-e2e-dad/`): pola tes Playwright di `server/tes/e2e/` (pencari elemen, data contoh, peran, tampilan HP, navigasi kembali) |
| Tinjauan, CI, dan rilis | Agent Skills terpilih: keamanan, aksesibilitas, CI/CD, observabilitas; Security Audit sebelum go-live |

- Pakai hanya skill untuk tahap yang sedang dikerjakan. **Urutan pakai per tahap ada di satu tempat:** bagian "Peta skill per tahap" di `.claude/skills/kerja-bertahap/SKILL.md` (N76). Setiap sesi dimulai dengan `bash scripts/cek-sesi.sh`.
- **Ruflo** (`ruvnet/ruflo` v3.88.0, keputusan Owner N77): swarm (banyak agen paralel) hanya untuk pekerjaan yang benar-benar bisa dipecah, misalnya tinjauan atau tes di banyak modul sekaligus, paling banyak 4 agen (`.mcp.json`). Satu task per sesi, aturan bahasa, alur Frontend → Backend → Testing → Deploy, dan aturan bisnis bagian 6 tetap berlaku untuk setiap agen. Jangan menjalankan `npx ruflo init --force`, karena perintah itu menimpa pengaturan proyek.
- Sesi cloud memasang 4 plugin dan MCP Stitch otomatis lewat skrip penyiapan lingkungan "system". Kunci Stitch disimpan sebagai rahasia jaringan `stitch.googleapis.com` dengan header `X-Goog-Api-Key`.
- Skill baru hanya ditambahkan bila lisensinya MIT dan sudah diperiksa.
- Skill pemeriksa App Store/Play Store ditunda sampai mendekati rilis.
- Alat perburuan bug ofensif (red-team) tidak dipakai di proyek ini.

## 4a. Aturan hemat token

1. **Satu sesi untuk satu task** dari `docs/TASKS.md`. Setelah selesai dan di-commit, jalankan `/clear` sebelum task berikutnya.
2. **Baca seperlunya.** Buka bagian dokumen yang relevan dengan task, bukan seluruh folder `docs/`.
3. **Jangan menjalankan ulang skill yang hasilnya sudah tersimpan.** Sistem desain dibaca dari `docs/desain/`, keputusan dari `docs/keputusan-terbuka.md`.
4. **Penelusuran berkas besar** diserahkan ke subagent agar konteks utama tetap ringkas.
5. **Jawaban ringkas.** Jangan menyalin isi berkas ke percakapan; sebut lokasi berkasnya.
6. Jika percakapan sudah panjang, jalankan `/compact` sebelum melanjutkan.
7. **Keluaran perintah dibuat ringkas.** Pakai `git status -s`, `git diff --stat`, `git log --oneline -n 20`; jalankan tes tersempit yang membuktikan perubahan, potong keluaran panjang dengan `tail`/`grep`; tes lengkap sekali di akhir.
8. **Gabungkan langkah.** Panggilan alat yang tidak saling bergantung dikirim bersamaan; semua perubahan satu berkas dibuat dalam satu kali edit.
9. **Hemat tidak boleh mengorbankan benar.** Masalah sulit, keamanan, uang, dan risiko kehilangan data dibaca dan dinalar seperlunya; verifikasi tidak pernah dilewati, cukup dibuat tepat sasaran. Bila permintaan ambigu, ajukan satu pertanyaan daripada menebak.
10. **Pola laporan ke Owner** (keputusan Owner 20 Desember 2026): ringkas, cepat, padat, jelas, dalam urutan **Hasil** (satu kalimat apa yang selesai) → **Bukti** (tes atau pemeriksaan yang lulus, atau yang gagal apa adanya) → **Perlu keputusan Anda** (hanya bila ada, satu pertanyaan jelas). Laporan biasa sekitar 5–8 baris; tidak mengulang isi berkas, cukup menyebut lokasinya; istilah teknis tetap diberi penjelasan singkat. Ringkas tidak berarti menyembunyikan kegagalan atau risiko.

## 5. Pemeriksaan kualitas

Fitur belum selesai sebelum semua pemeriksaan ini lulus:

- **Android:** `ktlint`, `detekt`, tes unit, dan tes antarmuka Compose.
- **Server dan web:** ESLint, pemeriksa tipe TypeScript (`tsc`), tes otomatis, `npm audit`.
- Pengujian manual di minimal satu HP Android asli dan satu tablet.
- Setiap komponen punya semua keadaan wajib, dan setiap layar lulus uji navigasi kembali (`docs/desain/komponen-dan-navigasi.md`).

## 6. Aturan bisnis yang tidak boleh dilanggar

Ringkasan dari `docs/bisnis/04-blueprint-database.md` dan `03-sop-operasional.md`:

- Uang disimpan sebagai **bilangan bulat rupiah**, tidak pernah floating point.
- Transaksi stok dan pembayaran **tidak dihapus atau diedit langsung**; koreksi lewat transaksi pembalik (reversal) atau penyesuaian.
- Data master yang pernah dipakai transaksi **dinonaktifkan, bukan dihapus**.
- Transaksi menyimpan **salinan (snapshot)** deskripsi, harga, dan spesifikasi saat dibuat.
- Pesanan masuk produksi hanya setelah **DP 50% terverifikasi** dari mutasi rekening atau tutup kasir, bukan dari tangkapan layar.
- Pencatat pembayaran tidak boleh memverifikasi pembayaran yang sama; barang tidak diserahkan sebelum saldo nol kecuali tempo yang disetujui (`docs/alur-pembayaran.md`).
- Setiap tindakan sensitif tercatat di **jejak audit** (audit log).
- Hak akses mengikuti peran dan prinsip akses seminimal mungkin (least privilege). Akun bersama tidak diizinkan.

## 7. Peta folder

| Folder | Isi |
|---|---|
| `docs/bisnis/` | Dokumen bisnis dari Owner (katalog, satuan, SOP, blueprint basis data) |
| `docs/model-dua-jalur.md` | Satu inti, dua jalur: Jalur Cetak (printshop), Jalur Proyek (workshop), pesanan gabungan |
| `docs/kanal-digital.md` | Google Maps dan seluruh media sosial: kanal resmi dan di mana muncul |
| `docs/fitur-tambahan.md` | Absensi, checklist SOP, pelindung usaha, penggajian, saran lain; pembagian tahap |
| `docs/penggajian.md` | Riset aturan ketenagakerjaan dan rancangan fitur penggajian; tarif dan rumus wajib bisa disetel, tidak ditulis mati |
| `docs/workflow-tim.md` | Alur kerja tim, status pesanan, hak akses per peran |
| `docs/workflow-pelanggan.md` | Perjalanan pelanggan, WhatsApp, tautan status, privasi |
| `docs/alur-pembayaran.md` | Aturan pembayaran, verifikasi, kasir, refund, kontrol anti-kecurangan |
| `docs/toko-online.md` | Toko online, panel verifikasi, member, CRM: asumsi, blocker, pemetaan status, task G7 |
| `docs/keputusan-terbuka.md` | Hal yang menunggu keputusan Owner |
| `docs/data-situs-publik.md` | Data dari desainajadulu.com untuk pembanding |
| `docs/skill-pengembangan.md` | Daftar skill, sumber, lisensi, dan cara pasang |
| `docs/brand/` | Logo dan warna merek DAD |
| `docs/desain/arah-visual.md` | Palet warna, aturan warna tulisan, font, efek kaca, animasi |
| `docs/desain/komponen-dan-navigasi.md` | Katalog komponen wajib, keadaan komponen, aturan tombol kembali |
| `docs/desain/` | Sistem desain hasil UI UX Pro Max (dibuat saat tahap desain) |
| `docs/alur-pengembangan.md` | Alur per fitur Frontend → Backend → Testing → Deploy, label GitHub, staging dan produksi |
| `docs/uji/` | Bukti uji per gelombang: tes otomatis dan daftar uji manual di HP asli, tablet, dan printer |
| `AGENTS.md` | Aturan wajib untuk agen AI selain Claude Code (Stitch, bahasa, cabang, gerbang kualitas) |
| `.github/pull_request_template.md` | Templat pull request dengan daftar centang per tahap |
| `docs/PRD.md` | Kebutuhan produk lengkap: modul berkode, status, data, arsitektur, pedoman Claude, UAT, roadmap |
| `docs/PRD-LENGKAP.md` | Gabungan PRD dan seluruh workflow dalam satu berkas; dibuat ulang dengan `python scripts/gabung-prd.py`, jangan diedit langsung |
| `docs/FITUR.md` | Daftar fitur dengan prioritas, gelombang, dan ketergantungan |
| `docs/TASKS.md` | Urutan kerja Claude Code, satu task per sesi, mulai TASK-001 |
| `scripts/pasang-skill.ps1`, `scripts/pasang-skill.sh` | Memeriksa alat, memasang 4 plugin, dan memastikan 21 skill lengkap (Windows; Linux/macOS) |
| `scripts/cek-sesi.sh` | Pemeriksaan awal sesi, baca-saja: plugin, MCP Stitch, skill, Node, Android SDK, cabang |
| `.claude/skills/` | 21 skill yang sudah diuji dan disertakan (6 buatan proyek, 14 dari repo MIT, 1 pengecualian tanpa lisensi: OpenUI, keputusan N22); lisensi di tiap folder |
| `.claude/settings.json`, `skills-lock.json` | Daftar plugin proyek dan kunci versi skill |
| `server/` | Next.js: API `/api/v1`, web manajemen, tautan status pelanggan (dibuat di TASK-002) |
| `android/` | Aplikasi internal dan aplikasi member (dibuat di TASK-003) |
