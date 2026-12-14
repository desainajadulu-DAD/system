# TASK-042c — Desain Stitch: formulir inquiry dan penawaran (web manajemen)

Dibuat 14 Desember 2026 dengan **Stitch** (keputusan N46) lewat server MCP `stitch`.

- Proyek Stitch: `projects/14791646789933366438` (proyek yang sama dengan TASK-042a), perangkat DESKTOP, privat di akun Stitch Owner.
- Sistem desain Stitch: `assets/4397487453583353646`: ungu `#784FAF` utama, teal `#28AAB1` sekunder, oranye `#F29F21` aksen, Plus Jakarta Sans, angka uang tabular rata kanan (`docs/desain/arah-visual.md`).

## Layar

| Layar | Berkas | ID layar Stitch | Cara dibuat |
|---|---|---|---|
| Formulir inquiry baru | `TASK-042c/1-formulir-inquiry.webp` | `17c83a08457647ccb0f10fd8180034bc` | `generate_screen_from_text` |
| Susun penawaran dengan ringkasan lengket | `TASK-042c/2-susun-penawaran.webp` | `ffeaba25a6ae448b9286b7edd559cf69` | `generate_screen_from_text` |

## Prompt (ringkas)

1. **Inquiry baru:** formulir satu kolom dengan kartu bernomor: 1 Pelanggan (cari, kartu pelanggan terpilih, "Ganti"); 2 Kebutuhan (kanal masuk, centang jalur Cetak dan Proyek, kebutuhan, tenggat); 3 Item kebutuhan tanpa harga (baris jalur, deskripsi, lebar, tinggi, jumlah, satuan, catatan; tambah dan hapus); 4 Survei lokasi hanya bila Proyek; bilah tindakan menempel di bawah.
2. **Susun penawaran:** dua kolom; kiri kartu item dan harga, biaya tambahan, diskon (tidak ada, persen, nominal; alasan; catatan persetujuan Owner), termin dengan indikator total 100%, ketentuan; kanan lengket ringkasan subtotal, biaya, diskon, total ungu, nominal termin, tombol Simpan draf dan Batal.

## Yang diambil dan yang diubah saat diterapkan ke Next.js

| Hasil Stitch | Keputusan | Alasan |
|---|---|---|
| Kartu bernomor dan bilah tindakan menempel di bawah (inquiry) | Diambil | Urutan isi jelas; tombol simpan selalu terlihat |
| Kanal masuk sebagai tiga tombol pilihan | **Diubah** ke daftar turun | Kontrak punya 11 sumber pelanggan, tidak muat sebagai tombol |
| Tabel item dan harga satu baris (penawaran) | **Diubah** ke kartu per baris dua tingkat | Deskripsi dan spesifikasi terpotong di tabel selebar kolom; kartu tetap terbaca di layar 1280 px |
| Subtotal per baris | Diambil di kepala kartu baris | Dihitung dengan rumus server |
| Ringkasan lengket di kanan | Diambil, ditambah baris "Item" | Subtotal kontrak sudah termasuk biaya tambahan, jadi item dan biaya ditampilkan terpisah agar tidak terhitung dua kali |
| Indikator "Total 100%" termin | Diambil; merah bila bukan 100% | Aturan kontrak termin 100% |
| Catatan diskon "di atas batas diajukan ke Owner" | Diambil tanpa angka batas | Batas adalah angka bisnis Owner; server yang memutuskan |
| Jatah revisi berupa teks bebas | **Diubah** ke angka | Kontrak `jatahRevisi` bilangan bulat; kosong berarti bawaan pengaturan |
| Lencana nomor inquiry di judul | **Diubah** ke keterangan judul | Pola `KepalaHalaman` layar lain |
| Angka dan nama di rancangan | **Tidak dipakai** | Layar memakai data contoh kontrak berlabel DEMO |

## Hasil di web

| Layar | Berkas |
|---|---|
| Ubah inquiry (isian dari data contoh) | `TASK-042c/web/1-ubah-inquiry.webp` |
| Susun penawaran dengan harga dan biaya terisi | `TASK-042c/web/2-susun-penawaran.webp` |
| Rincian inquiry dengan tombol Ubah dan Susun penawaran | `TASK-042c/web/3-rincian-inquiry.webp` |

Keputusan teknis: N56 di `docs/keputusan-terbuka.md`.
