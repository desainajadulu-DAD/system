# Audit kesiapan operasional DAD

**Kesimpulan** — belum siap untuk seluruh operasi. Gunakan lingkungan uji untuk memvalidasi katalog → kasir → laporan dan alur proyek. Jangan memakai akun, harga, foto contoh atau data kehadiran DEMO sebagai catatan usaha.

Audit terhadap [PRD](../PRD.md) bagian 4, kriteria nonfungsional dan UAT. Cakupan berupa penelusuran kode, rute, sumber data, kontrak dan tes yang tersedia. Tabel mengelompokkan 185 persyaratan fungsional ke dalam 29 modul. Keberadaan kode atau tes tidak membuktikan seluruh persyaratan dalam satu baris terpenuhi. Tidak ada pembacaan data pelanggan produksi, pengiriman pesan, perubahan harga resmi atau deploy.

## Temuan yang ditangani

1. Cabang POS belum menyatu dengan katalog server. Integrasi mempertahankan sumber harga resmi, filter dinamis, pelanggan, catatan wajib, antrean, void, pelunasan dan menu sesuai peran. Aset Stitch berkode CTH hanya untuk contoh. Produk lain memakai ikon kategori bila belum memiliki gambar pada POS. Draf web lama tidak menggantikan landing, login dan toko yang sudah diperbarui.
2. Absensi Android #98 memakai repositori contoh. Menu dan rute dibatasi ke DEMO sampai TASK-073 siap. Uji izin dan GPS pada perangkat tetap diperlukan.
3. Sepuluh rute Office masih memakai kerangka umum. Dalam mode API, bilah samping dan Beranda hanya menampilkan modul dengan halaman sendiri. Pengguna, Asisten, Member dan CRM diberi label DEMO. Pesanan toko online juga diberi label DEMO karena pengaturan tokonya sudah tersambung. Penyaringan menu tidak menggantikan otorisasi server.
4. Dua chip status penawaran Android memiliki aksi kosong. Diganti label noninteraktif. Tombol perubahan order yang tidak diizinkan tetap nonaktif dengan alasan. Pencarian kode aksi kosong tidak menggantikan uji setiap tombol.
5. Rute toko dengan titik pada nomor pesanan atau penawaran berpotensi melewati pengalihan DEMO. Matcher juga mencakup jalur toko tersebut. Dalam mode API, checkout kembali ke keranjang dan layanan yang belum siap menuju kontak. Uji di `server/src/proxy.test.ts` dan `server/src/app/(kelola)/_umum/menu-peran.test.ts`.

## Peta bukti dan pekerjaan lanjutan

Lokasi relatif terhadap [modul server](../../server/src/modul), [fitur Android](../../android/fitur), [Office](../../server/src/app/%28kelola%29) dan [tes integrasi](../../server/tes/integrasi). Setiap rentang dimulai dari 01.

