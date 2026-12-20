# Skill Pengembangan untuk Claude Code

Daftar skill yang dipasang di Claude Code (PC) untuk membangun MVP Desain Aja Dulu.
Semua sudah diperiksa: lisensi MIT dan repositori asli. Diperbarui 7 Desember 2026 (tambahan skill basis data, kualitas, keamanan, dan animasi web).

> **Urutan pakai per tahap** tidak ditulis di sini, tetapi di bagian "Peta skill per tahap" skill Kerja Bertahap (N76). Dokumen ini hanya mencatat sumber, lisensi, dan hasil pemeriksaan.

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
| 15 | Token Saver for Claude Code | `otnc/skills_ai-agent-saving-tech` (satu skill saja: `token-saver-claude-code`, commit `189dda7`) | ±6 | Kerja hemat token tanpa menurunkan mutu: baca seperlunya, keluaran perintah ringkas, aturan kapan memakai subagent, saran `/clear`, `/compact`, `/model`; skrip audit baca-saja untuk CLAUDE.md, MCP, skill, dan pengaturan | Semua tahap, bila batas pemakaian hampir habis atau saat audit hemat token |
| 16 | Unslop Anything | `erkamyaman/unslop-anything` (satu skill saja, commit `4282ec5`) | ±3,5 ribu | Meninjau dan memperbaiki tampilan yang terlihat generik/buatan AI di Jetpack Compose dan Next.js: tata letak terasa asli Android, hierarki jelas, keadaan kosong/gagal jujur, aksesibilitas. Perintah `review`, `treat`, `scan` | Desain UI/UX dan setiap tinjauan layar (Frontend) |
| 16b | OpenUI | `thesysdev/skills` (satu skill: `openui`, commit `e900a62`) | — | Antarmuka generatif: jawaban model tampil sebagai kartu, tabel, dan grafik lewat OpenUI Lang dan OpenUI Gateway | Fitur asisten AI di web manajemen (`server/`) |
| 16a | **Keputusan Mandiri** | `.claude/skills/keputusan-mandiri/` (di repo ini) | — | Claude memutuskan sendiri pilihan teknis dan desain, mencatatnya, dan hanya bertanya untuk angka bisnis, uang, hak akses, biaya, data pribadi, dan tindakan yang sulit dibatalkan. Dibuat sendiri karena skill "autopilot" di GitHub (mis. `donnfelker/loop-skills`, `buildproven/agent-kit`) memakai hook yang melewati izin atau lisensinya tidak jelas | Semua tahap |
| 16d | **Tulisan Antarmuka** | `.claude/skills/tulisan-antarmuka/` (di repo ini) | — | Pedoman teks antarmuka Bahasa Indonesia: daftar istilah baku, pola judul/label/tombol/dialog/snackbar/pesan kesalahan, format rupiah-tanggal-jam, pesan WhatsApp pelanggan dan privasinya, label aksesibilitas | Setiap layar, PDF, dan pesan WhatsApp |
| 16e | **Uji E2E DAD** | `.claude/skills/uji-e2e-dad/` (di repo ini) | — | Pola tes Playwright untuk `server/tes/e2e/`: pencari elemen berbasis peran/label, data contoh DEMO, ganti peran lewat cookie contoh, sesi asli di tahap Backend, tampilan HP, cakupan wajib per layar | Tahap Testing web |
| 16c | **Stitch + Stitch Agent** (wajib untuk desain UI, N46) | Google Stitch, server MCP `https://stitch.googleapis.com/mcp` | — | Merancang layar Android dan web dari prompt, lalu menyempurnakannya dengan Stitch Agent; hasil disimpan di `docs/desain/stitch/` | Setiap desain layar baru atau rancang ulang |

Catatan lisensi:

