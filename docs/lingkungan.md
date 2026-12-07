# Lingkungan Pengembangan

Catatan alat dan perangkat yang dipakai untuk membangun sistem DAD. Dibuat di TASK-001 (7 Desember 2026). Perbarui berkas ini setiap kali ada alat yang diganti versinya atau perangkat tim yang berubah.

## 1. PC pengembang

| Butir | Nilai |
|---|---|
| Sistem operasi | Windows 11 Home Single Language, build 26200 |
| Akun GitHub aktif di `gh` | `desainajadulu-DAD` |

## 2. Alat (PRD bagian 9.1)

Semua cek dijalankan pada 7 Desember 2026 dengan perintah di kolom "Cara cek" PRD 9.1.

| No | Alat | Versi | Hasil cek |
|---|---|---|---|
| 1 | Git | 2.56.0.windows.1 | Lulus (`git --version`) |
| 1 | GitHub CLI (`gh`) | 2.96.0 | Lulus (`gh auth status`: masuk sebagai `desainajadulu-DAD`) |
| 2 | Node.js | v24.18.0 | Lulus (minimal 22) |
| 2 | npm | 11.16.0 | Lulus |
| 3 | Docker Desktop (engine) | 29.9.2 | Lulus (`docker run --rm hello-world`) |
| 4 | Android Studio | 2026.2.2 (build AI-262.10968.63.2622.17032966) | Terpasang lewat winget `Google.AndroidStudio` |
| 4 | JDK bawaan Android Studio (JBR) | OpenJDK 25.0.4.1 | Lulus |
| 4 | Android SDK Platform | android-36, android-36.1, android-37.0, android-37.1 | Terpasang; 37.0 dan 37.1 ditambahkan di TASK-003 (8 Desember 2026) karena Compose 1.13 dan AndroidX terkini mewajibkan `compileSdk` 37.1 |
| 4 | Android SDK Build-Tools | 36.0.0, 36.1.0, 37.0.0 | Terpasang |
| 4 | Android SDK Platform-Tools (`adb`) | 37.0.0 | Lulus; ditambahkan ke PATH pengguna, `ANDROID_HOME` disetel |
| 4 | Android SDK Command-line Tools | 12.0 | Terpasang |
| 4 | Android Emulator | 36.5.11 | Lulus: AVD `DAD_Pixel_API36` (Pixel 7, Android 16 / API 36, Google APIs x86_64) boot sampai `sys.boot_completed=1` |
| 5 | Python | 3.12.10 | Lulus (`python --version`) |
| 6 | Claude Code | 2.1.334 | Lulus (`claude --version`) |
| 7 | HP Android tim dan tablet | Android 16 (lihat bagian 4) | Versi dari Owner; `adb devices` dengan perangkat fisik belum dijalankan |
| 8 | Printer struk Bluetooth | — | Ditunda atas keputusan Owner (7 Desember 2026) |

Catatan cek nomor 4: PRD meminta "proyek contoh bisa dijalankan di emulator". Yang sudah dibuktikan di TASK-001 adalah emulator boot penuh. Proyek Android pertama baru dibuat di TASK-003, jadi uji jalan proyek di emulator dilakukan di sana. Hasil TASK-003 (8 Desember 2026): `app-internal` dan `app-member` terpasang dan terbuka di `DAD_Pixel_API36`. Emulator butuh ruang kosong sekitar 8 GB di drive C:; bila kurang, emulator menolak menyala.

## 3. Skill dan plugin Claude Code

Hasil `.\scripts\pasang-skill.ps1` pada 7 Desember 2026: kode keluar 0, "Semua siap: 4 plugin dan 15 skill". Diperiksa ulang dengan `claude plugin list`: keempat plugin berstatus enabled dengan cakupan proyek.

| Jenis | Daftar |
|---|---|
| Plugin (cakupan proyek) | `superpowers@superpowers-marketplace` 7.0.2, `ui-ux-pro-max@ui-ux-pro-max-skill` 2.15.0, `material-3@material-3-skill` 1.1.1, `android-skills@android-skills` 5.9.0 |
| Skill di `.claude/skills/` | kerja-bertahap, prd-profesional, dad-postgres, vercel-react-best-practices, supabase-postgres-best-practices, database-migrations, postgresql-table-design, postgresql-code-review, security-and-hardening, accessibility-engineering, ci-cd-and-automation, observability-and-instrumentation, security-audit, diagram-design, motion-dev-animations |

## 4. Perangkat Android tim

Versi dibaca dengan `adb shell getprop ro.build.version.release` dan `ro.build.version.sdk` saat perangkat tersambung lewat USB debugging. Batas minimal: Android 8.0 (API 26). Perangkat di bawah batas itu dilaporkan ke Owner sebelum TASK-003.

| Perangkat | Pemakai / peran | Model | Versi Android | API | Status |
|---|---|---|---|---|---|
| HP tim dan tablet | Tim DAD | belum dicatat | 16 | 36 | Dilaporkan Owner pada 7 Desember 2026; di atas batas minimal Android 8.0. Model per perangkat dan cek `adb` menyusul |

## 5. Perlindungan cabang `main`

**Belum aktif.** Pada 7 Desember 2026 perintah berikut dijalankan atas permintaan Owner:

```text
gh api -X PUT repos/desainajadulu-DAD/system/branches/main/protection
  (wajib pull request, wajib lulus pemeriksaan "Periksa repositori", tanpa force push dan hapus cabang)
```

GitHub menjawab HTTP 403: "Upgrade to GitHub Pro or make this repository public to enable this feature." Repositori privat di paket gratis tidak bisa memakai perlindungan cabang. Dicatat sebagai keputusan terbuka **D6** di `docs/keputusan-terbuka.md`.

Bila Owner berlangganan GitHub Pro, jalankan ulang perintah di atas atau atur dari https://github.com/desainajadulu-DAD/system/settings/branches dengan isian yang sama. Pemeriksaan `server.yml` dan `android.yml` dari TASK-004 ditambahkan sebagai pemeriksaan wajib setelah tersedia.

## 6. Pemeriksaan otomatis GitHub Actions

Alur `.github/workflows/repositori.yml` (pemeriksaan "Periksa repositori") berjalan di setiap pull request dan push ke `main`: dokumen wajib ada, 15 skill proyek lengkap, `.claude/settings.json` berisi 4 plugin, dan `skills-lock.json` valid. Gerbang kualitas server dan Android dibuat di TASK-004.
