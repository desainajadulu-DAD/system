# Sistem Desain DAD

**Versi:** 1.0 (TASK-005, 8 Desember 2026), menunggu tinjauan Owner
**Berlaku untuk:** aplikasi Android, web manajemen, portal pelanggan.
**Dibuat dari:** `docs/desain/arah-visual.md`, `docs/desain/komponen-dan-navigasi.md`, dan `docs/brand/`, dengan skill UI UX Pro Max (design-system) yang dijalankan **sekali**.

Sesi berikutnya cukup membaca berkas ini. UI UX Pro Max tidak perlu dijalankan ulang.

---

## 0. Cara memakai

| Berkas | Isi |
|---|---|
| `docs/desain/token-dad.json` | **Sumber tunggal** semua nilai token. Mengubah token = mengubah berkas ini lalu kedua tema |
| `android/core/desain/.../TokenDad.kt` | Token sebagai konstanta Kotlin |
| `android/core/desain/.../TemaDad.kt` | Tema Material 3: skema warna terang dan gelap, tipografi, bentuk |
| `server/src/gaya/token.css` | Token sebagai variabel CSS, terang dan gelap |
| `server/src/gaya/huruf.css` | Pemuatan berkas font Plus Jakarta Sans di web |

Tes otomatis menjamin ketiganya sama nilainya dan semua pasangan tulisan–latar lulus kontras 4,5:1:

- Android: `TokenDadTest` dan `KontrasTemaTest` di `android/core/desain/src/test/`.
- Web: `server/src/gaya/token.test.ts` dan `server/src/gaya/kontras.test.ts`.

Susunan token mengikuti tiga lapis UI UX Pro Max:

1. **Primitif:** palet nada 50–900 di `arah-visual.md` bagian 2 (tidak diulang di sini dan tidak boleh diubah).
2. **Semantik:** peran warna Material 3 (`primary`, `onPrimary`, `surface`, dan seterusnya) yang menunjuk ke palet primitif. Nama peran memakai istilah Material 3 dalam bahasa Inggris agar sama dengan pustakanya.
3. **Komponen:** dibuat di TASK-006 (Android) dan TASK-008 (web) dari token semantik. Komponen **tidak boleh** memakai kode warna langsung.

---

## 1. Warna

### 1.1 Mode terang

| Peran | Arti | Nilai | Asal palet |
|---|---|---|---|
| `primary` / `onPrimary` | Tombol utama, menu aktif, header | `#784FAF` / `#FFFFFF` | Ungu 500 / putih (5,94) |
| `primaryContainer` / `onPrimaryContainer` | Latar ungu muda, chip terpilih | `#E4DCEF` / `#422B60` | Ungu 100 / Ungu 800 |
| `secondary` / `onSecondary` | Teal: sedang berjalan, progres | `#28AAB1` / `#2D3136` | Teal 500 / Arang 500 (4,66) |
| `secondaryContainer` / `onSecondaryContainer` | Latar teal muda | `#D4EEEF` / `#165E61` | Teal 100 / Teal 800 |
| `tertiary` / `onTertiary` | Oranye: perlu perhatian, ajakan bertindak | `#F29F21` / `#2D3136` | Oranye 500 / Arang 500 (6,08) |
| `tertiaryContainer` / `onTertiaryContainer` | Latar oranye muda | `#FCECD3` / `#855712` | Oranye 100 / Oranye 800 |
| `error` / `onError` | Galat, gagal | `#B3261E` / `#FFFFFF` | Merah standar Material 3 |
| `errorContainer` / `onErrorContainer` | Latar pesan galat | `#F9DEDC` / `#410E0B` | Merah standar Material 3 |
| `background`, `surface` / `onSurface` | Latar dan teks utama | `#FFFFFF` / `#2D3136` | Putih / Arang 500 (13,09) |
| `surfaceVariant` / `onSurfaceVariant` | Latar abu, teks sekunder | `#EEEFEF` / `#5F6367` | Arang 50 / Arang 400 (6,1 di putih; 5,3 di Arang 50) |
| `surfaceContainerLowest` … `Highest` | Lapisan kartu dan lembar | `#FFFFFF`, `#F4F1F9`, `#EEEFEF`, `#E4DCEF`, `#D5D6D7` | Putih, Ungu 50, Arang 50, Ungu 100, Arang 100 |
| `outline` / `outlineVariant` | Garis tepi (bukan teks) | `#76797C` / `#ABADAF` | Arang 300 / Arang 200 |
| `inverseSurface` / `inverseOnSurface` | Snackbar | `#2D3136` / `#EEEFEF` | Arang 500 / Arang 50 |
| `inversePrimary` | Tombol Batalkan di snackbar | `#C9B9DF` | Ungu 200 |
| `tautan` | Tautan dan teks teal | `#1C777C` | Teal 700 (5,28 di putih) |

