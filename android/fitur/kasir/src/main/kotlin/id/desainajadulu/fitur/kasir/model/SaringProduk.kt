package id.desainajadulu.fitur.kasir.model

/** Saringan daftar produk kasir per kategori dan kata cari, untuk data contoh maupun produk resmi dari server. */
object SaringProduk {
    const val SEMUA = "Semua"

    /** "Semua" lalu kategori sesuai urutan kemunculan. */
    fun kategori(produk: List<ProdukKasir>): List<String> = listOf(SEMUA) + produk.map { it.kategori }.distinct()

    fun saring(produk: List<ProdukKasir>, kategori: String, kata: String): List<ProdukKasir> {
        val kataRapi = kata.trim()
        return produk.filter { item ->
            (kategori == SEMUA || item.kategori == kategori) &&
                (
                    kataRapi.isEmpty() ||
                        item.nama.contains(kataRapi, ignoreCase = true) ||
                        item.varian.contains(kataRapi, ignoreCase = true)
                    )
        }
    }
}
