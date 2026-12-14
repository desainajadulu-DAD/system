package id.desainajadulu.fitur.kasir.model

/**
 * Produk yang boleh dijual di kasir (KSR-02): satu baris = satu varian siap jual.
 * Uang selalu bilangan bulat rupiah (`Long`), tidak pernah pecahan (CLAUDE.md bagian 6).
 *
 * @property moq jumlah minimal pembelian (MOQ) dalam [satuan]; keranjang menolak bayar bila kurang.
 * @property kelipatan kelipatan jumlah sesudah MOQ (`02-master-satuan.md` bagian 7); `null` berarti bebas. Tidak
 *   disimpan di draf HP, jadi draf yang dipulihkan diperiksa ulang oleh server saat dibayar.
 * @property wajibCatatan baris produk ini tidak bisa dibayar sebelum catatannya terisi (TASK-115), misalnya stempel.
 * @property perluDikerjakan pesanan berisi produk ini masuk antrean dikerjakan → diperiksa → siap diambil
 *   (TASK-116, keputusan N42). Tidak disimpan di draf HP; server tetap menentukannya dari master produk.
 */
data class ProdukKasir(
    val kode: String,
    val nama: String,
    val varian: String,
    val kategori: String,
    val satuan: String,
    val hargaRp: Long,
    val moq: Int = 1,
    val kelipatan: Int? = null,
    val wajibCatatan: Boolean = false,
    val perluDikerjakan: Boolean = false
) {
    init {
        require(hargaRp >= 0) { "Harga tidak boleh negatif" }
        require(moq >= 1) { "MOQ minimal 1" }
        require(kelipatan == null || kelipatan >= 1) { "Kelipatan minimal 1" }
    }

    /** Langkah tombol tambah dan kurang. */
    val langkah: Int get() = kelipatan ?: 1
}

/**
 * Satu baris keranjang. Menyimpan salinan produk saat ditambahkan (snapshot harga, CLAUDE.md bagian 6).
 *
 * @property catatan catatan pesanan baris ini (TASK-115), misalnya teks stempel; `null` bila tidak ada.
 */
data class BarisKeranjang(val produk: ProdukKasir, val jumlah: Int, val catatan: String? = null) {
    val subtotalRp: Long get() = produk.hargaRp * jumlah

    /** `true` bila jumlah belum mencapai MOQ. */
    val kurangDariMoq: Boolean get() = jumlah < produk.moq

    /** `true` bila jumlah sesudah MOQ bukan kelipatan yang diminta. */
    val bukanKelipatan: Boolean get() = !kurangDariMoq && (jumlah - produk.moq) % produk.langkah != 0

    val tidakSah: Boolean get() = kurangDariMoq || bukanKelipatan

    /** `true` bila produk wajib catatan dan catatannya belum diisi. */
    val butuhCatatan: Boolean get() = produk.wajibCatatan && catatan == null

    companion object {
        /** Panjang catatan maksimal, sama dengan kontrak server. */
        const val PANJANG_CATATAN_MAKS = 500
    }
}

/**
 * Keranjang kasir yang tidak bisa diubah langsung (immutable): setiap perubahan menghasilkan keranjang baru,
 * sehingga aman disimpan di `StateFlow` dan mudah dites.
 */
data class Keranjang(val baris: List<BarisKeranjang> = emptyList()) {
    /** `true` bila ada barang yang harus dikerjakan dulu sebelum diserahkan (TASK-116). */
    val perluDikerjakan: Boolean get() = baris.any { it.produk.perluDikerjakan }

    val totalRp: Long get() = baris.sumOf { it.subtotalRp }
    val jumlahBarang: Int get() = baris.sumOf { it.jumlah }
    val kosong: Boolean get() = baris.isEmpty()

    /** Bisa dibayar bila tidak kosong, semua baris memenuhi MOQ dan kelipatannya, dan catatan wajib terisi. */
    val siapDibayar: Boolean get() = !kosong && baris.none { it.tidakSah || it.butuhCatatan }

    /** Baris pertama yang masih butuh catatan, untuk alasan tombol bayar nonaktif. */
    val belumBercatatan: BarisKeranjang? get() = baris.firstOrNull { it.butuhCatatan }

    fun jumlahDari(kode: String): Int = baris.firstOrNull { it.produk.kode == kode }?.jumlah ?: 0

    /** Menambah satu langkah. Produk baru langsung masuk sebanyak MOQ-nya agar tidak perlu diketuk berkali-kali. */
    fun tambah(produk: ProdukKasir): Keranjang {
        val ada = baris.any { it.produk.kode == produk.kode }
        return if (ada) {
            ubahJumlah(produk.kode, jumlahDari(produk.kode) + produk.langkah)
        } else {
            copy(baris = baris + BarisKeranjang(produk, produk.moq))
        }
    }

    /** Mengganti jumlah; jumlah 0 atau kurang menghapus baris. */
    fun ubahJumlah(kode: String, jumlah: Int): Keranjang = if (jumlah <= 0) {
        hapus(kode)
    } else {
        copy(baris = baris.map { if (it.produk.kode == kode) it.copy(jumlah = jumlah) else it })
    }

    /** Mengganti catatan baris; teks kosong menghapus catatan, spasi di awal dan akhir dibuang. */
    fun ubahCatatan(kode: String, catatan: String?): Keranjang {
        val bersih = catatan?.trim()?.take(BarisKeranjang.PANJANG_CATATAN_MAKS)?.ifEmpty { null }
        return copy(baris = baris.map { if (it.produk.kode == kode) it.copy(catatan = bersih) else it })
    }

    fun hapus(kode: String): Keranjang = copy(baris = baris.filterNot { it.produk.kode == kode })
}

/** Cara bayar di kasir. Non-tunai dicatat menunggu verifikasi mutasi (`docs/alur-pembayaran.md`). */
enum class MetodeBayar { TUNAI, QRIS, TRANSFER }

object HitungBayar {
    private const val PECAHAN_BULAT = 50_000L

    /** Kembalian tunai; `null` bila uang diterima kurang dari total atau belum diisi. */
    fun kembalian(totalRp: Long, diterimaRp: Long?): Long? = diterimaRp?.takeIf { it >= totalRp }?.let { it - totalRp }

    /**
     * Saran nominal uang diterima untuk tombol cepat: uang pas, lalu pembulatan ke atas kelipatan
     * Rp 50.000 dan Rp 100.000. Ini perhitungan, bukan angka bisnis.
     */
    fun saranNominal(totalRp: Long): List<Long> {
        if (totalRp <= 0) return emptyList()
        val keAtas50 = bulatkanKeAtas(totalRp, PECAHAN_BULAT)
        val keAtas100 = bulatkanKeAtas(totalRp, PECAHAN_BULAT * 2)
        return listOf(totalRp, keAtas50, keAtas100).distinct()
    }

    private fun bulatkanKeAtas(nilai: Long, kelipatan: Long): Long = ((nilai + kelipatan - 1) / kelipatan) * kelipatan
}