### 1.2 Mode gelap

Latar arang 800–900; ungu, teal, dan oranye memakai nada 200–300 untuk teks dan ikon (`arah-visual.md` bagian 4).

| Peran | Nilai |
|---|---|
| `primary` / `onPrimary` | `#C9B9DF` / `#302046` (Ungu 200 / Ungu 900) |
| `primaryContainer` / `onPrimaryContainer` | `#54377A` / `#E4DCEF` (Ungu 700 / Ungu 100) |
| `secondary` / `onSecondary` | `#73C8CC` / `#104447` (Teal 300 / Teal 900) |
| `secondaryContainer` / `onSecondaryContainer` | `#165E61` / `#D4EEEF` (Teal 800 / Teal 100) |
| `tertiary` / `onTertiary` | `#F7C16F` / `#61400D` (Oranye 300 / Oranye 900) |
| `tertiaryContainer` / `onTertiaryContainer` | `#855712` / `#FCECD3` (Oranye 800 / Oranye 100) |
| `error` / `onError` | `#F2B8B5` / `#601410` (merah standar Material 3) |
| `errorContainer` / `onErrorContainer` | `#8C1D18` / `#F9DEDC` |
| `background` / `onBackground` | `#121416` / `#EEEFEF` (Arang 900 / Arang 50) |
| `surface` / `onSurface` | `#191B1E` / `#EEEFEF` (Arang 800 / Arang 50) |
| `surfaceVariant` / `onSurfaceVariant` | `#202226` / `#ABADAF` (Arang 700 / Arang 200) |
| `surfaceContainerLowest` … `Highest` | `#121416`, `#191B1E`, `#202226`, `#262A2E`, `#2D3136` (Arang 900 → 500) |
| `outline` / `outlineVariant` | `#76797C` / `#262A2E` |
| `inverseSurface` / `inverseOnSurface` / `inversePrimary` | `#EEEFEF` / `#2D3136` / `#784FAF` |
| `tautan` | `#73C8CC` (Teal 300) |

### 1.3 Warna status pesanan

Sama persis dengan `arah-visual.md` bagian 2 dan dipakai di mode terang maupun gelap. Chip status membawa latarnya sendiri, jadi pasangan latar–teks tetap terbaca di atas latar gelap (lihat keputusan I3).

| Token | Status | Latar | Teks | Garis |
|---|---|---|---|---|
| `status.draf` | `INQUIRY`, `DIBATALKAN` | `#EEEFEF` | `#2D3136` | `#ABADAF` |
| `status.menunggu` | `PENAWARAN_TERKIRIM`, `MENUNGGU_DP`, `MENUNGGU_PERSETUJUAN_DESAIN`, `MENUNGGU_PELUNASAN` | `#FEF7ED` | `#855712` | `#F29F21` |
| `status.dikerjakan` | `PROSES_DESAIN`, `PRODUKSI`, `QC` | `#EEF8F9` | `#165E61` | `#28AAB1` |
| `status.bermasalah` | `PERBAIKAN`, tanda Terlambat | `#FCEBEB` | `#A32D2D` | `#E24B4A` |
| `status.selesai` | `SIAP_DISERAHKAN`, `SELESAI` | `#EAF3DE` | `#27500A` | `#639922` |

Hijau dan merah status juga dipakai untuk tanda berhasil dan bermasalah di luar chip.

### 1.4 Aturan warna yang diuji otomatis

