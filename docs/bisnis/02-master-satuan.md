# MASTER SATUAN PRODUK

## Desain Aja Dulu (DAD)

**Dokumen:** Standar Master Satuan Produk  
**Ruang lingkup:** Printshop dan Workshop  
**Status:** Draft standar untuk persetujuan Owner  
**Tujuan:** Menyeragamkan satuan penjualan, produksi, persediaan bahan baku, quotation, invoice, dan perhitungan HPP.

---

## 1. Prinsip Dasar

Desain Aja Dulu wajib membedakan:

1. **Satuan jual** — satuan yang ditawarkan dan ditagihkan kepada pelanggan.
2. **Satuan produksi/pemakaian** — satuan yang digunakan untuk menghitung kebutuhan bahan dan proses kerja.
3. **Satuan pembelian** — satuan ketika bahan baku dibeli dari pemasok.

Ketiga satuan tersebut tidak selalu sama.

**Contoh:** Banner dijual per PCS, luas cetaknya dihitung dalam m², sedangkan bahan dapat dibeli dalam bentuk roll.

Sistem harus menyimpan konversi satuan jika satuan pembelian dan pemakaian berbeda. Nilai konversi wajib berdasarkan spesifikasi aktual bahan, bukan asumsi.

---

## 2. Master Satuan Umum

|Kode|Satuan|Nama lengkap|Penggunaan umum|
|-|-|-|-|
|PCS|pcs|Pieces / buah|Produk yang dihitung satu per satu|
|LBR|lembar|Lembar|Media cetak atau bahan berbentuk lembar|
|BUKU|buku|Buku|Nota, invoice, kwitansi, dan cetakan berjilid|
|SET|set|Paket lengkap|Gabungan beberapa komponen|
|UNIT|unit|Unit barang|Gerobak, container, furniture, signage|
|PROYEK|proyek|Pekerjaan/proyek|Desain dan pekerjaan berdasarkan ruang lingkup|
|M2|m²|Meter persegi|Luas bidang atau material|
|M|m|Meter|Panjang material|
|M1|m'|Meter lari|Pekerjaan atau material berdasarkan panjang|
|ROLL|roll|Gulungan|Vinyl, sticker, banner, dan material gulungan|
|BATANG|batang|Batang material|Besi hollow atau profil|
|KG|kg|Kilogram|Material berdasarkan berat|
|GR|gram|Gram|Material berdasarkan berat kecil|
|L|liter|Liter|Cat, cairan, dan bahan finishing|
|ML|ml|Mililiter|Cairan dalam volume kecil|
|TITIK|titik|Titik instalasi|Lampu, listrik, atau titik pekerjaan|
|JAM|jam|Jam kerja|Jasa berdasarkan durasi, jika diberlakukan|
|HARI|hari|Hari kerja|Sewa atau jasa berdasarkan durasi, jika diberlakukan|

### Aturan penggunaan

* Gunakan kode satuan yang konsisten di seluruh sistem.
* Jangan menggunakan dua nama berbeda untuk satu satuan yang sama.
* PCS dan UNIT tidak boleh dipertukarkan tanpa definisi produk.
* SET wajib memiliki daftar komponen dan kuantitas isi.
* PROYEK wajib memiliki ruang lingkup, hasil pekerjaan, dan batas revisi yang jelas.
* M, M1, dan M2 memiliki fungsi berbeda dan tidak boleh dianggap sama.

---

## 3. Master Satuan Produk Printshop

Satuan di bawah merupakan rekomendasi satuan jual untuk katalog Printshop. MOQ mengikuti informasi layanan yang tersedia dan perlu dikonfirmasi kembali sebelum dijadikan aturan transaksi permanen.

