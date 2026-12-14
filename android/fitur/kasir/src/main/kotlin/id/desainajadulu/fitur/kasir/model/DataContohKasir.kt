package id.desainajadulu.fitur.kasir.model

/**
 * Data contoh layar kasir (tahap Frontend, TASK-071a).
 *
 * PERHATIAN: harga dan MOQ di sini **hanya contoh tampilan**, bukan harga resmi DAD. Harga resmi berasal dari
 * Owner lewat master produk (TASK-020, TASK-021) dan menunggu keputusan A8. Layar menampilkan label
 * "Data contoh" selama data ini dipakai.
 */
object DataContohKasir {
    const val KATEGORI_SEMUA = SaringProduk.SEMUA

    val produk: List<ProdukKasir> =
        listOf(
            ProdukKasir(
                "CTH-STP-01",
                "Stempel Flash",
                "Persegi 3×5 cm",
                "Stempel",
                "pcs",
                75_000,
                wajibCatatan = true,
                perluDikerjakan = true
            ),
            ProdukKasir(
                "CTH-STP-02",
                "Stempel Flash",
                "Bulat Ø 4 cm",
                "Stempel",
                "pcs",
                85_000,
                wajibCatatan = true,
                perluDikerjakan = true
            ),
            ProdukKasir(
                "CTH-STP-03",
                "Stempel Otomatis",
                "Persegi 4×6 cm",
                "Stempel",
                "pcs",
                120_000,
                wajibCatatan = true,
                perluDikerjakan = true
            ),
            ProdukKasir(
                "CTH-IDC-01",
                "ID Card Instan",
                "PVC 0,76 mm, 1 sisi",
                "ID Card",
                "pcs",
                15_000,
                perluDikerjakan = true
            ),
            ProdukKasir(
                "CTH-IDC-02",
                "ID Card Instan",
                "PVC 0,76 mm, 2 sisi",
                "ID Card",
                "pcs",
                20_000,
                perluDikerjakan = true
            ),
            ProdukKasir("CTH-LNY-01", "Lanyard", "Tali polos 2 cm", "ID Card", "pcs", 10_000),
            ProdukKasir("CTH-STK-01", "Stiker Vinyl", "A3, potong kiss-cut", "Stiker", "lembar", 25_000),
            ProdukKasir("CTH-STK-02", "Stiker Chromo", "A3, tanpa potong", "Stiker", "lembar", 12_000, moq = 2),
            ProdukKasir("CTH-STK-03", "Stiker Transparan", "A3, potong kiss-cut", "Stiker", "lembar", 30_000),
            ProdukKasir("CTH-CTK-01", "Cetak Dokumen", "A4 warna", "Cetak", "lembar", 2_000, moq = 5),
            ProdukKasir("CTH-CTK-02", "Kartu Nama", "Art carton 260 gsm", "Cetak", "kotak", 45_000)
        )

    val kategori: List<String> = SaringProduk.kategori(produk)

    fun saring(kategori: String, kata: String): List<ProdukKasir> = SaringProduk.saring(produk, kategori, kata)
}