1. Setiap pasangan tulisan–latar yang dipakai tema minimal **4,5:1**: semua `onX` di atas `X`, `onSurface` di atas setiap `surfaceContainer`, `tautan` di atas `surface` dan `background`, teks di atas kartu kaca, dan teks chip status di atas latarnya.
2. **Teal dan oranye tidak pernah menjadi latar tulisan putih** (tes khusus memeriksa semua pasangan).
3. `outline` dan `outlineVariant` hanya untuk garis, tidak untuk teks (Arang 300 di putih hanya 4,38).
4. Oranye tidak dipakai untuk teks kecil di latar putih; teks oranye memakai Oranye 800 di atas latar oranye muda.
5. Gradasi ungu ke teal: teks di sisi ungu.

---

## 2. Latar dan efek kaca

| Token | Terang | Gelap |
|---|---|---|
| `latarGradasiAwal` → `latarGradasiAkhir` | `#F4F1F9` → `#EEF8F9` (Ungu 50 → Teal 50) | `#121416` → `#191B1E` |
| `kacaIsi` | Putih 72% (`#B8FFFFFF`) | Arang 800 72% (`#B8191B1E`) |
| `kacaGaris` | Putih 60% (`#99FFFFFF`) | Putih 8% (`#14FFFFFF`) |
| `kaca.blur` | 16 | 16 |

Aturan:

- Web: kartu kaca memakai `backdrop-filter: blur(16px)` dengan garis tepi 1 px `kacaGaris`.
- Android: blur hanya di layar ringkasan (Owner, Manager). **Layar kasir memakai kartu padat** (`surfaceContainerLowest`), tanpa blur.
- Bila pengurangan transparansi atau animasi aktif, kartu kaca diganti kartu padat.

---

## 3. Tipografi

**Font:** Plus Jakarta Sans (SIL Open Font License 1.1). Ketebalan hanya 400, 500, 600. Semua gaya memakai **angka sama lebar** (fitur OpenType `tnum`), sehingga rupiah, jumlah, dan odometer selalu rata.

| Token | Pemakaian | Ukuran | Tebal | Tinggi baris | Material 3 (Android) |
|---|---|---|---|---|---|
| `angkaPenting` | Omzet, total | 28 | 600 | 40 | `displayLarge`, `displayMedium`, `displaySmall`, `headlineLarge`, `headlineMedium` |
| `judulLayar` | Judul layar | 22 | 600 | 32 | `headlineSmall`, `titleLarge` |
| `label` | Tombol, label | 16 | 500 | 24 | `titleMedium`, `labelLarge` |
| `labelKecil` | Label pendek, chip | 14 | 500 | 21 | `titleSmall`, `labelMedium`, `labelSmall` |
| `isi` | Isi utama | 16 | 400 | 24 | `bodyLarge` |
| `keterangan` | Keterangan | 14 | 400 | 21 | `bodyMedium`, `bodySmall` |

Satuan: `sp` di Android (mengikuti ukuran huruf HP), `px` di web dalam `rem` (16 px = 1 rem).

Aturan dari `arah-visual.md` bagian 5 tetap berlaku: minimal 14 di HP, tinggi baris sekitar 1,5 kali ukuran, huruf kapital semua hanya untuk label pendek, font wordmark hanya untuk logo.

