# TASK-057 — Desain Stitch: layar QC dan serah terima (Android)

Dibuat 15 Desember 2026 dengan **Stitch** (keputusan N46) lewat server MCP `stitch`.

- Proyek Stitch: `projects/251373482276134287` (proyek Android DAD), privat di akun Stitch Owner.
- Sistem desain Stitch: `assets/4397487453583353646`: ungu `#784FAF`, teal `#28AAB1`, oranye `#F29F21`, arang `#2D3136`, Plus Jakarta Sans, mode terang. Jenis perangkat: MOBILE.

## Layar

| Layar | Berkas | ID layar Stitch |
|---|---|---|
| Rincian QC (checklist per kelompok SOP, catatan butir tidak sesuai, foto bukti, pilihan hasil Lulus/Perbaikan/Tolak) | `TASK-057/1-qc-checklist.webp` | `cabfcf87f0894b0ea38ecd3aeca24117` |
| Serah terima terkunci (kartu saldo belum lunas, cara serah terima, formulir, tombol nonaktif beralasan) | `TASK-057/2-serah-terima-terkunci.webp` | `a5c6993de6f647918e769733cfd8d66f` |
| Instalasi Jalur Proyek (jadwal, alamat dan Buka di Google Maps, foto sebelum dan sesudah, tanda tangan) | `TASK-057/3-instalasi-tanda-tangan.webp` | `2a55175ec88545cc87154b0fb6d3a9c8` |

Semua dibuat dengan `generate_screen_from_text`. Prompt melarang nominal uang di layar serah terima.

## Yang diambil dan yang diubah saat diterapkan ke Compose

| Hasil Stitch | Keputusan | Alasan |
|---|---|---|
| Checklist bercentang per butir dengan label "Sesuai" | **Diubah** menjadi pilihan dua tombol Sesuai / Tidak sesuai per butir | Butir yang belum dinilai harus terlihat beda dari yang tidak sesuai; tombol simpan menunggu semua butir dinilai |
| Kotak merah catatan pada butir tidak sesuai | Diambil sebagai kolom catatan wajib | QC-02: butir tidak sesuai wajib catatan, sama dengan kontrak |
| Ukuran, bahan, dan spesifikasi buatan Stitch (contoh 150×80×210 cm, multiplex 12 mm) | **Tidak dipakai** | Stitch mengarang angka; butir dan acuan berasal dari salinan pesanan di server |
| Galeri foto dengan tombol "Ambil foto" | **Diubah** menjadi daftar foto (pengambil, waktu, putaran) dan tombol dari `tindakan` | Foto dikirim langsung; pratinjau gambar menyusul bersama pemuat gambar |
| Kartu pilihan hasil dengan tombol radio | Diambil | QC-03; Perbaikan wajib alasan dan penanggung jawab, Tolak wajib alasan |
| Pilihan penanggung jawab berupa menu tarik | **Diganti** chip pilihan | Pilihan sedikit dan langsung terlihat; area sentuh 48 dp |
| Kartu oranye "Saldo pesanan belum lunas" | Diambil, **tanpa nominal** | Least privilege: layar hanya tahu lunas atau tempo disetujui |
| Kolom "Jumlah diserahkan" satu isian | **Diubah** menjadi satu isian per item dengan sisa | SRT-04 penyerahan bertahap per item |
| Pilihan cara Ambil di toko / Ekspedisi / Instalasi | Diambil, **dari `caraTersedia` server** | Instalasi hanya Jalur Proyek |
| Peta lokasi instalasi | **Diganti** kartu alamat + tombol **Buka di Google Maps** | Sama dengan TASK-056, tanpa kunci API peta |
| Papan tanda tangan dengan tombol Ulangi | Diambil | Digambar dengan jari, dikirim sebagai PNG base64 |
| Catatan "Garansi mulai tercatat saat serah terima disimpan" | Diambil | Lamanya garansi mengikuti produk di server, tidak ditulis di layar |

## Hasil di Compose

Tangkapan layar Robolectric dari `TampilanPascaproduksiTest`, disimpan di `TASK-057/compose/`:

| Berkas | Isi |
|---|---|
| `1-antrean-qc.png` | Antrean QC Kepala produksi: hanya Jalur Proyek |
| `2-rincian-qc-tanpa-foto.png` | QC proyek tanpa foto: Simpan hasil QC nonaktif dengan alasan |
| `3-rincian-qc-perbaikan.png` | Hasil Perbaikan dengan alasan dan penanggung jawab |
| `4-antrean-serah-terima.png` | Antrean serah terima dengan tanda "Terkunci saldo" |
| `5-serah-terima-terkunci.png` | Saldo belum lunas: tombol Serahkan nonaktif dengan alasan |
| `6-serah-terima-tanda-tangan.png` | Formulir lengkap dengan tanda tangan, tombol aktif |
| `7-instalasi-proyek.png` | Instalasi: jadwal, alamat, Buka di Google Maps, status lunas |
| `8-instalasi-tablet.png` | Tablet 1280×800 dp, isi dibatasi lebar baca |
| `9-qc-perbaikan-gelap.png` | QC sedang diperbaiki dalam mode gelap |
