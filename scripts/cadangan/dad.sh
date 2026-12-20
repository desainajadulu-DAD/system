#!/usr/bin/env bash
# Koneksi melalui PGHOST, PGPORT, PGUSER, PGPASSFILE dan PGDATABASE.
set -euo pipefail
umask 077
export LC_ALL=C
: "${PGDATABASE:?Tentukan basis data}" "${DAD_KUNCI:?Berkas kunci diperlukan}" "${FOLDER_BERKAS:?Tentukan direktori berkas}"
[[ -s "$DAD_KUNCI" && -f "$DAD_KUNCI" && $(stat -c %a "$DAD_KUNCI") =~ ^[46]00$ ]] || { echo "Gunakan berkas kunci privat 0400 atau 0600." >&2; exit 1; }
kerja=$(mktemp -d)
trap 'status=$?; rm -r -- "$kerja"; if ((status)); then echo "GAGAL: operasi cadangan DAD" >&2; if [[ -n ${DAD_ALARM:-} ]]; then "$DAD_ALARM" "Cadangan atau uji pemulihan DAD gagal" || true; fi; fi' EXIT
gpg_dad() {
  gpg --batch --no-symkey-cache --pinentry-mode loopback --passphrase-file "$DAD_KUNCI" "$@"
}
case ${1:-} in
 cadangkan)
  : "${DAD_ARSIP:?Direktori cadangan diperlukan}"
  [[ -d "$FOLDER_BERKAS" && -d "$DAD_ARSIP" ]] || exit 1
  sumber=$(realpath "$FOLDER_BERKAS")
  for lokasi in "$DAD_ARSIP" "$kerja" "$DAD_KUNCI"; do
    [[ "$(realpath "$lokasi")/" != "$sumber/"* ]] || { echo "Pisahkan sumber, kunci, dan keluaran." >&2; exit 1; }
  done
  [[ -z $(find "$sumber" ! -type f ! -type d -print -quit) ]] || { echo "Berkas khusus atau symlink ditolak." >&2; exit 1; }
  pg_dump --format=custom --file="$kerja/dad.dump"
  nama="dad-$(date -u +%Y%m%dT%H%M%SZ)-$$.tar.gpg"
  tar -cf "$kerja/berkas.tar" -C "$sumber" .
  tar -cf - -C "$kerja" dad.dump berkas.tar | gpg_dad --cipher-algo AES256 --symmetric --output "$kerja/$nama"
  tujuan="$DAD_ARSIP/$nama"
  # Nama akhir hanya tersedia setelah salinan lengkap dan identik.
  cp -- "$kerja/$nama" "$tujuan.part"
  cmp "$kerja/$nama" "$tujuan.part"
  mv -- "$tujuan.part" "$tujuan"
  printf '%s\n' "$tujuan"
  ;;
 uji-pulih)
  [[ "$PGDATABASE" =~ ^dad_pulih_[a-z0-9_]+$ && ! -e "$FOLDER_BERKAS" && -f "${2:-}" ]] || { echo "Tujuan wajib dad_pulih_* baru dan folder baru." >&2; exit 1; }
  mkdir "$kerja/isi"
  gpg_dad --decrypt "$2" | tar --no-same-owner --no-same-permissions -xf - -C "$kerja/isi"
  pg_restore --list "$kerja/isi/dad.dump" >/dev/null
  createdb --template=template0 "$PGDATABASE"
  pg_restore --exit-on-error --single-transaction --no-owner --no-privileges --dbname="$PGDATABASE" "$kerja/isi/dad.dump"
  mkdir -- "$FOLDER_BERKAS"
  tar --no-same-owner --no-same-permissions -xf "$kerja/isi/berkas.tar" -C "$FOLDER_BERKAS"
  echo "Pulih ke $PGDATABASE. Periksa kesesuaian data sebelum digunakan."
  ;;
 *) echo "Gunakan cadangkan atau uji-pulih ARSIP." >&2; exit 2 ;;
esac