**Berkas font** (diunduh dari https://github.com/tokotype/PlusJakartaSans dengan izin Owner, 8 Desember 2026; keputusan I4):

| Permukaan | Berkas | Dipakai di |
|---|---|---|
| Android | `android/core/desain/src/main/res/font/plus_jakarta_sans_{regular,medium,semibold}.ttf`, lisensi di `android/core/desain/lisensi/` | `KeluargaHurufDad` di `TipografiDad.kt` |
| Web | `server/src/gaya/font/PlusJakartaSans-{Regular,Medium,SemiBold}.woff2` dan `OFL.txt` | `@font-face` di `server/src/gaya/huruf.css` |

Web memakai urutan cadangan `"Plus Jakarta Sans", system-ui, sans-serif` selama font dimuat (`font-display: swap`).

---

## 4. Jarak, sudut, dan bayangan

**Jarak** (kelipatan 4; dp di Android, px di web):

| Token | 1 | 2 | 3 | 4 | 5 | 6 | 7 |
|---|---|---|---|---|---|---|---|
| Nilai | 4 | 8 | 12 | 16 | 24 | 32 | 48 |

- Padding kartu dan layar: `jarak.4` (16). Jarak antarbagian: `jarak.5` (24).
- **Area sentuh minimal 48** (`jarak.areaSentuhMinimal`).

**Sudut:**

| Token | Nilai | Pemakaian (Material 3) |
|---|---|---|
| `sudut.kecil` | 8 | Chip, kolom isian (`small`, `extraSmall`) |
| `sudut.sedang` | 12 | Kartu, tombol (`medium`) |
| `sudut.besar` | 16 | Dialog, kartu ringkasan (`large`) |
| `sudut.ekstraBesar` | 28 | Bottom sheet (`extraLarge`) |

**Bayangan** (elevasi dalam dp): level 1 = 1, level 2 = 3, level 3 = 6, level 4 = 8. Di web:

| Level | `box-shadow` | Pemakaian |
|---|---|---|
| 1 | `0 1px 2px rgb(45 49 54 / 0.08)` | Kartu diam |
| 2 | `0 3px 6px rgb(45 49 54 / 0.10)` | Kartu ditekan, menu |
| 3 | `0 6px 12px rgb(45 49 54 / 0.12)` | Side sheet, dialog |
| 4 | `0 8px 24px rgb(45 49 54 / 0.14)` | Lapisan teratas |

---

## 5. Animasi

| Token | Durasi | Pemakaian (`arah-visual.md` bagian 6) |
|---|---|---|
| `animasi.mikro` | 150 ms | Tombol ditekan, centang |
| `animasi.standar` | 300 ms | Pindah layar, bottom sheet, perubahan status |
| `animasi.penekanan` | 500 ms | Tanda berhasil, kartu baru muncul |
| `animasi.introMaksimal` | 1500 ms | Batas intro logo |

| Kurva | Nilai `cubic-bezier` | Pemakaian |
|---|---|---|
| `kurvaEmphasizedDecelerate` | `0.05, 0.7, 0.1, 1` | Elemen masuk |
| `kurvaEmphasizedAccelerate` | `0.3, 0, 0.8, 0.15` | Elemen keluar |
| `kurvaStandard` | `0.2, 0, 0, 1` | Perubahan di tempat |

Aturan:

- Kasir tidak pernah menunggu animasi; tombol tetap bisa ditekan.
- Bila pengurangan animasi aktif (Android: skala animasi 0; web: `prefers-reduced-motion: reduce`), durasi menjadi 0 atau pudar singkat. Variabel CSS durasi otomatis menjadi `0ms`.
- Tidak ada animasi berulang kecuali indikator memuat.

---

## 6. Keadaan komponen

Setiap komponen di TASK-006 dan TASK-008 membuat 8 keadaan dari `komponen-dan-navigasi.md` bagian 1 memakai token di atas:

| Keadaan | Token |
|---|---|
| Normal | Warna peran komponen |
| Ditekan | Skala 0,97 selama `animasi.mikro`, lapisan `onX` 10% |
| Fokus | Garis tepi 2 `primary` (terang) atau `primary` gelap, berjarak 2 dari komponen |
| Nonaktif | `onSurface` 38% untuk isi, 12% untuk latar; alasan ditampilkan bila relevan |
| Memuat | Kerangka `surfaceContainerHigh` atau indikator `primary` di dalam tombol |
| Galat | Teks dan garis `error`, pesan di bawah komponen |
| Kosong | Teks `onSurfaceVariant` dan tombol ajakan `primary` |
| Berhasil | Centang warna `status.selesai.teks`, snackbar `inverseSurface` |

---

## 7. Keputusan terkait

| No | Hal | Status |
|---|---|---|
| H1 | Kode warna resmi dari berkas logo asli. Bila berubah, cukup ubah `token-dad.json` dan kedua tema | Terbuka |
| I3 | Warna chip status di mode gelap memakai nilai mode terang | Terbuka |
| I4 | Memasukkan berkas font Plus Jakarta Sans ke proyek | **Diputuskan** 8 Desember 2026 |
| I5 | Ungu tua `#583A83` di `identitas-merek.md` berbeda dengan Ungu 700 `#54377A` di `arah-visual.md`; sistem desain memakai palet `arah-visual.md` | Terbuka |
