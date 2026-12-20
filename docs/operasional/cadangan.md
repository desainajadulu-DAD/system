# Cadangan dan uji pemulihan DAD

Gunakan Bash, alat PostgreSQL sesuai versi server, GNU tar dan GnuPG. Jalankan sebagai pengguna khusus. Jangan gunakan direktori kerja publik. Skrip memakai variabel koneksi libpq seperti PGHOST, PGPORT, PGDATABASE, PGUSER dan PGPASSFILE. Simpan kunci acak satu baris di berkas privat mode 0400 atau 0600 dan titipkan salinannya di penyimpanan rahasia terpisah. Jangan masukkan rahasia ke Git atau log.

## Pencadangan

1. Tentukan DAD_ARSIP pada volume luar server yang benar-benar terpasang. Konfirmasi mount sebelum setiap pencadangan agar gangguan jaringan tidak menghasilkan salinan lokal saja. Atur retensi minimal 30 hari dan proteksi penghapusan pada penyimpanan tersebut. Lokasi, biaya dan jadwal produksi masih memerlukan keputusan N5.
2. Tetapkan DAD_KUNCI ke jalur berkas kunci dan FOLDER_BERKAS ke folder unggahan server. Siapkan TMPDIR privat terenkripsi dengan ruang untuk dump, data berkas dan arsip terenkripsi. Symlink dan berkas khusus ditolak. DAD_ALARM opsional menunjuk program pemberitahuan yang menerima satu argumen teks. Pantau juga kode keluar agar kegagalan konfigurasi atau server mati terdeteksi.
3. Jeda penulisan dan unggahan. Jalankan perintah berikut dari akar repo dengan izin baca seluruh tabel, lalu lanjutkan operasi ketika arsip dan laporan pembanding selesai. Simpan hasil pembanding secara privat bersama arsip. Nama arsip menggunakan UTC.

```bash
umask 077
scripts/cadangan/dad.sh cadangkan
psql -X -v ON_ERROR_STOP=1 -Atf scripts/cadangan/periksa.sql > "$TMPDIR/sumber.txt"
```

## Uji pemulihan U20

Di host uji terisolasi, gunakan kunci dan arsip tepercaya, role khusus dengan hak membuat basis data dan tanpa akses produksi. Jangan mengaktifkan integrasi keluar. Sesuaikan variabel PGHOST, PGUSER, PGPASSFILE dan ARSIP. Gunakan nama baru setiap percobaan.

```bash
export PGDATABASE="dad_pulih_$(date +%s)"
export FOLDER_BERKAS="$TMPDIR/$PGDATABASE"
scripts/cadangan/dad.sh uji-pulih "$ARSIP"
psql -X -v ON_ERROR_STOP=1 -Atf scripts/cadangan/periksa.sql > "$TMPDIR/pulih.txt"
diff -u "$TMPDIR/sumber.txt" "$TMPDIR/pulih.txt"
```

Bandingkan pula berkas sumber dan hasil dengan `diff -qr` saat sumber belum berubah. Jangan menerima hasil bila satu langkah gagal. Pengujian tidak mengganti basis data aktif. Skrip tidak menghapus basis data uji, termasuk jika pemulihan gagal. Bersihkan salinan sensitif melalui prosedur penyimpanan setempat setelah verifikasi. Dump ini tidak memulihkan role, grant atau konfigurasi server. Sebelum pemulihan produksi, siapkan ulang role dan hak akses, verifikasi unggahan dan sesi, lalu minta persetujuan Owner.

## Hasil U20 · 20 Desember 2026

Uji lokal PostgreSQL 19, migrasi 0048, sumber dad_tes dan pemulihan ke database baru. Data DEMO setelah pengujian Playwright. Dua kali pemulihan berhasil. Verifikasi kedua menggunakan periksa.sql dan perbandingan berkas rekursif.

| Ukuran | Sumber | Pulih |
|---|---:|---:|
| Pesanan | 1 | 1 |
| Nilai pesanan | Rp6.000 | Rp6.000 |
| Pembayaran terverifikasi | Rp6.000 | Rp6.000 |
| Beban | Rp1.000 | Rp1.000 |
| Penempatan bahan | 1 | 1 |
| Baris audit | 23 | 23 |
| Stok ART / KFT / LMS (lembar) | 150 / 340 / 70 | 150 / 340 / 70 |

Tidak ada refund maupun pembayaran pemasok pada data uji ini. Satu berkas PNG identik. Percobaan menimpa tujuan yang sudah ada ditolak. Arsip yang dipotong menjadi 80 byte gagal sebelum pembuatan basis data dan memicu program alarm lokal. Tidak ada pengiriman eksternal atau perubahan produksi. Ini bukan bukti bahwa pencadangan terjadwal di luar server telah aktif.
