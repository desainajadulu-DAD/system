# Skill Pengembangan untuk Claude Code

Daftar skill yang dipasang di Claude Code (PC) untuk membangun MVP Desain Aja Dulu.
Semua sudah diperiksa: lisensi MIT dan repositori asli. Diperbarui 7 Desember 2026 (tambahan skill basis data, kualitas, keamanan, dan animasi web).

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
| 8 | Postgres Best Practices | `supabase/agent-skills` | 2,9 ribu | Skema, indeks, kueri, dan keamanan PostgreSQL. Abaikan bagian RLS `auth.uid()` dan pooling Supabase | Basis data |
| 8a | **DAD Postgres** | `.claude/skills/dad-postgres/` (di repo ini) | — | Pola khusus DAD: uang `BIGINT`, append-only, pembalik, nomor dokumen, idempotensi, cadangan. **Menang bila bertentangan dengan skill basis data lain** | Basis data |
| 9 | Database Migrations | `affaan-m/everything-claude-code` (satu skill saja) | ±248 ribu | Migrasi aman untuk Kysely: expand-contract, `CREATE INDEX CONCURRENTLY`, migrasi skema terpisah dari migrasi data | Basis data (migrasi) |
| 10 | PostgreSQL Table Design | `wshobson/agents` (satu skill saja) | 43 ribu | Desain tabel, tipe data, constraint, indeks. Sarannya memakai `NUMERIC` untuk uang **tidak diikuti** | Basis data (tabel baru) |
| 11 | PostgreSQL Code Review | `github/awesome-copilot` (satu skill saja) | ±42 ribu | Tinjauan migrasi besar: tipe data, indeks, fungsi, trigger, hak akses | Tinjauan sebelum merge migrasi besar |
| 12 | Agent Skills (empat skill terpilih) | `addyosmani/agent-skills` | ±121 ribu | `security-and-hardening`, `accessibility-engineering`, `ci-cd-and-automation`, `observability-and-instrumentation`. Skill rencana, TDD, dan debugging di repo ini **tidak dipasang** karena sama dengan Superpowers | Tinjauan, CI, rilis |
| 13 | Security Audit | `cloudflare/security-audit-skill` | ±83 ribu | Audit keamanan kode milik sendiri dalam enam fase, setiap temuan diverifikasi ulang. Bersifat bertahan, bukan menyerang | Sebelum go-live dan sebelum rilis aplikasi member |
| 14 | Motion.dev Animations | `199-biotechnologies/motion-dev-animations-skill` | ±250 | Animasi web (web manajemen dan tautan status) dengan pustaka Motion; menghormati pengaturan kurangi gerakan | Animasi web (TASK-079) |

Catatan lisensi:

- `vercel-labs/agent-skills` menyatakan MIT di README tetapi tidak menyertakan berkas LICENSE.
- `Drjacky/claude-android-ninja` **tidak dipakai** karena berlisensi Apache-2.0, bukan MIT.
- `ui-ux-pro-max` membutuhkan Python 3 di PC untuk skrip pencariannya.
- Skill 9–13 dipasang **per skill**, bukan seluruh koleksinya, agar hemat token. Koleksi `affaan-m/everything-claude-code` dan `wshobson/agents` berisi ratusan skill dan agent.
- `addyosmani/agent-skills`, `cloudflare/security-audit-skill`, dan `motion-dev-animations-skill` menjalankan skrip pembantu; baca isinya sekali saat TASK-001.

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

