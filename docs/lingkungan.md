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
| 4 | Android SDK Platform | android-36, android-36.1 | Terpasang |
| 4 | Android SDK Build-Tools | 36.0.0, 36.1.0, 37.0.0 | Terpasang |
| 4 | Android SDK Platform-Tools (`adb`) | 37.0.0 | Lulus; ditambahkan ke PATH pengguna, `ANDROID_HOME` disetel |
| 4 | Android SDK Command-line Tools | 12.0 | Terpasang |
| 4 | Android Emulator | 36.5.11 | Lulus: AVD `DAD_Pixel_API36` (Pixel 7, Android 16 / API 36, Google APIs x86_64) boot sampai `sys.boot_completed=1` |
| 5 | Python | 3.12.10 | Lulus (`python --version`) |
| 6 | Claude Code | 2.1.334 | Lulus (`claude --version`) |
| 7 | HP Android tim dan tablet | Android 16 (lihat bagian 4) | Versi dari Owner; `adb devices` dengan perangkat fisik belum dijalankan |
| 8 | Printer struk Bluetooth | — | Ditunda atas keputusan Owner (7 Desember 2026) |

Catatan cek nomor 4: PRD meminta "proyek contoh bisa dijalankan di emulator". Yang sudah dibuktikan di TASK-001 adalah emulator boot penuh. Proyek Android pertama baru dibuat di TASK-003, jadi uji jalan proyek di emulator dilakukan di sana.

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

## 5. Perlindungan cabang `main` (langkah untuk Owner)

Perlindungan cabang belum aktif. Di TASK-001, perintah `gh api` untuk mengaktifkannya ditolak oleh pengaman Claude Code, jadi langkah ini dikerjakan Owner dari GitHub:

1. Buka https://github.com/desainajadulu-DAD/system/settings/branches dengan akun `desainajadulu-DAD`.
2. Klik **Add branch ruleset** (atau **Add classic branch protection rule**), lalu isi pola cabang `main`.
3. Centang **Require a pull request before merging**.
4. Centang **Require status checks to pass**. Pemeriksaan GitHub Actions baru tersedia setelah TASK-004; setelah itu pilih pemeriksaan gerbang kualitas sebagai wajib.
5. Centang **Block force pushes** dan larang penghapusan cabang, lalu simpan.

Catatan: repositori ini privat. Bila GitHub menampilkan pesan bahwa fitur ini butuh paket berbayar (GitHub Pro atau Team), catat sebagai keputusan terbuka untuk Owner.
