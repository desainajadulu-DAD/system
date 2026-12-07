# Alur Pengembangan per Fitur

Keputusan Owner, 7 Desember 2026: setiap fitur DAD dibangun dengan urutan **Frontend → Backend → Testing → Deploy**. Deploy masuk **staging dulu**, lalu **produksi setelah Owner menyetujui**.

Dokumen ini wajib dibaca Claude Code bersama `CLAUDE.md` dan dipakai bersama skill Kerja Bertahap.

## 1. Gambaran

```mermaid
flowchart LR
    K[Kontrak API<br/>skema + data contoh] --> FE[1. Frontend<br/>layar dengan data contoh]
    FE --> OK1{Owner setuju<br/>tampilan?}
    OK1 -->|Belum| FE
    OK1 -->|Ya| BE[2. Backend<br/>API + basis data<br/>sambungkan layar]
    BE --> UJ[3. Testing<br/>integrasi, e2e, HP asli, tablet]
    UJ -->|Gagal| BE
    UJ -->|Lulus| ST[4a. Deploy staging<br/>otomatis setelah merge]
    ST --> OK2{Owner dan tim<br/>coba di staging}
    OK2 -->|Ada temuan| FE
    OK2 -->|Disetujui| PR[4b. Deploy produksi<br/>rilis bertag + persetujuan Owner]
```

## 2. Empat tahap

### Tahap 1. Frontend

Tujuan: Owner melihat dan menyetujui layar **sebelum** server dibuat, sesuai prinsip "Desain Aja Dulu".

1. Tulis atau perbarui **kontrak API** modul itu di `server/src/kontrak/<modul>/`: skema Zod untuk permintaan dan respons, kode galat, serta berkas data contoh JSON yang realistis (tanpa data pelanggan asli).
2. Bangun layar Android dan atau web memakai **data contoh** lewat repositori palsu (`Fake...Repository` di Android, penyedia data contoh di web). Bentuk datanya harus persis sama dengan kontrak.
3. Lengkapi 8 keadaan komponen, aturan tombol kembali, warna, huruf, animasi, dan teks bahasa Indonesia.
4. Tes UI (Compose atau Playwright) dengan data contoh.
5. Pull request diberi label `tahap:frontend` dan **wajib berisi tangkapan layar** HP dan tablet untuk ditinjau Owner.

Selesai bila: Owner menyetujui tampilan di pull request.

### Tahap 2. Backend

Tujuan: membuat layar yang sudah disetujui bekerja dengan data sungguhan.

1. Migrasi basis data dan aturan bisnis dengan TDD (tes dulu), mengikuti skill DAD Postgres.
2. Endpoint API yang **memenuhi kontrak** tanpa mengubah bentuknya. Bila kontrak harus berubah, ubah kontrak, data contoh, dan layar di pull request yang sama, lalu jelaskan alasannya.
3. **Sambungkan** layar dari data contoh ke API sungguhan. Repositori palsu tetap disimpan untuk tes.
4. Tes kontrak: respons API divalidasi dengan skema kontrak yang sama dengan yang dipakai layar.
5. Pull request diberi label `tahap:backend`.

Selesai bila: semua gerbang kualitas lulus dan layar menampilkan data dari server lokal.

### Tahap 3. Testing

Tujuan: membuktikan fitur benar dari ujung ke ujung sebelum dilihat tim.

1. Tes alur ujung ke ujung (end-to-end): web dengan Playwright, Android dengan tes UI Compose terhadap server uji.
2. Uji jalur gagal: hak akses tiap peran, validasi, aturan uang dan status.
3. Uji manual di **HP Android asli dan tablet**; catat hasilnya di pull request.
4. Jalankan ulang skenario UAT terkait di `docs/PRD.md` bagian 10.2.
5. Uji regresi: seluruh tes gelombang sebelumnya tetap lulus.

Di akhir setiap gelombang ada **task testing gelombang** (TASK-029, TASK-049, TASK-069, TASK-109) dan UAT penuh di TASK-084.

Selesai bila: semua tes lulus dan tidak ada temuan terbuka berprioritas tinggi.

### Tahap 4. Deploy

**4a. Staging** (server uji, berisi data contoh, bukan data pelanggan asli)

- Otomatis lewat GitHub Actions setiap kali pull request digabung ke `main`.
- Aplikasi Android versi staging (`app-internal` varian `staging`) menunjuk ke server staging dan dibagikan ke tim sebagai APK uji.
- Tim mencoba fitur; temuan dicatat sebagai issue berlabel `temuan-staging`.

**4b. Produksi** (server yang dipakai sehari-hari)

- Hanya dari **rilis bertag** (misalnya `v0.3.0`) yang dibuat setelah Owner menyetujui hasil staging.
- Memakai GitHub Environment `produksi` dengan **persetujuan wajib dari Surya** sebelum deploy berjalan.
- Sebelum deploy: cadangan basis data otomatis. Setelah deploy: cek `GET /api/v1/kesehatan`; bila gagal, kembali ke rilis sebelumnya.
- Catatan rilis berbahasa Indonesia ditulis di halaman rilis GitHub.

Sampai server staging tersedia (TASK-082, menunggu keputusan D2), tahap deploy dicatat sebagai **"siap deploy"** di daftar task dan dijalankan begitu staging siap.

## 3. Penanda di GitHub

Penanda ini membuat setiap pekerjaan terbaca jelas di GitHub, baik oleh Owner maupun oleh Claude Code di sesi berikutnya.

| Penanda | Nilai |
|---|---|
| Cabang | `task/TASK-XXX-judul-singkat` |
| Label tahap | `tahap:frontend`, `tahap:backend`, `tahap:testing`, `tahap:deploy` |
| Label gelombang | `G0` sampai `G6` |
| Label lain | `menunggu-keputusan`, `temuan-staging`, `perlu-persetujuan-owner` |
| Templat pull request | `.github/pull_request_template.md` (daftar centang per tahap) |
| Environment | `staging` (otomatis), `produksi` (persetujuan Surya) |
| Tag rilis | `vMAJOR.MINOR.PATCH`, contoh `v0.1.0` untuk G1 |

## 4. Aturan untuk Claude Code

1. Sebelum mulai, tentukan **tahap** task dari `docs/TASKS.md` (kolom Tahap di daftar urutan fitur).
2. Jangan membuat backend untuk layar yang belum disetujui Owner.
3. Jangan mengubah kontrak API diam-diam; perubahan kontrak selalu disebut di pull request.
4. Task campuran (frontend dan backend dalam satu task) tetap dikerjakan berurutan di dalam task: kontrak dan layar dulu, lalu server, lalu tes.
5. Jangan pernah deploy ke produksi tanpa rilis bertag dan persetujuan Owner.
6. Staging tidak boleh berisi data pelanggan asli.