- `vercel-labs/agent-skills` menyatakan MIT di README tetapi tidak menyertakan berkas LICENSE.
- `Drjacky/claude-android-ninja` **tidak dipakai** karena berlisensi Apache-2.0, bukan MIT.
- `ui-ux-pro-max` membutuhkan Python 3 di PC untuk skrip pencariannya.
- Skill 9–13 dipasang **per skill**, bukan seluruh koleksinya, agar hemat token. Koleksi `affaan-m/everything-claude-code` dan `wshobson/agents` berisi ratusan skill dan agent.
- `addyosmani/agent-skills`, `cloudflare/security-audit-skill`, dan `motion-dev-animations-skill` menjalankan skrip pembantu; baca isinya sekali saat TASK-001.
- **Token Saver** diperiksa 10 Desember 2026: lisensi MIT, isi hanya teks petunjuk dan satu skrip `scripts/audit.mjs` yang **hanya membaca** berkas (modul `fs`, `os`, `path`; tanpa jaringan, tanpa menjalankan perintah lain, tanpa menulis berkas). Contoh hook di `references/levers.md` yang otomatis menyetujui perintah Bash (`permissionDecision: "allow"`) **tidak dipasang**. Intinya sudah diterjemahkan ke aturan 7–9 di bagian 4a `CLAUDE.md`, jadi potongan `assets/always-on.md` tidak perlu ditempel.
- **OpenUI** diperiksa 10 Desember 2026: repositori **tidak menyertakan lisensi** (bukan MIT). Dipasang sebagai **pengecualian atas permintaan Owner** (keputusan N22). Isinya hanya teks Markdown tanpa skrip. Aturan pakai: (1) kunci `THESYS_API_KEY` dibuat sendiri oleh Owner dan tidak pernah ditulis di kode atau percakapan; (2) perintah `feedback` ke tim OpenUI hanya dikirim setelah Owner menyetujui teksnya; (3) palet dan font tetap dari `docs/desain/arah-visual.md`.
- **Unslop Anything** diperiksa 10 Desember 2026: lisensi MIT; skrip `detect.js`, `record.js`, `hook.js` hanya memakai modul `fs` dan `path` (tanpa jaringan, tanpa menjalankan perintah lain); menulis berkas hanya ke `.unslop-anything/` dan berkas laporan yang diminta. Aturan pakai: (1) palet, font, dan animasi tetap dari `docs/desain/arah-visual.md` dan `docs/brand/`, jadi perintah `style` (material-you, ios-native, monochrome, editorial) **tidak dipakai** untuk mengganti identitas visual; (2) saran `npx unslop-anything hook` **tidak dijalankan** karena mengunduh paket dari internet; (3) laporan dan perubahan disampaikan dalam Bahasa Indonesia.

## Cara memasang di Claude Code (PC)

**Diuji 7 Desember 2026** di lingkungan bersih dengan Claude Code 2.1.337: semua skill dan plugin di bawah berhasil terpasang.

### Skill yang sudah disertakan di repositori

Lima belas skill sudah ada di `.claude/skills/` dan langsung terbaca Claude Code tanpa pemasangan. Lisensi masing-masing ada di folder skillnya; versi dan sumbernya terkunci di `skills-lock.json`.

| Skill | Sumber |
|---|---|
| `kerja-bertahap`, `prd-profesional`, `dad-postgres` | Dibuat untuk proyek ini |
| `vercel-react-best-practices` | `vercel-labs/agent-skills` |
| `supabase-postgres-best-practices` | `supabase/agent-skills` |
| `database-migrations` | `affaan-m/everything-claude-code` |
| `postgresql-table-design` | `wshobson/agents` |
| `postgresql-code-review` | `github/awesome-copilot` |
| `security-and-hardening`, `accessibility-engineering`, `ci-cd-and-automation`, `observability-and-instrumentation` | `addyosmani/agent-skills` |
| `security-audit` | `cloudflare/security-audit-skill` |
| `diagram-design` | `cathrynlavery/diagram-design` |
| `motion-dev-animations` | `199-biotechnologies/motion-dev-animations-skill` |

Pemeriksaan keamanan 7 Desember 2026: tidak ada perintah unduh-lalu-jalankan, penghapusan sistem, atau pengiriman data tersembunyi. Satu-satunya skrip yang menghubungi internet adalah `diagram-design/scripts/report_issue.py`, yang hanya membuat laporan masalah ke GitHub atas permintaan dan setelah draf ditunjukkan.

### Plugin Claude Code (sekali per PC)

Empat plugin tercatat di `.claude/settings.json`. Pasang dengan skrip dari folder repositori:

```text
Windows (PowerShell) : .\scripts\pasang-skill.ps1
Linux atau macOS     : bash scripts/pasang-skill.sh
```