npx skills add affaan-m/everything-claude-code --skill database-migrations
npx skills add wshobson/agents --skill postgresql-table-design
npx skills add github/awesome-copilot --skill postgresql-code-review
npx skills add addyosmani/agent-skills --skill security-and-hardening
npx skills add addyosmani/agent-skills --skill accessibility-engineering
npx skills add addyosmani/agent-skills --skill ci-cd-and-automation
npx skills add addyosmani/agent-skills --skill observability-and-instrumentation
npx skills add https://github.com/cloudflare/security-audit-skill --skill security-audit
git clone https://github.com/199-biotechnologies/motion-dev-animations-skill.git .claude/skills/motion-dev-animations
```

Saat `npx skills add` bertanya agen mana yang dipakai, pilih Claude Code dan lingkup proyek.

Skill **PRD Profesional**, **Kerja Bertahap**, dan **DAD Postgres** sudah ada di `.claude/skills/` dan terbaca otomatis.

Setelah memasang, tutup lalu buka ulang Claude Code.

## Skill yang ditunda

| Skill | Alasan |
|---|---|
| Pemeriksa App Store/Play Store (`rahimdev4/app-store-audit-skill`, `devsemih/appstore-review-skill`) | Baru dibutuhkan mendekati rilis ke Play Store |
| Mermaid | Tambahkan bila diagram perlu dibandingkan versinya di pull request |
| `Leonxlnx/taste-skill` (`design-taste-frontend`, MIT, ±126 ribu) | Dibuat untuk situs perusahaan dan menjalankan browser. Hanya untuk meninjau situs publik bila diperlukan; tidak boleh mengubah palet dan font di `docs/desain/arah-visual.md` |
| MCP server PostgreSQL `bytebase/dbhub` (MIT) | Hanya bila nanti perlu eksplorasi skema: wajib `readonly = true`, role hanya `SELECT`, khusus basis data lokal, tidak pernah ke produksi |

## Skill yang tidak dipakai

| Skill | Alasan |
|---|---|
| `elementalsouls/Claude-BugHunter` | Alat perburuan bug ofensif; tidak sesuai kebijakan proyek |
| `ZhangHanDong/rust-skills` | Proyek tidak lagi memakai Rust |
| `SnailSploit/Claude-Red` | Alat keamanan ofensif |
| `@modelcontextprotocol/server-postgres` | Sudah diarsipkan dan punya celah SQL injection yang menembus mode baca-saja |
| `crystaldba/postgres-mcp` (Postgres MCP Pro) | Ada CVE kritis (CVE-2026-85620) yang belum terkonfirmasi ditambal per awal Desember 2026 |
| `timescale/pg-aiguide` | Lisensi Apache-2.0, bukan MIT |
| Koleksi penuh `wshobson/agents`, `affaan-m/everything-claude-code`, `sickn33/agentic-awesome-skills`, `davila7/claude-code-templates` | Ratusan skill dan agent, banyak duplikat, boros token |
| `Jeffallan/claude-skills` (`postgres-pro`) | Fokus replikasi, PostGIS, pgvector; tidak dibutuhkan satu server DAD |
| `alirezarezvani/claude-skills` (`database-schema-designer`) | Untuk Prisma, Drizzle, TypeORM, dan RLS multi-tenant; tidak cocok dengan Kysely |
| `nolangz/pixel2motion` | Menggambar ulang logo dari gambar; intro logo wajib dari berkas vektor asli |
| `iart-ai/web-animation-skills` | Memakai GSAP yang tidak berlisensi MIT |

## Sumber

- https://github.com/nextlevelbuilder/ui-ux-pro-max-skill
- https://github.com/rcosteira79/android-skills
- https://github.com/hamen/material-3-skill
- https://github.com/Drjacky/claude-android-ninja
- https://skills.sh/vercel-labs/agent-skills
- https://supabase.com/blog/postgres-best-practices-for-ai-agents
- https://dev.to/skillselion/diagram-design-in-claude-code-six-steps-from-your-prompt-to-the-html-file-45c3
- https://github.com/affaan-m/everything-claude-code
- https://github.com/wshobson/agents
- https://github.com/github/awesome-copilot
- https://github.com/addyosmani/agent-skills
- https://github.com/cloudflare/security-audit-skill
- https://github.com/199-biotechnologies/motion-dev-animations-skill
- https://github.com/Leonxlnx/taste-skill
- https://github.com/bytebase/dbhub
- https://app.opencve.io/cve/CVE-2026-85620
