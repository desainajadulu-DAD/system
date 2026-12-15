# TASK-043b — Desain Stitch: permintaan perubahan order (web manajemen dan Android)

Dibuat 15 Desember 2026 dengan **Stitch** (keputusan N46) lewat server MCP `stitch`.

- Proyek Stitch: `projects/570027306780047952` ("DAD — TASK-043b-2 Perubahan Order (web dan Android)"), privat di akun Stitch Owner.
- Sistem desain Stitch: `assets/e230f8ea5b114d29ae4754112f38127f` (dibuat Stitch dari prompt): ungu `#784FAF`, teal `#28AAB1`, oranye `#F29F21`, Plus Jakarta Sans, mode terang, angka uang tabular rata kanan (`docs/desain/arah-visual.md`).
- Model: Gemini Flash-Lite.

## Layar

| Layar | Berkas | ID layar Stitch |
|---|---|---|
| Web: perubahan order (tahapan, permintaan, dampak, revisi dan uang, tindakan, riwayat) | `TASK-043b/1-web-perubahan-order.webp` | `ff5819b53314456ab206ef7e6d79862c` |
| Android: perubahan order | `TASK-043b/2-android-perubahan-order.webp` | `2d3b2ba9b7bc4edb9e8a40331efa2cdb` |

## Prompt (ringkas)

1. **Web:** judul "Perubahan order", jejak "Pesanan / nomor / Perubahan", label DEMO. Bagian:
   - tahapan 5 langkah: Dicatat → Dampak dinilai → Revisi dikirim ke pelanggan → Keputusan Owner → Diterapkan;
   - kiri: kartu permintaan, kartu dampak (bahan, jadwal, pekerjaan berjalan), kartu revisi penawaran dengan tabel uang lama dan baru;
   - kanan: kotak info "Produksi tetap memakai spesifikasi lama sampai perubahan diterapkan.", kartu tindakan, dan alasan tombol yang tertahan;
   - bawah: riwayat perubahan.
2. **Android:** isi yang sama dalam satu kolom bergulir, dengan tahapan vertikal dan tombol tetap di bawah.

## Yang diambil dan yang diubah saat diterapkan

| Hasil Stitch | Keputusan | Alasan |
|---|---|---|
| Tahapan 5 langkah, yang selesai bercentang dan yang aktif ungu | Diambil | Status dibaca dari kontrak (`DAFTAR_STATUS_PERUBAHAN`); langkah keempat bernama "Keputusan Owner" sampai benar-benar disetujui |
| Kotak info oranye "Produksi tetap memakai spesifikasi lama…" | Diambil | Keputusan Owner N67(b) |
| Kartu permintaan, dampak, dan revisi dengan tabel uang tabular | Diambil | Sesuai kontrak `skemaPerubahanOrder`; tabel uang **disembunyikan** bila peran tidak punya hak lihat uang (`uang: null`) |
| Satu tombol utama dan satu tombol garis "Batalkan permintaan", alasan tombol tertahan di bawahnya | Diambil | Tombol dari `tindakan`, alasan dari `tindakanTertahan` |
| Angka dan teks rancangan (Rp 2.500.000, "50%", "Budi Santoso", "OFF-2026-0045", "Menunggu verifikasi akhir keuangan…") | **Tidak dipakai** | Angka dan persen DP tidak boleh dikarang; layar memakai data kontrak berlabel DEMO; nomor penawaran mengikuti format DAD |
| Lencana dampak "Stok Aman", "Pergeseran Waktu", "Sedang Berjalan" | **Tidak dipakai** | Kontrak hanya menyimpan teks penilaian; lencana itu menebak keadaan stok |
| Kartu "Informasi singkat" (jenis cetak, deadline asli) dan "Sinkronisasi Otomatis Aktif" | **Tidak dipakai** | Data tidak ada di kontrak; klaim sinkronisasi tidak benar |
| Menu atas "PrintFlow Manager", "Queues", "Analytics" | **Tidak dipakai** | Web memakai tata letak `(kelola)` yang sudah ada |
| Riwayat dengan kolom deskripsi | Diambil, ringkas | Riwayat dari kontrak (≤ 20 baris): nomor, potongan permintaan, status, tanggal |
| Formulir mencatat permintaan dan menilai dampak | **Ditambah** | Tidak ada di rancangan, tetapi tindakan `NILAI_DAMPAK` dan pencatatan butuh isian |
| Tombol "Buat revisi" membuka halaman penawaran | **Ditambah** | Isi revisi disunting di halaman penawaran yang sudah ada, lalu dikirim lewat tautan yang sama |

## Penerapan web

- Halaman `/pesanan/[id]/perubahan`, dibuka dari tautan "Perubahan order" di kartu Tindakan detail pesanan.
- Menu Pesanan web hanya untuk Owner, Manager, dan Admin (`menu-peran.ts`). Desainer dan tim produksi menilai dampak lewat aplikasi Android.
- Tombol yang tertahan tampil nonaktif dengan alasannya. Dialog memakai tombol "Kembali" agar tidak tertukar dengan "Batalkan permintaan".
- Sumber data contoh (`_data/perubahan-contoh.ts`) memakai aturan yang sama dengan server. Batasannya diberi label:
  - draf revisi tidak bisa dikirim dari data contoh;
  - antrean persetujuan contoh tidak memutuskan apa pun;
  - menerapkan perubahan tidak mengubah item dan harga pesanan contoh.

## Penerapan Android

- Layar `LayarPerubahanOrder` (rute `pesanan/{id}/perubahan`), dibuka dari lembar "Aksi pesanan" di detail pesanan.
- Dibuka semua peran yang boleh melihat pesanan (Owner, Manager, Admin, Desainer, Kepala produksi). Tombolnya dari server: desainer dan kepala produksi menilai dampak; Owner, Manager, dan Admin mencatat dan meneruskan.
- Tahapan lima langkah ditampilkan tegak (rancangan Stitch memakai baris mendatar yang terlalu sempit di HP); tiap langkah dibacakan pembaca layar sebagai "selesai", "sekarang", "gagal", atau "nanti".
- Tombol utama satu di bilah bawah, "Batalkan permintaan" berupa tombol teks di bawahnya. Tombol yang tertahan tampil nonaktif dengan alasannya di kartu.
- Formulir catat dan nilai dampak yang sudah diisi menanyakan dulu sebelum ditinggal (dialog buang perubahan).
- Data contoh dari kontrak `core/data/contoh/perubahan-order/`, berlabel DEMO.

## Tangkapan layar hasil penerapan

- Web (Playwright, data contoh DEMO), di `TASK-043b/web/`:
  1. Admin pada permintaan yang disetujui pelanggan
  2. dialog batalkan
  3. galat catat permintaan
  4. formulir nilai dampak
  5. pesanan di tahap QC tidak bisa diubah
  6. Owner di layar sempit
- Android (tes Compose Robolectric, data contoh DEMO), di `TASK-043b/android/`:
  1. `ubah-disetujui-pelanggan.webp`: Admin pada permintaan yang disetujui pelanggan
  2. `ubah-tertahan.webp`: revisi dengan selisih, tombol Terapkan tertahan menunggu Owner
  3. `ubah-dialog-batal.webp`: dialog batalkan dengan tombol Kembali
  4. `ubah-catat-gelap.webp`: catat permintaan baru, galat isian, tema gelap