Atau manual di dalam Claude Code:

```text
/plugin marketplace add obra/superpowers-marketplace
/plugin install superpowers@superpowers-marketplace
/plugin marketplace add nextlevelbuilder/ui-ux-pro-max-skill
/plugin install ui-ux-pro-max@ui-ux-pro-max-skill
/plugin marketplace add hamen/material-3-skill
/plugin install material-3@material-3-skill
/plugin marketplace add rcosteira79/android-skills
/plugin install android-skills@android-skills
```

Catatan: `superpowers@claude-plugins-official` **gagal** saat diuji ("not found in marketplace"), sehingga yang dipakai adalah marketplace resmi pembuatnya, `obra/superpowers-marketplace`.

### Memperbarui skill (opsional, lewat pull request)

```bash
npx skills update -p -y
```

Setelah memperbarui, baca perubahan isi skill dan periksa lisensinya sebelum di-commit. Untuk menambah skill baru dari GitHub (hanya setelah disetujui Owner):

```bash
npx skills add <pemilik/repo> --skill <nama-skill> -a claude-code -y
```

### Server MCP Stitch (wajib untuk desain UI)

Pasang sekali per komputer atau lingkungan; kunci API diisi sendiri oleh Owner dan **tidak pernah ditulis di repositori**:

```bash
claude mcp add stitch --transport http https://stitch.googleapis.com/mcp --header "X-Goog-Api-Key: <KUNCI_API_STITCH>"
```

Periksa dengan `claude mcp list` (status harus *Connected*). Alat Stitch baru terbaca di sesi Claude Code berikutnya. Bila kunci pernah terlihat di percakapan atau log, ganti (rotasi) kunci di konsol Google.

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
| `JuliusBrussee/caveman` (±126 ribu bintang) | Lisensi Apache-2.0, bukan MIT; juga memasang proxy lokal yang mencegat lalu lintas agen |
| Skill gaya "caveman" berlisensi MIT (`kuba-guzik/caveman-micro`, `GabrielBarberini/laconic`, `mocasus/paleo`) | Memangkas tata bahasa jawaban (gaya bahasa Inggris patah-patah). Bertentangan dengan aturan Bahasa Indonesia yang jelas untuk Owner; penghematannya hanya di sisi jawaban, sedangkan pemborosan terbesar ada di konteks dan pembacaan berkas |
| `ruvnet/ruflo` (dulu Claude Flow; MIT, diperiksa 20 Desember 2026) | Meta-harness banyak agen (swarm), bukan skill tunggal. `npx ruflo@latest init` menulis `CLAUDE.md` sendiri, memasang hook `PreToolUse`, `PostToolUse`, `UserPromptSubmit`, `SessionStart`, server MCP, status line, dan izin otomatis `Bash(npx claude-flow*)`. Ditolak karena: swarm bertentangan dengan aturan hemat token dan satu task per sesi; kode diunduh ulang dari internet tanpa versi terkunci; tumpang tindih dengan Superpowers, Kerja Bertahap, Keputusan Mandiri, dan Token Saver; berisiko menimpa aturan proyek; hook berjalan di setiap perintah di proyek yang mengurus uang dan data pelanggan. Bila ingin dicoba, hanya di proyek uji terpisah (keputusan Owner 20 Desember 2026) |
| `vagkaratzas/token-saviour` | Mengarahkan tugas ke alat dan server MCP pihak ketiga yang harus dipasang terpisah; menambah permukaan risiko |
| `Meet-Miyani/compose-skill` (MIT) | Arsitektur, data, dan navigasi Compose; tumpang tindih dengan Android Skills yang sudah dipasang |
| `charliesbot/android-design`, `ceorkm/mobile-app-ui-design`, `awesome-skills/mobile-app-design` | Tanpa berkas lisensi |
| `aldefy/compose-skill`, `skydoves/compose-performance-skills`, `new-silvermoon/awesome-android-agent-skills`, `noumanzindani/mobile-app-uiux-pro-max-skill` | Bukan MIT (Apache-2.0 atau tidak jelas) |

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
- https://github.com/otnc/skills_ai-agent-saving-tech
- https://github.com/erkamyaman/unslop-anything
- https://github.com/bytebase/dbhub
- https://app.opencve.io/cve/CVE-2026-85620
