#!/usr/bin/env bash
# Pemeriksaan awal sesi proyek DAD (Langkah 0 skill kerja-bertahap, keputusan N76).
# Hanya membaca: tidak memasang, tidak mengubah berkas. Keluaran satu baris per butir.
# Jalankan dari akar repositori: bash scripts/cek-sesi.sh

cd "$(dirname "$0")/.." || exit 1
tertahan=()
ok() { printf '✅ %s\n' "$1"; }
gagal() { printf '❌ %s\n' "$1"; tertahan+=("$2"); }

# 1. Plugin Claude Code
if command -v claude >/dev/null 2>&1; then
  daftar_plugin=$(claude plugin list 2>/dev/null)
  for p in superpowers ui-ux-pro-max material-3 android-skills; do
    if grep -q "> $p@" <<<"$daftar_plugin"; then ok "plugin $p"; else gagal "plugin $p belum terpasang" "plugin $p"; fi
  done
  # 2. MCP Stitch (wajib untuk desain layar, N46)
  if claude mcp list 2>/dev/null | grep -q "^stitch:"; then ok "MCP Stitch terdaftar"; else gagal "MCP Stitch belum terdaftar" "Stitch"; fi
else
  gagal "perintah claude tidak ditemukan" "claude"
fi

# 3. Skill bawaan proyek
jumlah=$(find .claude/skills -mindepth 2 -maxdepth 2 -name SKILL.md 2>/dev/null | wc -l | tr -d ' ')
if [ "$jumlah" -ge 21 ]; then ok "$jumlah skill proyek"; else gagal "skill proyek hanya $jumlah dari 21" "skill"; fi

# 4. Alat bangun
if command -v node >/dev/null 2>&1; then
  # server/package.json meminta Node >= 24.7.
  if [ "$(node -p 'process.versions.node.split(".")[0]')" -ge 24 ]; then ok "Node $(node -v)"; else printf '⚠️  Node %s, server meminta >= 24.7\n' "$(node -v)"; fi
else
  gagal "Node belum terpasang" "Node"
fi
if [ -d server/node_modules ]; then ok "dependensi server terpasang"; else printf '⚠️  dependensi server belum dipasang (cd server && npm ci)\n'; fi
sdk="${ANDROID_HOME:-/opt/android-sdk}"
if [ -d "$sdk/platforms" ]; then ok "Android SDK"; else printf '⚠️  Android SDK tidak ada (hanya perlu untuk task Android)\n'; fi

# 5. Git
cabang=$(git branch --show-current 2>/dev/null)
if [ "$cabang" = "main" ]; then gagal "sedang di cabang main" "cabang"; else ok "cabang $cabang"; fi
ubah=$(git status --porcelain 2>/dev/null | wc -l | tr -d ' ')
if [ "$ubah" = "0" ]; then ok "tidak ada perubahan tertunda"; else printf '⚠️  %s berkas berubah belum di-commit\n' "$ubah"; fi

echo
if [ ${#tertahan[@]} -eq 0 ]; then
  echo "Siap: semua alat lengkap."
else
  echo "Tertahan: ${tertahan[*]}. Kerjakan bagian task yang tidak membutuhkannya, lalu laporkan."
fi
