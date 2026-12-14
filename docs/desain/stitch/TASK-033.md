# TASK-033 — Desain Stitch: penawaran untuk pelanggan (web HP)

Dibuat 14 Desember 2026 dengan **Stitch** dan **Stitch Agent** (keputusan N46) lewat server MCP `stitch`.

- Proyek Stitch: `projects/8765385155639989343` ("DAD — TASK-033 Penawaran untuk Pelanggan (web HP)"), privat di akun Stitch Owner.
- Sistem desain Stitch: `assets/4397487453583353646` ("DAD Material 3"), sama dengan TASK-039: ungu `#784FAF`, teal `#28AAB1`, oranye `#F29F21`, arang `#2D3136`, Plus Jakarta Sans, sudut 12.

## Layar

| Layar | Berkas | ID layar Stitch |
|---|---|---|
| Penawaran (rincian, ringkasan, termin, ketentuan, tombol Setujui dan Tolak tetap di bawah) | `TASK-033/1-penawaran.webp` | `353f29c874684a2b8c6043b068bfc727` |
| Lembar tolak dengan alasan wajib | `TASK-033/2-tolak.webp` | `7a8efb073d5044bea9248cfefb6a8624` |
| Sesudah disetujui, dan keadaan tautan tidak ditemukan | `TASK-033/3-disetujui.webp` | `decce09bd9c84f518a2184850b8d9df6` |

Semua dibuat dengan `generate_screen_from_text`. Prompt meminta halaman tanpa login, angka tabular, label **DEMO** pada angka contoh, kotak oranye "DP tidak dikembalikan" (G2), dan kaki halaman dengan alamat, WhatsApp, Google Maps, dan media sosial (TTS-05).

## Yang diambil dan yang diubah saat diterapkan ke Next.js

| Hasil Stitch | Keputusan | Alasan |
|---|---|---|
| Urutan kartu: identitas, rincian, ringkasan, termin, ketentuan, unduh PDF | Diambil | Sesuai butir PNW-01 dan PDF TASK-032 |
| Tombol Setujui dan Tolak tetap di bawah layar | Diambil | Mudah dijangkau jempol di HP |
| Chip alasan cepat dan kotak alasan wajib saat menolak | Diambil | Alasan dicatat untuk tindak lanjut penawaran |
| Alamat, nama layanan, dan akun di kaki halaman Stitch | **Diganti** | Stitch mengarang alamat; halaman memakai pengaturan kanal (N50) |
| Ikon cetak di kop | **Diganti** | Memakai logo DAD |
| Halaman sesudah disetujui dengan ringkasan DP | Diambil | Nominal DP diambil dari termin pertama |
| Kartu "Tautan tidak ditemukan" | **Dipisah** | Menjadi halaman 404 tersendiri yang tidak menyebut data apa pun |

## Hasil penerapan (Next.js)

Halaman `/p/{kode}` dibuat di `server/src/app/(tautan)/p/[kode]/`. Tangkapan layar dari server pengembangan dengan data uji (390 px):

| Keadaan | Berkas |
|---|---|
| Penawaran menunggu keputusan | `TASK-033/hasil-1-penawaran.webp` |
| Dialog tolak dengan chip alasan dan alasan wajib | `TASK-033/hasil-2-tolak.webp` |
| Sesudah disetujui | `TASK-033/hasil-3-disetujui.webp` |
| Tautan tidak ditemukan | `TASK-033/hasil-4-tidak-ditemukan.webp` |

Lembar tolak memakai `DialogKonfirmasi` bersama (bukan lembar bawah khusus) agar fokus, tombol kembali, dan aksesibilitas sama dengan dialog lain.