|Kode Produk|Nama produk|Kategori|Satuan jual utama|Satuan hitung produksi|MOQ / ketentuan|
|-|-|-|-|-|-|
|P01|Paperbag Custom|Kemasan|PCS|PCS, LBR, M2 sesuai material|100 PCS|
|P02|Tote Bag Custom|Tas & Apparel|PCS|PCS; bahan kain dapat dihitung M atau M2|100 PCS|
|P03|Paper Cup Custom|Kemasan|PCS|PCS atau LOT produksi|500-1.000 PCS|
|P04|Kaos & Hoodie|Apparel|PCS|PCS; kain dapat dihitung M atau KG|DTF 2 PCS / standar 12 PCS|
|P05|ID Card & Lanyard|Identitas|PCS atau SET|PCS|ID card instan 1 PCS / bulk 50 PCS|
|P06|Stempel|Identitas & Administrasi|PCS|PCS|Dapat dipesan satuan|
|P07|Nota / Invoice / NCR|Administrasi|blok|blok dan LBR|40 blok (1 blok 50 LBR)|
|P08|Packaging Custom|Kemasan|PCS|PCS, LBR, M2 sesuai material|100–500 PCS sesuai tipe|
|P09|Menu / Brosur / Flyer|Media Promosi|LBR |LBR|Ketentuan minimum sesuai jenis cetakan; katalog menyebut 100 LBR untuk layanan terkait|
|P10|Sticker Custom|Label & Sticker|LBR|LBR, M2, atau ROLL sesuai bahan|Minimum 1 LBR ukuran A3|
|P11|Undangan|Media Cetak|PCS|PCS|100 PCS|
|P12|Banner / Spanduk|Media Promosi|PCS|M2 atau M1 sesuai metode produksi|Ukuran custom|

### Ketentuan khusus Printshop

1. **Banner/spanduk:** dijual per PCS berdasarkan ukuran pesanan. Biaya bahan dan cetak dihitung berdasarkan luas aktual dalam m² jika relevan.
2. **Sticker:** satuan jual harus ditetapkan per lembar, per meter, atau per roll sesuai format produk yang benar-benar ditawarkan. Jangan mencampur ketiganya dalam satu SKU.
3. **Flyer/brosur:** gunakan LBR untuk cetak satuan lembar. Jika dijilid atau dikemas menjadi buku, gunakan BUKU atau SET sesuai produk.
4. **Nota/NCR:** gunakan BUKU sebagai satuan jual. Cantumkan jumlah rangkap dan jumlah lembar per buku sebagai spesifikasi.
5. **ID card dan lanyard:** boleh dijual sebagai PCS terpisah atau SET. Jika SET, komposisi harus dijelaskan.
6. **Kaos/hoodie:** satuan jual PCS. Ukuran XS–XXXL adalah varian, bukan satuan.
7. **Paper cup:** satuan jual PCS. Kapasitas oz adalah varian ukuran, bukan satuan.
8. **Paperbag dan packaging:** satuan jual PCS. Dimensi panjang × lebar × tinggi menjadi spesifikasi varian.
9. **Produk custom:** ukuran, bahan, finishing, dan jumlah harus tercantum dalam quotation.

---

## 4. Master Satuan Produk Workshop

|Kode Produk|Nama produk/jasa|Kategori|Satuan jual utama|Dasar pengukuran|
|-|-|-|-|-|
|W01|Desain 3D Interior & Eksterior|Desain|PROYEK|Ruang lingkup, jumlah area/ruang, dan tingkat detail|
|W02|Gerobak Custom|Produk Fabrikasi|UNIT|Dimensi panjang × lebar × tinggi dan spesifikasi konstruksi|
|W03|Container Booth|Produk Fabrikasi|UNIT|Tipe/ukuran container: 10 ft, 20 ft, atau 40 ft|
|W04|Furniture Cafe & Bar|Furniture|PCS atau SET|Dimensi tiap barang atau komposisi satu set|
|W05|Signage & Neon Box|Signage|UNIT atau SET|Dimensi panjang × tinggi, jenis konstruksi, dan instalasi|
|W06|Fit-out & Interior|Jasa Konstruksi Interior|PROYEK|Luas area, gambar kerja, daftar pekerjaan, dan spesifikasi|

