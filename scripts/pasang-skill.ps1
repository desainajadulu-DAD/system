# Memasang semua skill MVP proyek DAD untuk Claude Code (Windows PowerShell).
# Jalankan dari folder utama repositori: .\scripts\pasang-skill.ps1
# Bila diblokir kebijakan eksekusi, jalankan sekali:
#   Set-ExecutionPolicy -Scope CurrentUser -ExecutionPolicy RemoteSigned
# Daftar dan lisensi skill: docs/skill-pengembangan.md

$ErrorActionPreference = 'Continue'
$script:gagal = 0

function Info($pesan)  { Write-Host "`n==> $pesan" -ForegroundColor Cyan }
function Ok($pesan)    { Write-Host "    [OK] $pesan" -ForegroundColor Green }
function Salah($pesan) { Write-Host "    [GAGAL] $pesan" -ForegroundColor Red; $script:gagal++ }

# 1. Pastikan dijalankan dari folder utama repositori
if (-not (Test-Path 'CLAUDE.md') -or -not (Test-Path '.claude\skills')) {
    Write-Host 'Jalankan skrip ini dari folder utama repositori (yang berisi CLAUDE.md).'
    exit 1
}

# 2. Periksa alat yang dibutuhkan
Info 'Memeriksa alat yang dibutuhkan'
foreach ($alat in @('git', 'node', 'npx', 'claude')) {
    if (Get-Command $alat -ErrorAction SilentlyContinue) { Ok "$alat ditemukan" }
    else { Salah "$alat belum terpasang (lihat docs/PRD.md bagian 9.1)" }
}
if ((Get-Command python -ErrorAction SilentlyContinue) -or (Get-Command py -ErrorAction SilentlyContinue)) {
    Ok 'Python 3 ditemukan (dibutuhkan UI UX Pro Max)'
} else {
    Salah 'Python 3 belum terpasang (dibutuhkan UI UX Pro Max)'
}
if ($script:gagal -gt 0) {
    Write-Host "`nPasang alat yang kurang lebih dulu, lalu jalankan ulang skrip ini."
    exit 1
}

# 3. Plugin Claude Code (lingkup proyek, tercatat di .claude\settings.json)
function Pasang-Plugin([string]$sumber, [string]$plugin) {
    if ($sumber) {
        claude plugin marketplace add $sumber --scope project *> $null
    }
    # Keluaran diarahkan ke layar agar tidak ikut menjadi nilai kembali fungsi
    claude plugin install $plugin --scope project | Out-Host
    if ($LASTEXITCODE -eq 0) { Ok $plugin; return $true }
    return $false
}

Info 'Memasang Superpowers'
if (-not (Pasang-Plugin '' 'superpowers@claude-plugins-official')) {
    Write-Host '    Mencoba marketplace cadangan obra/superpowers-marketplace'
    if (-not (Pasang-Plugin 'obra/superpowers-marketplace' 'superpowers@superpowers-marketplace')) {
        Salah 'Superpowers. Coba di dalam Claude Code: /plugin install superpowers@claude-plugins-official'
    }
}

Info 'Memasang UI UX Pro Max'
if (-not (Pasang-Plugin 'nextlevelbuilder/ui-ux-pro-max-skill' 'ui-ux-pro-max@ui-ux-pro-max-skill')) {
    Salah 'UI UX Pro Max. Lihat docs/skill-pengembangan.md'
}

Info 'Memasang Material 3'
if (-not (Pasang-Plugin 'hamen/material-3-skill' 'material-3@material-3-skill')) {
    Salah 'Material 3. Lihat docs/skill-pengembangan.md'
}

Info 'Memasang Android Skills'
if (-not (Pasang-Plugin 'rcosteira79/android-skills' 'android-skills@android-skills')) {
    Salah 'Android Skills. Lihat docs/skill-pengembangan.md'
}

# 4. Skill lewat npx skills (bisa menampilkan pertanyaan; pilih Claude Code)
Info 'Memasang Vercel React Best Practices'
npx skills add vercel-labs/agent-skills --skill vercel-react-best-practices
if ($LASTEXITCODE -eq 0) { Ok 'vercel-react-best-practices' } else { Salah 'Vercel React Best Practices' }

Info 'Memasang Postgres Best Practices'
npx skills add supabase/agent-skills --skill supabase-postgres-best-practices
if ($LASTEXITCODE -eq 0) { Ok 'supabase-postgres-best-practices' } else { Salah 'Postgres Best Practices' }

# 4b. Skill tambahan, dipasang per skill (bukan seluruh koleksi) agar hemat token
function Pasang-Npx([string]$repo, [string]$skill) {
    npx skills add $repo --skill $skill | Out-Host
    if ($LASTEXITCODE -eq 0) { Ok $skill } else { Salah "$skill dari $repo" }
}
Info 'Memasang skill basis data tambahan'
Pasang-Npx 'affaan-m/everything-claude-code' 'database-migrations'
Pasang-Npx 'wshobson/agents' 'postgresql-table-design'
Pasang-Npx 'github/awesome-copilot' 'postgresql-code-review'

Info 'Memasang skill kualitas dan keamanan'
foreach ($s in @('security-and-hardening', 'accessibility-engineering', 'ci-cd-and-automation', 'observability-and-instrumentation')) {
    Pasang-Npx 'addyosmani/agent-skills' $s
}
Pasang-Npx 'https://github.com/cloudflare/security-audit-skill' 'security-audit'

# 5. Diagram Design (salin repositori ke .claude\skills)
Info 'Memasang Diagram Design'
if (Test-Path '.claude\skills\diagram-design\.git') {
    git -C .claude/skills/diagram-design pull --ff-only
    if ($LASTEXITCODE -eq 0) { Ok 'diagram-design diperbarui' } else { Salah 'diagram-design' }
} else {
    git clone https://github.com/cathrynlavery/diagram-design.git .claude/skills/diagram-design
    if ($LASTEXITCODE -eq 0) { Ok 'diagram-design' } else { Salah 'diagram-design' }
}

# 5b. Motion.dev Animations (animasi web)
Info 'Memasang Motion.dev Animations'
if (Test-Path '.claude\skills\motion-dev-animations\.git') {
    git -C .claude/skills/motion-dev-animations pull --ff-only
    if ($LASTEXITCODE -eq 0) { Ok 'motion-dev-animations diperbarui' } else { Salah 'motion-dev-animations' }
} else {
    git clone https://github.com/199-biotechnologies/motion-dev-animations-skill.git .claude/skills/motion-dev-animations
    if ($LASTEXITCODE -eq 0) { Ok 'motion-dev-animations' } else { Salah 'motion-dev-animations' }
}

# 6. Skill proyek
Info 'Memeriksa skill proyek'
foreach ($skill in @('prd-profesional', 'kerja-bertahap', 'dad-postgres')) {
    if (Test-Path ".claude\skills\$skill\SKILL.md") { Ok $skill } else { Salah "$skill tidak ditemukan" }
}

# 7. Ringkasan
if ($script:gagal -eq 0) {
    Write-Host "`nSemua skill terpasang. Tutup lalu buka ulang Claude Code, kemudian ketik /plugin untuk memeriksa." -ForegroundColor Green
} else {
    Write-Host "`n$($script:gagal) langkah gagal. Baca pesan di atas, perbaiki, lalu jalankan ulang skrip ini." -ForegroundColor Yellow
    exit 1
}
