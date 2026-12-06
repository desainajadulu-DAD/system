# Skill Pengembangan untuk Claude Code

Daftar skill yang dipasang di Claude Code (PC) untuk membangun MVP Desain Aja Dulu.
Semua sudah diperiksa: lisensi MIT dan repositori asli. Diperbarui 6 Desember 2026.

## Prinsip memilih skill

- **Satu skill untuk satu bidang.** Skill yang tumpang tindih membuat Claude ragu dan memboroskan token.
- **Dipakai sesuai tahap.** Skill Android tidak dipanggil saat mengerjakan server, dan sebaliknya.
- **Hasil skill disimpan sebagai berkas** (misalnya sistem desain) agar sesi berikutnya cukup membaca berkas, tanpa menjalankan ulang skill.

## Daftar skill

| No | Skill | Repositori | Bintang (kira-kira) | Dipakai untuk | Tahap |
|---|---|---|---|---|---|
| 1 | Superpowers | `obra/superpowers` | — | Brainstorming, rencana kerja, TDD, tinjauan kode, debugging sistematis | Semua tahap |
| 2 | PRD Profesional | `.claude/skills/prd-profesional/` (di repo ini) | — | PRD, daftar fitur, task untuk coding agent | Perencanaan |
| 2a | Kerja Bertahap | `.claude/skills/kerja-bertahap/` (di repo ini) | — | Satu task per sesi, tes dulu, gerbang kualitas, verifikasi sebelum selesai | Semua task |
| 3 | Diagram Design | `cathrynlavery/diagram-design` | 42 ribu | Diagram arsitektur, alur, dan status | Perencanaan |
| 4 | UI UX Pro Max | `nextlevelbuilder/ui-ux-pro-max-skill` | 159 ribu | Sistem desain: gaya, palet warna, font, aturan UX; mendukung Jetpack Compose dan Next.js | Desain (sekali di awal) |
| 5 | Material 3 | `hamen/material-3-skill` | 1,3 ribu | Komponen dan token Material Design 3 di Compose, audit kepatuhan | Android |
| 6 | Android Skills | `rcosteira79/android-skills` | 185 | Arsitektur, Compose, coroutine, Flow, Retrofit, data layer, testing, debugging | Android |
| 7 | Vercel React Best Practices | `vercel-labs/agent-skills` | 31 ribu | Pola dan kinerja React dan Next.js | Server dan web |
| 8 | Postgres Best Practices | `supabase/agent-skills` | 2,9 ribu | Skema, indeks, kueri, dan keamanan PostgreSQL | Basis data |

Catatan lisensi:

- `vercel-labs/agent-skills` menyatakan MIT di README tetapi tidak menyertakan berkas LICENSE.
- `Drjacky/claude-android-ninja` **tidak dipakai** karena berlisensi Apache-2.0, bukan MIT.
- `ui-ux-pro-max` membutuhkan Python 3 di PC untuk skrip pencariannya.

## Cara memasang di Claude Code (PC)

Cara tercepat: jalankan `scripts/pasang-skill.ps1` (Windows) atau `scripts/pasang-skill.sh` (Linux/macOS) dari folder repositori. Skrip menjalankan semua perintah di bawah, memeriksa alat yang dibutuhkan, dan melaporkan langkah yang gagal. Perintah manual:

Jalankan di dalam Claude Code, dari folder repositori ini:

```text
/plugin install superpowers@claude-plugins-official

/plugin marketplace add nextlevelbuilder/ui-ux-pro-max-skill
/plugin install ui-ux-pro-max@ui-ux-pro-max-skill

/plugin marketplace add hamen/material-3-skill
/plugin install material-3@material-3-skill

/plugin marketplace add rcosteira79/android-skills
/plugin install android-skills@android-skills
```

Jalankan di terminal biasa (butuh Node.js), dari folder repositori ini:

```bash
npx skills add vercel-labs/agent-skills --skill vercel-react-best-practices
npx skills add supabase/agent-skills --skill supabase-postgres-best-practices
git clone https://github.com/cathrynlavery/diagram-design.git .claude/skills/diagram-design
```

Skill **PRD Profesional** dan **Kerja Bertahap** sudah ada di `.claude/skills/` dan terbaca otomatis.

Setelah memasang, tutup lalu buka ulang Claude Code.

## Skill yang ditunda

| Skill | Alasan |
|---|---|
| Pemeriksa App Store/Play Store (`rahimdev4/app-store-audit-skill`, `devsemih/appstore-review-skill`) | Baru dibutuhkan mendekati rilis ke Play Store |
| Mermaid | Tambahkan bila diagram perlu dibandingkan versinya di pull request |

## Skill yang tidak dipakai

| Skill | Alasan |
|---|---|
| `elementalsouls/Claude-BugHunter` | Alat perburuan bug ofensif; tidak sesuai kebijakan proyek |
| `ZhangHanDong/rust-skills` | Proyek tidak lagi memakai Rust |

## Sumber

- https://github.com/nextlevelbuilder/ui-ux-pro-max-skill
- https://github.com/rcosteira79/android-skills
- https://github.com/hamen/material-3-skill
- https://github.com/Drjacky/claude-android-ninja
- https://skills.sh/vercel-labs/agent-skills
- https://supabase.com/blog/postgres-best-practices-for-ai-agents
- https://dev.to/skillselion/diagram-design-in-claude-code-six-steps-from-your-prompt-to-the-html-file-45c3
