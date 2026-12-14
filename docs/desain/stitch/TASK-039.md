# TASK-039 — Desain Stitch: inquiry dan penawaran (Android)

Dibuat 14 Desember 2026 dengan **Stitch** dan **Stitch Agent** (keputusan N46) lewat server MCP `stitch`.

- Proyek Stitch: `projects/4807499688742877681` ("DAD — TASK-039 Inquiry dan Penawaran (Android)"), privat di akun Stitch Owner.
- Sistem desain Stitch: `assets/4397487453583353646` ("DAD Material 3"). Isinya: ungu `#784FAF` (utama), teal `#28AAB1` (sekunder), oranye `#F29F21` (tersier), arang `#2D3136` (netral), font Plus Jakarta Sans, sudut 12, mode terang, aturan warna status dari `docs/desain/arah-visual.md`.

## Layar

| Layar | Berkas | ID layar Stitch | Cara dibuat |
|---|---|---|---|
| Inquiry baru, langkah 2 Kebutuhan | `TASK-039/1-inquiry-kebutuhan.webp` | `fade448707404f3184f271e76cf7787a` | `generate_screen_from_text` |
| Inquiry baru, langkah 3 Item + kalkulator | `TASK-039/2-inquiry-item-kalkulator.webp` | `a977a198a16c4214b90e21a2afdd89f8` | `generate_screen_from_text` |
| Penawaran (revisi Stitch Agent) | `TASK-039/3-penawaran.webp` | `9ea8f8adaa864567995a9590821ced8f` | `generate_screen_from_text`, lalu `edit_screens` |

## Prompt (ringkas)

1. **Inquiry langkah 2:** formulir bertahap 3 langkah (Pelanggan, Kebutuhan, Item); kanal masuk sebagai chip, jalur Cetak/Proyek, ringkasan kebutuhan, survei lokasi (alamat, tanggal), tenggat; banner "Draf tersimpan otomatis"; tombol Kembali dan "Lanjut ke item".
2. **Inquiry langkah 3:** cari katalog, lembar bawah kalkulator (lebar, tinggi, jumlah, finishing, luas), harga dari katalog atau "harga lewat penawaran", item custom, tombol "Simpan draf" dan "Buat penawaran".
3. **Penawaran:** item dan subtotal, diskon Rp/% dengan status persetujuan, termin, masa berlaku, ringkasan total, tombol "Pratinjau PDF" dan "Salin tautan pelanggan" (nonaktif dengan alasan tertulis).
4. **Revisi Stitch Agent** (`edit_screens`) agar sesuai PRD: persetujuan diskon oleh **Owner** setelah diperiksa Manager (APV, N45), status "Menunggu persetujuan internal", termin Jalur Proyek bertahap dengan foto bukti (PNW-05), bagian Ketentuan yang bisa dilipat (PNW-01), label **DEMO** pada angka contoh.

## Yang diambil dan yang diubah saat diterapkan ke Compose

| Hasil Stitch | Keputusan | Alasan |
|---|---|---|
| Indikator 3 langkah, kartu per bagian, chip pilihan, tombol bawah tetap | Diambil | Sama dengan pola formulir pelanggan dan kasir |
| Banner "Draf tersimpan otomatis" | Diambil | Draf tersimpan di HP setiap kali isian berubah, tanpa tombol (sama dengan kasir KSR-03) |
| Chip status di samping nama pelanggan | **Diubah** | Nama terpotong pada layar sempit; chip dipindah ke baris sendiri |
| Harga satuan "Rp —" di kalkulator | Diambil | Semua produk katalog masih "harga lewat penawaran", jadi inquiry tidak memuat harga |
| Toggle diskon Rp / % | Diambil | Sesuai kontrak `diskon.jenis` NOMINAL atau PERSEN |
| "Pratinjau PDF" | **Disesuaikan** | PDF berkop dibuat server di TASK-032; tahap ini menampilkan pratinjau dokumen di layar dari data yang sama |
| Tombol "Salin tautan pelanggan" nonaktif dengan alasan | Diambil | Alasan datang dari server (`alasanTidakBisaDikirim`), tidak dihitung di HP |
| Angka contoh | Diambil dengan label DEMO | Harga belum disetujui Owner; tidak boleh tampak seperti harga resmi |

Persetujuan Owner atas desain ini dicatat di pull request TASK-039.

## Hasil Compose (data contoh DEMO)

Tangkapan layar dari tes Robolectric `TampilanPenawaranTest` (411×891 dp), disimpan di `TASK-039/compose/`:

| Layar | Berkas |
|---|---|
| Inquiry langkah 1, 2, 3 | `inquiry-1-pelanggan.webp`, `inquiry-2-kebutuhan.webp`, `inquiry-3-item.webp` |
| Penawaran baru dari inquiry (harga dan termin belum diisi) | `penawaran-baru.webp` |
| Penawaran menunggu persetujuan Owner, terang dan gelap | `penawaran-menunggu.webp`, `penawaran-menunggu-gelap.webp` |
| Pratinjau dokumen | `penawaran-pratinjau.webp` |
| Tampilan Manager (hanya baca) | `penawaran-manager.webp` |

Keputusan penerapan dicatat di N47 (`docs/keputusan-terbuka.md`).
