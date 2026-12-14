# TASK-041 — Desain Stitch: pembayaran dan verifikasi (Android)

Dibuat 14 Desember 2026 dengan **Stitch** (keputusan N46) lewat server MCP `stitch`.

- Proyek Stitch: `projects/13372488640450585782` ("DAD — TASK-041 Pembayaran dan Verifikasi (Android)"), privat di akun Stitch Owner.
- Sistem desain Stitch: `assets/76ad58e616f04ca0817778f9a7f8976c` ("Desain Aja Dulu Staff"): ungu `#784FAF`, teal `#28AAB1`, oranye `#F29F21`, arang `#2D3136`, Plus Jakarta Sans, mode terang.
- Percobaan pertama memakai sistem desain proyek TASK-040 habis waktu tanpa hasil; layar dibuat ulang dengan warna dan font yang sama ditulis di prompt.

## Layar

| Layar | Berkas | ID layar Stitch |
|---|---|---|
| Pembayaran pesanan (ringkasan dana, riwayat, refund, tombol catat) | `TASK-041/1-ringkasan-pembayaran.webp` | `e589968bffd24706babf8434bbe5aefc` |
| Catat pembayaran (metode, nominal, tanggal, rekening tujuan, foto bukti) | `TASK-041/2-catat-pembayaran.webp` | `339d42ea602348afbc6f238ab267b780` |
| Antrean verifikasi (saringan status dan metode, kartu per pembayaran) | `TASK-041/3-antrean-verifikasi.webp` | `323d4b0dc2ee4c1192422e7ac27723c6` |
| Rincian pembayaran untuk verifikasi (bukti, daftar cocokkan, Tolak dan Verifikasi) | `TASK-041/4-rincian-verifikasi.webp` | `c57946ddc2fe4f028c75af334f836960` |
| Rincian refund (tahapan, keputusan Owner, catat transfer) | `TASK-041/5-rincian-refund.webp` | `6568949be8e74f8ca19340e96b9fe2b6` |

Semua dibuat dengan `generate_screen_from_text`. Prompt melarang nama bank, nomor rekening, kartu kredit, dan dompet digital; rekening contoh berlabel "DEMO (bukan rekening asli)".

## Yang diambil dan yang diubah saat diterapkan ke Compose

| Hasil Stitch | Keputusan | Alasan |
|---|---|---|
| Kartu ringkasan: terverifikasi teal, menunggu oranye "belum dihitung lunas", sisa besar | Diambil | Memisahkan dana sah dari bukti yang belum dicocokkan (BYR-04, BYR-11) |
| Tanggal "12 Mei 2025", nama pelanggan dan nominal kartu antrean | **Tidak dipakai** | Stitch mengarang data; layar memakai data contoh kontrak `pembayaran/*.json` |
| Tombol segmen Transfer, QRIS, Tunai dengan Tunai nonaktif dan alasannya | Diambil | Metode dan alasannya dikirim server (`metode[]`), tidak ditulis mati di aplikasi |
| Chip cepat "Sisa tagihan" dan "DP" di kolom nominal | Diambil | Mengurangi salah ketik nominal |
| Foto contoh berisi tangkapan layar transfer | **Diganti** | Diganti kotak pratinjau netral; data contoh tidak punya foto asli |
| Daftar "Cocokkan dulu" (nominal, tanggal, rekening resmi) | Diambil, **wajib dicentang** sebelum tombol Verifikasi aktif | Menegaskan verifikasi dari mutasi, bukan dari foto. Hanya penjaga di layar; server tetap pemeriksa akhir |
| Tombol Tolak dan Verifikasi menempel di bawah | Diambil | Mudah dijangkau jempol; Tolak membuka dialog alasan wajib |
| Kartu antrean dengan tombol "Periksa" nonaktif untuk pencatat sendiri | Diambil | R07; alasan dari kontrak `alasanTidakBolehVerifikasi` |
| Tahapan refund (diajukan, disetujui Owner, transfer) | Diambil | BYR-10 |
| Formulir "Ajukan refund" | **Ditambahkan** tanpa layar Stitch tersendiri | Memakai pola formulir catat pembayaran (nominal + alasan wajib) |

## Hasil di Compose

Tangkapan layar Robolectric disimpan di `TASK-041/compose/` (diisi saat layar selesai).
