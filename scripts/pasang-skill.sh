#!/usr/bin/env bash
# Memasang semua skill MVP proyek DAD untuk Claude Code (Linux dan macOS).
# Jalankan dari folder utama repositori: bash scripts/pasang-skill.sh
# Daftar dan lisensi skill: docs/skill-pengembangan.md

set -u

gagal=0

info()  { printf '\n==> %s\n' "$1"; }
ok()    { printf '    [OK] %s\n' "$1"; }
salah() { printf '    [GAGAL] %s\n' "$1"; gagal=$((gagal + 1)); }

# 1. Pastikan dijalankan dari folder utama repositori
if [ ! -f "CLAUDE.md" ] || [ ! -d ".claude/skills" ]; then
  echo "Jalankan skrip ini dari folder utama repositori (yang berisi CLAUDE.md)."
  exit 1
fi

# 2. Periksa alat yang dibutuhkan
info "Memeriksa alat yang dibutuhkan"
for alat in git node npx claude; do
  if command -v "$alat" >/dev/null 2>&1; then
    ok "$alat ditemukan"
  else
    salah "$alat belum terpasang (lihat docs/PRD.md bagian 9.1)"
  fi
done
if command -v python3 >/dev/null 2>&1 || command -v python >/dev/null 2>&1; then
  ok "Python 3 ditemukan (dibutuhkan UI UX Pro Max)"
else
  salah "Python 3 belum terpasang (dibutuhkan UI UX Pro Max)"
fi
if [ "$gagal" -gt 0 ]; then
  echo
  echo "Pasang alat yang kurang lebih dulu, lalu jalankan ulang skrip ini."
  exit 1
fi

# 3. Plugin Claude Code (lingkup proyek, tercatat di .claude/settings.json)
pasang_plugin() {
  # $1 = sumber marketplace (kosong bila marketplace sudah tersedia), $2 = plugin@marketplace
  if [ -n "$1" ]; then
    claude plugin marketplace add "$1" --scope project >/dev/null 2>&1 || true
  fi
  if claude plugin install "$2" --scope project; then
    ok "$2"
    return 0
  fi
  return 1
}

info "Memasang Superpowers"
if ! pasang_plugin "" "superpowers@claude-plugins-official"; then
  echo "    Mencoba marketplace cadangan obra/superpowers-marketplace"
  pasang_plugin "obra/superpowers-marketplace" "superpowers@superpowers-marketplace" \
    || salah "Superpowers. Coba di dalam Claude Code: /plugin install superpowers@claude-plugins-official"
fi

info "Memasang UI UX Pro Max"
pasang_plugin "nextlevelbuilder/ui-ux-pro-max-skill" "ui-ux-pro-max@ui-ux-pro-max-skill" \
  || salah "UI UX Pro Max. Lihat docs/skill-pengembangan.md"

info "Memasang Material 3"
pasang_plugin "hamen/material-3-skill" "material-3@material-3-skill" \
  || salah "Material 3. Lihat docs/skill-pengembangan.md"

info "Memasang Android Skills"
pasang_plugin "rcosteira79/android-skills" "android-skills@android-skills" \
  || salah "Android Skills. Lihat docs/skill-pengembangan.md"

# 4. Skill lewat npx skills (bisa menampilkan pertanyaan; pilih Claude Code)
info "Memasang Vercel React Best Practices"
npx skills add vercel-labs/agent-skills --skill vercel-react-best-practices \
  && ok "vercel-react-best-practices" || salah "Vercel React Best Practices"

info "Memasang Postgres Best Practices"
npx skills add supabase/agent-skills --skill supabase-postgres-best-practices \
  && ok "supabase-postgres-best-practices" || salah "Postgres Best Practices"

# 4b. Skill tambahan, dipasang per skill (bukan seluruh koleksi) agar hemat token
pasang_npx() {
  # $1 = repositori, $2 = nama skill
  npx skills add "$1" --skill "$2" && ok "$2" || salah "$2 dari $1"
}
info "Memasang skill basis data tambahan"
pasang_npx affaan-m/everything-claude-code database-migrations
pasang_npx wshobson/agents postgresql-table-design
pasang_npx github/awesome-copilot postgresql-code-review

info "Memasang skill kualitas dan keamanan"
for s in security-and-hardening accessibility-engineering ci-cd-and-automation observability-and-instrumentation; do
  pasang_npx addyosmani/agent-skills "$s"
done
pasang_npx https://github.com/cloudflare/security-audit-skill security-audit

# 5. Diagram Design (salin repositori ke .claude/skills)
info "Memasang Diagram Design"
if [ -d ".claude/skills/diagram-design/.git" ]; then
  git -C .claude/skills/diagram-design pull --ff-only && ok "diagram-design diperbarui" || salah "diagram-design"
else
  git clone https://github.com/cathrynlavery/diagram-design.git .claude/skills/diagram-design \
    && ok "diagram-design" || salah "diagram-design"
fi

# 5b. Motion.dev Animations (animasi web)
info "Memasang Motion.dev Animations"
if [ -d ".claude/skills/motion-dev-animations/.git" ]; then
  git -C .claude/skills/motion-dev-animations pull --ff-only && ok "motion-dev-animations diperbarui" || salah "motion-dev-animations"
else
  git clone https://github.com/199-biotechnologies/motion-dev-animations-skill.git .claude/skills/motion-dev-animations \
    && ok "motion-dev-animations" || salah "motion-dev-animations"
fi

# 6. Skill proyek
info "Memeriksa skill proyek"
for skill in prd-profesional kerja-bertahap dad-postgres; do
  if [ -f ".claude/skills/$skill/SKILL.md" ]; then ok "$skill"; else salah "$skill tidak ditemukan"; fi
done

# 7. Ringkasan
echo
if [ "$gagal" -eq 0 ]; then
  echo "Semua skill terpasang. Tutup lalu buka ulang Claude Code, kemudian ketik /plugin untuk memeriksa."
else
  echo "$gagal langkah gagal. Baca pesan di atas, perbaiki, lalu jalankan ulang skrip ini."
  exit 1
fi