### Ketentuan khusus Workshop

1. **Desain 3D:** satuan jual PROYEK. Quotation harus menyebutkan area yang dikerjakan, output desain, jumlah revisi, dan batas pekerjaan.
2. **Gerobak custom:** satuan jual UNIT. Setiap model wajib memiliki dimensi, material, finishing, dan daftar komponen.
3. **Container booth:** satuan jual UNIT. Ukuran 10/20/40 ft adalah varian produk. Modifikasi dan fasilitas tambahan dicatat terpisah.
4. **Furniture:** gunakan PCS untuk satu barang dan SET untuk paket beberapa barang. Isi paket harus dirinci.
5. **Signage/neon box:** satuan jual UNIT atau SET sesuai bentuk pesanan. Luas bidang, panjang rangka, titik lampu, dan instalasi dapat menjadi komponen kalkulasi HPP.
6. **Fit-out/interior:** satuan jual PROYEK. Rincian pekerjaan dapat dihitung berdasarkan M2, M1, PCS, TITIK, atau satuan lain yang sesuai.

---

## 5. Satuan Bahan Baku dan Produksi

Satuan bahan baku harus mengikuti cara pembelian dan pemakaian aktual.

|Jenis bahan|Satuan pembelian yang mungkin|Satuan pemakaian yang mungkin|
|-|-|-|
|Kertas|RIM, PACK, LBR|LBR|
|Art carton / kraft|PACK, RIM, LBR|LBR atau M2|
|Kain|M, ROLL, KG|M, M2, atau PCS hasil potong|
|Sticker / vinyl|ROLL, M, LBR|M, M2, atau LBR|
|Bahan banner|ROLL, M|M2 atau M|
|Acrylic|LBR|LBR, M2, atau potongan PCS|
|MDF / plywood|LBR|LBR, M2, atau potongan|
|Besi hollow / profil|BATANG|M atau potongan|
|Cat|L, KG|L atau ML|
|Lem|KG, L, PCS kemasan|KG, L, atau ML|
|LED|ROLL, M, PCS|M atau PCS|
|Baut / aksesoris|PACK, BOX, PCS|PCS|
|Kaca|LBR atau M2|M2 atau PCS potongan|

**Penting:** daftar ini adalah pilihan satuan yang dapat digunakan, bukan ketetapan ukuran isi kemasan. Isi per rim, pack, roll, batang, dan lembar harus diinput berdasarkan label pemasok atau hasil pengukuran.

---

## 6. Data Wajib pada Setiap Master Produk

Setiap produk Printshop dan Workshop wajib memiliki data berikut sebelum diaktifkan untuk transaksi:

|No.|Field|Keterangan|
|-:|-|-|
|1|Kode produk|Kode unik, tidak boleh ganda|
|2|Nama produk|Nama yang tampil pada katalog dan invoice|
|3|Kategori|Kategori utama produk|
|4|Subkategori|Pengelompokan yang lebih spesifik|
|5|Satuan jual|PCS, LBR, BUKU, SET, UNIT, PROYEK, dan lainnya|
|6|Satuan produksi|Satuan untuk menghitung pemakaian|
|7|Satuan pembelian bahan|Satuan pembelian dari pemasok|
|8|Konversi satuan|Rasio konversi yang sudah diverifikasi|
|9|Ukuran|Panjang × lebar × tinggi atau spesifikasi relevan|
|10|Varian|Ukuran, bahan, warna, model, atau finishing|
|11|MOQ|Jumlah minimum pesanan|
|12|Kelipatan order|Kelipatan pemesanan jika berlaku|
|13|BOM / resep produksi|Daftar bahan dan kuantitas pemakaian|
|14|HPP|Biaya produksi per satuan jual|
|15|Harga jual|Harga jual per satuan jual|
|16|Estimasi pengerjaan|Durasi standar atau sesuai quotation|
|17|Status produk|Draft, aktif, nonaktif, atau perlu verifikasi|