| PRD | Bukti implementasi | Batas dan tindakan verifikasi |
|---|---|---|
| AKS 01–07 | akses, sesi, dua-langkah, izin-endpoint | Repositori Pengguna Office masih contoh. Sambungkan tindakan akun ke API dan uji pencabutan sesi pada HP. |
| PGT 01–03 | pengaturan, pengaturan-toko | Verifikasi nilai wajib, riwayat dan hak ubah terhadap pengaturan usaha sebenarnya. |
| MST 01–10 | master/data-awal, produk, kalkulator, biaya, inventori, Office katalog | Periksa master P01–P12 dan W01–W06, satuan, MOQ, varian, gambar, HPP dan tanggal berlaku. Pastikan harga simulasi tidak digunakan sebagai harga kasir. |
| PLG 01–06 | pelanggan, Office dan Android pelanggan | Uji duplikat, izin promosi, hak akses riwayat, retensi dan penghapusan. |
| PNW 01–08 | penjualan, tautan/penawaran, Android penawaran | Verifikasi diskon, penguncian, kedaluwarsa, revisi dan dokumen pada transaksi campuran. |
| PSN 01–10 | pesanan, perubahan-order, pembatalan-pesanan | Uji dua jalur, survei proyek, pembatalan setelah DP dan checklist penutupan. |
| DSN 01–06 | desain, berkas, Android desain | Office masih kerangka. Uji kuota revisi, persetujuan dan arsip berkas pelanggan. |
| SPK 01–06 | produksi, tes spk, Android produksi | Office masih kerangka. Cek blokir sebelum DP, antrean dan bahan aktual. |
| QC 01–05 | qc, Android pascaproduksi | Uji gagal → perbaikan → lulus, bukti foto dan invoice akhir. Office masih kerangka. |
| SRT 01–05 | serah-terima, Android pascaproduksi | Office masih kerangka. Uji saldo belum nol, instalasi dan penyerahan sebagian. |
| BYR 01–13 | keuangan, invoice, pembayaran, verifikasi-pembayaran, koreksi-pembayaran | Rekonsiliasi refund, pajak, alokasi ke beberapa pesanan dan pemisahan pencatat dari pemeriksa. |
| KSR 01–09 | kasir, Android kasir, uat-jalur-cepat-pos | POS di Android. Uji printer fisik, transaksi terputus, setoran, pengeluaran laci dan selisih tutup kasir. |
| TTS 01–06 | status-pesanan, tautan | Uji isi publik, kedaluwarsa, pembatasan permintaan dan penyamaran identitas. |
| NTF 01–06 | komunikasi/whatsapp, tautan dan pesan status | Pengiriman satu ketuk memerlukan tindakan admin. Konfirmasi perangkat berbagi foto, riwayat dan kanal otomatis T7. |
| KMP 01–05 | Belum ditemukan modul khusus komplain | Lengkapi proses pengajuan, klasifikasi, keputusan, bukti selesai dan masa garansi. |
| ABS 01–09 | Android absensi, core/kamera, kontrak contoh | DEMO. Backend, validasi lokasi, koreksi, izin, lembur dan rekap belum siap. |
| SOP 01–04 | Belum ditemukan modul checklist harian | Perlu butir, penanggung jawab dan eskalasi. |
| GAJ 01–09 | Dokumen penggajian, kerangka Office | Jangan menghitung slip dari DEMO. Perlu kehadiran resmi, persetujuan, audit akses dan koreksi. |
| KAS 01–04 | master/rilis, pencatatan dan pembalikan beban | Kerangka Office pengeluaran belum menunjukkan proses kas kecil lengkap. Verifikasi batas persetujuan dan rekonsiliasi. |
| STK 01–07 | master/inventori, alur, rilis, tes master-produk | Mutasi, pemasok, PO, penerimaan dan batas stok ada di master. Periksa reservasi, karantina, opname dua pihak dan keputusan A6. |
| HPP 01–04 | master/biaya, simulasi, alur | Cocokkan satu produk dengan hitungan manual, persetujuan BOM berversi dan biaya aktual terhadap pendapatan terverifikasi. |
| APV 01–05 | persetujuan, audit, tes audit | Cek cakupan pencarian dan bukti untuk tiap tindakan sensitif. |
| LAP 01–06 | laporan-kasir, Office laporan | Cocokkan laporan harian dengan transaksi, uji ekspor dan laporan lintas modul secara terpisah. |
| KNL 01–05 | Halaman publik dan tautan kontak | Verifikasi nomor bisnis, lokasi, QR, ulasan dan akun resmi. Office kanal masih kerangka. |
| WEB 01–03 | Office, menu-peran, tes navigasi-kembali | Masih ada rute kerangka dan repositori contoh. Uji kembali dengan peran produksi. |
| SIT 01–04 | toko, katalog-toko-publik, halaman layanan, proxy | Katalog dan kontak menjadi jalur publik. Periksa domain, SEO, harga, tautan galeri dan pengalihan di lingkungan uji. |
| MBR 01–05 | member/crm, Office member-crm, akun toko contoh | Belum membuktikan login pelanggan, riwayat privat atau kesiapan Play Store. |
| MIG 01–03 | Migrasi skema di server/src/db | Impor bisnis CSV berulang, rekonsiliasi serta persetujuan ruang lingkup data perlu bukti terpisah. |
| LNJ 01–12 | Fitur lanjutan PRD | Jadwalkan terpisah setelah alur inti lulus, termasuk kapasitas, servis, kampanye dan pembayaran dinamis. |

## Urutan penerimaan

1. **Sebelum transaksi nyata** — uji U18–U20 untuk pembatasan peran, blokir akun dan pemulihan cadangan di server uji. Pastikan sumber API aktif. Simpan bukti bahwa data contoh tidak mengubah catatan resmi.
2. **Penjualan dan keuangan** — jalankan U01–U14, U21 dan U23 dengan dua petugas berbeda. Simpan nomor transaksi uji, struk, saldo, bukti perubahan stok dan rekonsiliasi laporan. Uji kegagalan jaringan saat membayar untuk memastikan transaksi tidak tercatat dua kali.
3. **Tim** — U15–U17 tertahan oleh dependensi absensi dan penggajian. Uji di luar radius dan penolakan izin dengan perangkat nyata sebelum menyambungkan rekap.
4. **Navigasi dan kualitas** — U22 dan NFR-01–14. Uji tombol kembali, aksesibilitas dan ukuran layar. Validasi privasi, retensi, pemulihan, kinerja, biaya, pemantauan dan penandatanganan APK di lingkungan rilis. Catat bukti dan persetujuan Owner per skenario.

Lihat [keputusan terbuka](../keputusan-terbuka.md), [tugas](../TASKS.md), [acuan absensi](../desain/stitch/TASK-074/DESIGN.md) dan [panduan POS](../../android/DESIGN.md). Gambar hasil tes memakai data contoh. [POS tablet](bukti/pos-tablet.png) · [Acuan Stitch di kiri dan hasil uji di kanan](bukti/pos-perbandingan.jpg) · [POS ponsel](bukti/pos-ponsel.jpg) · [Absensi](bukti/absensi.jpg)

[Office dalam mode contoh](bukti/office.jpg) — Playwright pada lebar 1440, 820 dan 390 piksel. Ketiganya memuat Beranda tanpa luapan mendatar. Pita luring muncul saat koneksi terputus dan hilang saat tersambung kembali. Kartu ringkasan tanpa data dihapus. Mode contoh mempertahankan menu untuk peninjauan. Perbedaan menu API diuji di tes peran.
