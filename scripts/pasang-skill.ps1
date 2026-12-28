# Memeriksa alat dan memasang plugin Claude Code untuk proyek DAD (Windows PowerShell).
# Jalankan dari folder utama repositori: .\scripts\pasang-skill.ps1
# Bila diblokir kebijakan eksekusi, jalankan sekali:
#   Set-ExecutionPolicy -Scope CurrentUser -ExecutionPolicy RemoteSigned
#
# Skill biasa sudah DISERTAKAN di repositori (.claude\skills\), sudah diuji
# dan diperiksa lisensinya pada 7 Desember 2026. Skrip ini hanya:
#   1. memeriksa alat yang dibutuhkan,
#   2. memasang 4 plugin Claude Code (Superpowers, UI UX Pro Max, Material 3, Android Skills),
#   3. memastikan semua skill di .claude\skills\ lengkap.
# Daftar dan lisensi: docs/skill-pengembangan.md

$ErrorActionPreference = 'Continue'
$script:gagal = 0

function Info($pesan)  { Write-Host "`n==> $pesan" -ForegroundColor Cyan }
function Ok($pesan)    { Write-Host "    [OK] $pesan" -ForegroundColor Green }
function Salah($pesan) { Write-Host "    [GAGAL] $pesan" -ForegroundColor Red; $script:gagal++ }

if (-not (Test-Path 'CLAUDE.md') -or -not (Test-Path '.claude\skills')) {
    Write-Host 'Jalankan skrip ini dari folder utama repositori (yang berisi CLAUDE.md).'
    exit 1
}

# 1. Alat yang dibutuhkan
Info 'Memeriksa alat yang dibutuhkan'
foreach ($alat in @('git', 'node', 'npx', 'claude')) {
    if (Get-Command $alat -ErrorAction SilentlyContinue) { Ok "$alat ditemukan" }
    else { Salah "$alat belum terpasang (lihat docs/PRD.md bagian 9.1)" }
}
if ((Get-Command python -ErrorAction SilentlyContinue) -or (Get-Command py -ErrorAction SilentlyContinue)) {
    Ok 'Python 3 ditemukan (dibutuhkan UI UX Pro Max dan Diagram Design)'
} else {
    Salah 'Python 3 belum terpasang'
}
if ($script:gagal -gt 0) {
    Write-Host "`nPasang alat yang kurang lebih dulu, lalu jalankan ulang skrip ini."
    exit 1
}

# 2. Plugin Claude Code (tercatat di .claude\settings.json)
function Pasang-Plugin([string]$marketplace, [string]$plugin) {
    claude plugin marketplace add $marketplace --scope project *> $null
    # Keluaran diarahkan ke layar agar tidak ikut menjadi nilai kembali fungsi
    claude plugin install $plugin --scope project | Out-Host
    if ($LASTEXITCODE -eq 0) { Ok $plugin } else { Salah $plugin }
}
Info 'Memasang plugin Claude Code'
Pasang-Plugin 'obra/superpowers-marketplace' 'superpowers@superpowers-marketplace'
Pasang-Plugin 'nextlevelbuilder/ui-ux-pro-max-skill' 'ui-ux-pro-max@ui-ux-pro-max-skill'
Pasang-Plugin 'hamen/material-3-skill' 'material-3@material-3-skill'
Pasang-Plugin 'rcosteira79/android-skills' 'android-skills@android-skills'

# 3. Skill yang disertakan di repositori
Info 'Memeriksa skill di .claude\skills\'
$daftar = @('kerja-bertahap', 'prd-profesional', 'dad-postgres',
    'vercel-react-best-practices', 'supabase-postgres-best-practices', 'database-migrations',
    'postgresql-table-design', 'postgresql-code-review', 'security-and-hardening',
    'accessibility-engineering', 'ci-cd-and-automation', 'observability-and-instrumentation',
    'security-audit', 'diagram-design', 'motion-dev-animations', 'token-saver-claude-code', 'unslop-anything', 'keputusan-mandiri', 'openui',
    'tulisan-antarmuka', 'uji-e2e-dad')
foreach ($skill in $daftar) {
    if (Test-Path ".claude\skills\$skill\SKILL.md") { Ok $skill } else { Salah "$skill tidak ditemukan (jalankan git pull)" }
}

if ($script:gagal -eq 0) {
    Write-Host "`nSemua siap: 4 plugin dan 21 skill. Tutup lalu buka ulang Claude Code, kemudian ketik /plugin untuk memeriksa." -ForegroundColor Green
} else {
    Write-Host "`n$($script:gagal) langkah gagal. Baca pesan di atas, perbaiki, lalu jalankan ulang skrip ini." -ForegroundColor Yellow
    exit 1
}
