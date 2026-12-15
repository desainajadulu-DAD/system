# TASK-118 — Desain Stitch: pelunasan pesanan proyek di kasir (Android)

Dibuat 15 Desember 2026 dengan **Stitch** (keputusan N46) lewat server MCP `stitch`.

- Proyek Stitch: `projects/16088901708707884349` ("DAD — TASK-118 Pelunasan di Kasir (Android)"), privat di akun Stitch Owner.
- Warna dan font mengikuti `docs/desain/arah-visual.md`: ungu `#784FAF`, teal `#28AAB1`, oranye `#F29F21`, arang `#2D3136`, Plus Jakarta Sans.
- Percobaan pertama habis waktu; percobaan ulang dengan model Stitch yang lebih ringan berhasil. Daftar layar proyek kosong saat dibaca, jadi gambar diambil dari gambar mini proyek.

## Layar

| Layar | Berkas |
|---|---|
| Pelunasan: cari, kartu pesanan, ringkasan tagihan, invoice terbuka, metode, nominal, uang diterima, kembalian, serah terima terkunci, tombol Terima | `TASK-118/1-pelunasan.webp` |

## Yang diambil dan yang diubah saat diterapkan ke Compose

| Hasil Stitch | Keputusan | Alasan |
|---|---|---|
| Kolom cari di atas, hasil berupa kartu pesanan dengan chip status | Diambil, cari dan tagihan dipisah jadi dua langkah | Di HP satu layar per langkah; tombol kembali kembali ke hasil cari |
| Ringkasan: total, sudah diverifikasi (teal), menunggu verifikasi (oranye), sisa besar | Diambil, **tanpa warna** pada baris terverifikasi dan menunggu | Warna teks status tidak cukup kontras di kartu tema gelap; sisa tetap besar berwarna ungu |
| Invoice terbuka dengan sisa per invoice | Diambil | Kasir melihat invoice mana yang dilunasi |
| Tombol segmen Tunai, QRIS, Transfer | Diambil sebagai chip saring, sama dengan layar bayar kasir | Konsisten dengan kasir yang sudah ada |
| Nominal dengan chip "Sisa tagihan", uang diterima dengan chip "Uang pas" dan pecahan | Diambil | Mengurangi salah ketik; saran pecahan adalah hitungan, bukan angka bisnis |
| Kotak kembalian hijau | Diambil | Sama dengan layar bayar kasir |
| Baris gembok "Serah terima terkunci…" | Diambil, **teks dari server** | Alasan dikirim kontrak (`serahTerima.alasan`), tidak ditulis mati |
| Tombol "Terima Rp …" menempel di bawah | Diambil, nonaktif dengan alasan | Alasan: kasir belum dibuka, nominal kosong, uang kurang, kelebihan tanpa pelanggan terdaftar |
| Nama pelanggan dan angka contoh dari Stitch | **Tidak dipakai** | Layar memakai data contoh kontrak `kasir-pelunasan/*.json` |
| Ringkasan pembayaran tercatat | **Ditambahkan** tanpa layar Stitch tersendiri | Menegaskan status menunggu verifikasi dan kembalian |

## Hasil di Compose

Tangkapan layar Robolectric (411×891 dp) dari `TampilanPelunasanTest`, disimpan di `TASK-118/compose/`:

| Berkas | Isi |
|---|---|
| `1-awal-terang.webp` | Layar awal mengajak mencari pesanan |
| `2-hasil-cari-terang.webp` | Hasil cari: nomor, pelanggan, status, total, sisa |
| `3-tagihan-terang.webp` | Tagihan tunai: tombol Terima nonaktif sampai uang diterima diisi |
| `4-qris-gelap.webp` | QRIS dalam tema gelap: menunggu verifikasi mutasi, serah terima terkunci |
| `5-tercatat-terang.webp` | Pembayaran tercatat: kembalian, menunggu verifikasi, status pesanan, serah terima |
| `6-lunas-terang.webp` | Tagihan lunas: alasan dari server, tanpa isian bayar |
