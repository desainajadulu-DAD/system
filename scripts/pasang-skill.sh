#!/usr/bin/env bash
# Memeriksa alat dan memasang plugin Claude Code untuk proyek DAD (Linux dan macOS).
# Jalankan dari folder utama repositori: bash scripts/pasang-skill.sh
#
# Skill biasa sudah DISERTAKAN di repositori (.claude/skills/), sudah diuji
# dan diperiksa lisensinya pada 7 Desember 2026. Skrip ini hanya:
#   1. memeriksa alat yang dibutuhkan,
#   2. memasang 4 plugin Claude Code (Superpowers, UI UX Pro Max, Material 3, Android Skills),
#   3. memastikan semua skill di .claude/skills/ lengkap.
# Daftar dan lisensi: docs/skill-pengembangan.md

set -u
gagal=0

info()  { printf '\n==> %s\n' "$1"; }
ok()    { printf '    [OK] %s\n' "$1"; }
salah() { printf '    [GAGAL] %s\n' "$1"; gagal=$((gagal + 1)); }

if [ ! -f "CLAUDE.md" ] || [ ! -d ".claude/skills" ]; then
  echo "Jalankan skrip ini dari folder utama repositori (yang berisi CLAUDE.md)."
  exit 1
fi

# 1. Alat yang dibutuhkan
info "Memeriksa alat yang dibutuhkan"
for alat in git node npx claude; do
  if command -v "$alat" >/dev/null 2>&1; then ok "$alat ditemukan"; else salah "$alat belum terpasang (lihat docs/PRD.md bagian 9.1)"; fi
done
if command -v python3 >/dev/null 2>&1 || command -v python >/dev/null 2>&1; then
  ok "Python 3 ditemukan (dibutuhkan UI UX Pro Max dan Diagram Design)"
else
  salah "Python 3 belum terpasang"
fi
if [ "$gagal" -gt 0 ]; then
  echo; echo "Pasang alat yang kurang lebih dulu, lalu jalankan ulang skrip ini."; exit 1
fi

# 2. Plugin Claude Code (tercatat di .claude/settings.json)
pasang_plugin() {
  # $1 = repositori marketplace, $2 = plugin@marketplace
  claude plugin marketplace add "$1" --scope project >/dev/null 2>&1 || true
  if claude plugin install "$2" --scope project; then ok "$2"; else salah "$2"; fi
}
info "Memasang plugin Claude Code"
pasang_plugin obra/superpowers-marketplace superpowers@superpowers-marketplace
pasang_plugin nextlevelbuilder/ui-ux-pro-max-skill ui-ux-pro-max@ui-ux-pro-max-skill
pasang_plugin hamen/material-3-skill material-3@material-3-skill
pasang_plugin rcosteira79/android-skills android-skills@android-skills

# 3. Skill yang disertakan di repositori
info "Memeriksa skill di .claude/skills/"
for skill in kerja-bertahap prd-profesional dad-postgres \
  vercel-react-best-practices supabase-postgres-best-practices database-migrations \
  postgresql-table-design postgresql-code-review security-and-hardening \
  accessibility-engineering ci-cd-and-automation observability-and-instrumentation \
  security-audit diagram-design motion-dev-animations token-saver-claude-code unslop-anything keputusan-mandiri openui \
  tulisan-antarmuka uji-e2e-dad; do
  if [ -f ".claude/skills/$skill/SKILL.md" ]; then ok "$skill"; else salah "$skill tidak ditemukan (jalankan git pull)"; fi
done

echo
if [ "$gagal" -eq 0 ]; then
  echo "Semua siap: 4 plugin dan 21 skill. Tutup lalu buka ulang Claude Code, kemudian ketik /plugin untuk memeriksa."
else
  echo "$gagal langkah gagal. Baca pesan di atas, perbaiki, lalu jalankan ulang skrip ini."
  exit 1
fi
