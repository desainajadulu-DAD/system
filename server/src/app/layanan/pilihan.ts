/** Spesifikasi dari katalog desainajadulu.com terdahulu, untuk panduan konsultasi.
 * Harga transaksi dan aturan toko tetap dari katalog master. */
export interface Layanan {
  id: string;
  nama: string;
  panduan: string;
  acuan?: string;
}
export const daftar: Record<string, Layanan[]> = {
  workshop: [
    {
      id: "desain-3d",
      nama: "Desain 3D interior & eksterior",
      panduan:
        "Siapkan denah, foto ruang dan ukuran bukaan. Bahas tata letak serta sudut pandang render sebelum membuat gambar kerja.",
      acuan: "3–7 hari kerja",
    },
    {
      id: "gerobak",
      nama: "Gerobak custom",
      panduan:
        "Ukur jalur masuk dan peralatan di atas meja. Rangka besi hollow dapat dipadukan dengan kayu atau MDF berlapis HPL.",
      acuan: "2–3 minggu",
    },
    {
      id: "container",
      nama: "Container booth",
      panduan:
        "Tentukan posisi pintu, jalur listrik, air dan area antrean. Pilihan ukuran meliputi 10, 20 dan 40 kaki.",
      acuan: "4–6 minggu",
    },
    {
      id: "furnitur",
      nama: "Furnitur kafe & bar",
      panduan:
        "Sesuaikan tinggi meja, kursi dan meja bar dengan ruang gerak tim. Diskusikan pilihan kayu, besi atau MDF berlapis HPL.",
      acuan: "2–4 minggu",
    },
    {
      id: "neon-box",
      nama: "Signage & neon box",
      panduan:
        "Kirim foto lokasi dari arah jalan dan jarak pandang pelanggan. Pilih huruf timbul atau papan akrilik dengan lampu LED dari depan atau belakang.",
    },
    {
      id: "interior",
      nama: "Penataan interior kafe",
      panduan:
        "Tentukan bagian yang dikerjakan, mulai dari meja layanan, dinding dan lantai hingga plafon serta pencahayaan.",
      acuan: "3–8 minggu",
    },
  ],
  printshop: [
    {
      id: "paper-bag",
      nama: "Paper bag custom",
      panduan:
        "Ukur panjang, lebar dan tinggi produk. Pertimbangkan berat isi saat memilih pegangan, kertas kraft atau karton.",
      acuan: "Mulai 50 buah",
    },
    {
      id: "tote-bag",
      nama: "Tote bag sablon",
      panduan:
        "Pilih blacu, kanvas atau drill. Sesuaikan panjang tali dan area cetak dengan cara tas dibawa.",
      acuan: "Mulai 24 buah",
    },
    {
      id: "paper-cup",
      nama: "Paper cup custom",
      panduan:
        "Sebutkan volume minuman, panas atau dingin, dan jenis tutup. Pilih dinding tunggal atau ganda.",
      acuan: "Mulai 1.000 buah",
    },
    {
      id: "kaos",
      nama: "Sablon kaos & hoodie",
      panduan: "Siapkan jumlah per ukuran, warna kain, serta letak cetak depan dan belakang.",
      acuan: "Mulai 6 buah untuk DTF atau 12 untuk sablon",
    },
    {
      id: "id-card",
      nama: "ID card & lanyard",
      panduan:
        "Pilih kartu PVC atau kertas dan jenis tali. Untuk konsultasi, cukup gunakan contoh desain tanpa data pribadi.",
      acuan: "Mulai 1 kartu instan atau 50 untuk cetak massal",
    },
    {
      id: "stempel",
      nama: "Stempel custom",
      panduan: "Pilih stempel flash, otomatis atau kayu. Kirim ukuran cap, teks, logo dan warna tinta.",
      acuan: "1–2 hari kerja",
    },
    {
      id: "nota",
      nama: "Nota, invoice & kuitansi",
      panduan:
        "Tentukan ukuran, nomor urut, kolom transaksi dan jumlah rangkap. Kertas NCR tersedia dalam pilihan dua atau tiga lapis.",
      acuan: "Mulai 10 buku, 50 lembar per buku",
    },
    {
      id: "kemasan",
      nama: "Kemasan produk",
      panduan:
        "Bandingkan kemasan berdiri, dus dan selongsong. Sesuaikan bahan dengan isi, berat dan cara penyimpanan.",
      acuan: "Minimum 100–500 buah sesuai jenis",
    },
    {
      id: "brosur",
      nama: "Menu, brosur & flyer",
      panduan:
        "Tentukan ukuran terbuka dan setelah dilipat. Untuk menu yang sering dipegang, diskusikan laminasi.",
      acuan: "Mulai 100 lembar",
    },
    {
      id: "stiker",
      nama: "Stiker & label",
      panduan:
        "Sebutkan permukaan yang ditempeli, paparan air dan bentuk potongan. Pilihan bahan termasuk vinil, kromo dan transparan.",
      acuan: "Mulai 1 lembar A3",
    },
    {
      id: "undangan",
      nama: "Undangan pernikahan & acara",
      panduan:
        "Pilih kertas, model lipatan, amplop dan detail seperti cetak timbul. Pastikan nama, lokasi dan tanggal sudah benar.",
      acuan: "Mulai 50 buah",
    },
    {
      id: "banner",
      nama: "Banner, spanduk & roll-up",
      panduan:
        "Kirim ukuran bidang, lokasi dalam atau luar ruang dan jenis penyangga. Bahas bahan flexi, vinil atau kain.",
      acuan: "1–3 hari kerja",
    },
  ],
  "aplikasi-custom": [
    {
      id: "kasir",
      nama: "Kasir Android",
      panduan: "Petakan varian produk, cara menerima pembayaran dan perangkat yang digunakan di meja kasir.",
    },
    {
      id: "website",
      nama: "Website & toko online",
      panduan:
        "Pilih produk yang bisa langsung dipesan dan produk yang perlu penawaran. Tentukan informasi yang perlu dikirim ke tim penjualan.",
    },
    {
      id: "office",
      nama: "Office & produksi",
      panduan:
        "Jelaskan alur dari pesanan masuk sampai serah terima. Tentukan hak akses dan laporan yang dibutuhkan tiap tim.",
    },
  ],
};
export const divisi = [
  { slug: "workshop", nama: "Workshop" },
  { slug: "printshop", nama: "Printshop" },
  { slug: "aplikasi-custom", nama: "Digital Technology" },
];