---

## 7. Aturan MOQ dan Kelipatan Order

MOQ dan kelipatan order merupakan dua hal berbeda:

* **MOQ** adalah jumlah minimum yang dapat dipesan.
* **Kelipatan order** adalah interval jumlah pesanan setelah MOQ terpenuhi.

Contoh:

* MOQ 50 PCS, kelipatan 50 PCS: pesanan 50, 100, 150 PCS.
* MOQ 1.000 PCS, kelipatan 1.000 PCS: pesanan 1.000, 2.000, 3.000 PCS.
* Produk custom tanpa MOQ baku: jumlah minimum ditentukan melalui quotation.

Jangan otomatis menganggap MOQ sebagai kelipatan order. Keduanya harus memiliki field terpisah.

---

## 8. Aturan Perhitungan Harga dan HPP

1. Harga jual ditampilkan berdasarkan satuan jual produk.
2. HPP harus dihitung berdasarkan kebutuhan bahan, tenaga kerja langsung, proses produksi, finishing, dan biaya langsung lain yang relevan.
3. Untuk produk custom, HPP dapat berubah mengikuti ukuran, bahan, finishing, dan jumlah pesanan.
4. Harga per m² atau per meter tidak boleh langsung dianggap sebagai harga per PCS.
5. Produk SET harus menghitung seluruh komponen di dalam set.
6. Produk PROYEK harus memiliki rincian ruang lingkup dan biaya yang dapat ditelusuri.
7. Pembulatan harga dan toleransi sisa bahan harus memiliki kebijakan tersendiri.

---

## 9. Validasi Sebelum Produk Diaktifkan

Checklist pemeriksaan:

* [ ] Kode produk unik.
* [ ] Kategori dan subkategori benar.
* [ ] Satuan jual sudah ditetapkan.
* [ ] Satuan produksi sudah ditetapkan.
* [ ] Satuan pembelian bahan sudah ditetapkan.
* [ ] Konversi satuan telah diverifikasi.
* [ ] Ukuran dan varian lengkap.
* [ ] MOQ dan kelipatan order dibedakan.
* [ ] BOM dan kebutuhan bahan tersedia.
* [ ] HPP sudah dihitung.
* [ ] Harga jual sudah disetujui.
* [ ] Estimasi pengerjaan sudah ditetapkan.
* [ ] Contoh quotation/invoice sudah diuji.

Produk yang belum memenuhi persyaratan harus tetap berstatus **DRAFT** atau **PERLU VERIFIKASI**, bukan langsung diaktifkan.

---

## 10. Data yang Masih Perlu Dikonfirmasi Owner/Manajer

1. Daftar final seluruh SKU Printshop dan Workshop.
2. Ukuran standar dan varian aktual setiap produk.
3. MOQ final dan kelipatan order setiap SKU.
4. Satuan pembelian serta isi kemasan dari pemasok.
5. Kebijakan penjualan per PCS, SET, UNIT, LBR, atau PROYEK.
6. Standar konversi material.
7. BOM, HPP, dan harga jual yang telah disetujui.
8. Kebijakan toleransi waste/sisa bahan dan produk cacat.

---

## 11. Rekomendasi Standar Sistem

Gunakan struktur data terpisah untuk:

* **Master Produk:** identitas, kategori, varian, dan status.
* **Master Satuan:** daftar satuan resmi.
* **Konversi Satuan:** hubungan satuan pembelian, produksi, dan pemakaian.
* **BOM:** komposisi bahan per produk.
* **MOQ & Pricing:** minimum order, kelipatan, HPP, dan harga jual.
* **Quotation:** spesifikasi pesanan custom dan persetujuan harga.

**Keputusan yang disarankan:** jadikan dokumen ini sebagai draft Master Satuan DAD. Tetapkan sebagai standar operasional final setelah Owner menyetujui satuan, MOQ, ukuran, dan aturan konversi yang masih perlu dikonfirmasi.
