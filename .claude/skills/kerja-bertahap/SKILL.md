---
name: kerja-bertahap
description: Wajib dipakai setiap kali mengerjakan task dari docs/TASKS.md di proyek DAD. Mengatur kerja bertahap satu task per sesi, tes dulu, gerbang kualitas, dan verifikasi sebelum menyatakan selesai.
---

# Kerja Bertahap DAD

Skill ini mengatur cara Claude Code membangun sistem Desain Aja Dulu: **satu task, langkah kecil, bukti lulus sebelum lanjut.** Tujuannya mencegah error dan bug sejak awal, bukan memperbaikinya belakangan.

Tidak ada cara yang menjamin aplikasi bebas bug sama sekali. Skill ini menekan bug sekecil mungkin dengan tes, pemeriksaan otomatis, dan tinjauan sebelum setiap penggabungan.

## Aturan mutlak

1. **Satu task per sesi.** Jangan mengerjakan task lain, merapikan kode di luar task, atau menambah fitur yang tidak diminta.
2. **Jangan menyatakan selesai tanpa bukti.** "Selesai" berarti semua perintah pemeriksaan dijalankan dan hasilnya lulus, dengan keluaran yang benar-benar terlihat.
3. **Jangan menebak.** Spesifikasi yang tidak jelas ditanyakan ke Owner atau dicatat di `docs/keputusan-terbuka.md`, bukan diisi asumsi.
4. **Jangan mengarang angka bisnis.** Harga, MOQ, durasi, dan batas approval hanya dari dokumen atau Owner.
5. **Jangan menonaktifkan tes, pemeriksa, atau aturan** agar sesuatu lulus.
6. **Jangan bekerja di cabang `main`.**

## Alur satu task

### Langkah 1 — Pahami

1. Baca task di `docs/TASKS.md`: tujuan, skill, kriteria selesai, ketergantungan, dan **Tahap** di tabel urutan (Frontend, Backend, Testing, Deploy, Campuran, atau Fondasi).
1a. Ikuti aturan tahap di `docs/alur-pengembangan.md`: frontend memakai data contoh sesuai kontrak dan menunggu persetujuan Owner; backend memenuhi kontrak dan menyambungkan layar; deploy produksi hanya dengan rilis bertag dan persetujuan Owner.
2. Pastikan task yang menjadi ketergantungan sudah selesai.
3. Baca **hanya** bagian dokumen yang dirujuk task.
4. Tulis ringkasan rencana 3–7 poin. Jika ada yang tidak jelas, berhenti dan tanyakan.

### Langkah 2 — Siapkan

1. Buat cabang: `task/TASK-XXX-judul-singkat`.
2. Muat **hanya** skill yang disebut task (lihat `docs/skill-pengembangan.md`).

### Langkah 3 — Tes dulu (TDD)

1. Tulis tes untuk setiap kriteria selesai.
2. Jalankan tes dan pastikan **gagal** karena fitur belum ada.
3. Untuk aturan bisnis (uang, status, hak akses, verifikasi pembayaran), tes wajib mencakup kasus normal, kasus batas, dan kasus terlarang.

### Langkah 4 — Bangun sekecil mungkin

1. Tulis kode minimal sampai tes lulus.
2. Commit kecil per langkah yang lulus.
3. Semua teks antarmuka, pesan galat, dan komentar berbahasa Indonesia.

### Langkah 5 — Gerbang kualitas

Jalankan semua yang relevan. Satu saja gagal berarti task belum selesai.

| Bagian | Perintah |
|---|---|
| Android | `./gradlew ktlintCheck detekt testDebugUnitTest` dan tes antarmuka Compose bila ada layar |
| Server dan web | `npm run lint`, `npx tsc --noEmit`, `npm test`, `npm audit` |
| Basis data | Migrasi berjalan maju dan mundur di basis data uji |

Tambahan untuk layar:

- [ ] Semua keadaan komponen dibuat (`docs/desain/komponen-dan-navigasi.md` bagian 1).
- [ ] Uji navigasi kembali lulus (bagian 3.3 dokumen yang sama).
- [ ] Warna, font, dan animasi sesuai `docs/desain/arah-visual.md`.

### Langkah 6 — Tinjau diri

Periksa ulang perubahan sendiri seperti peninjau yang teliti:

- [ ] Setiap kriteria selesai di task terpenuhi dan punya tes.
- [ ] Aturan bisnis di `CLAUDE.md` bagian 6 tidak dilanggar.
- [ ] Tidak ada kode, berkas, atau fitur di luar task.
- [ ] Tidak ada rahasia (kata sandi, token, kunci) di kode.
- [ ] Penanganan galat jelas; tidak ada galat yang ditelan diam-diam.

Bila tersedia, gunakan alur tinjauan kode Superpowers.

### Langkah 7 — Serahkan

1. Commit terakhir, push cabang, buka pull request dengan templat `.github/pull_request_template.md`.
2. Beri label tahap (`tahap:frontend`, `tahap:backend`, `tahap:testing`, `tahap:deploy`) dan label gelombang (`G0`–`G6`).
3. Deskripsi pull request: task yang dikerjakan, ringkasan perubahan, hasil setiap perintah gerbang kualitas, cara menguji manual di HP, dan tangkapan layar untuk tahap frontend.
4. Tandai task di `docs/TASKS.md` sebagai menunggu tinjauan Owner.
5. Sarankan `/clear` sebelum task berikutnya.

## Bila terjadi galat atau bug

1. **Berhenti menambah kode.**
2. Reproduksi galat dengan tes yang gagal.
3. Telusuri akar masalah (gunakan debugging sistematis Superpowers); jangan menambal gejala.
4. Perbaiki, pastikan tes tadi lulus, lalu jalankan ulang seluruh gerbang kualitas.
5. Bila galat yang sama gagal diperbaiki tiga kali, berhenti dan laporkan ke Owner beserta temuan.
