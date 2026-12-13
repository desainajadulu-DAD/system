package id.desainajadulu.core.data.katalog

import java.math.BigInteger

/**
 * Salinan Kotlin dari kalkulator harga server `server/src/modul/master/kalkulator.ts` (TASK-021; F-020;
 * MST-07, MST-08, R14). Hasilnya wajib sama dengan server: tes `KalkulatorHargaTest` memakai tabel contoh
 * yang sama dengan `kalkulator.test.ts`. Bila rumus server berubah, berkas ini ikut diubah.
 *
 * - Satuan jual `M2`: luas dalam cm² bilangan bulat, total = harga per m² × luas cm² ÷ 10.000, dibulatkan sekali
 *   di akhir. Rentang harga dipilih dari luas dibulatkan ke atas ke m² penuh.
 * - Satuan lain: jumlah × harga satuan pada rentang jumlahnya.
 * - Di bawah MOQ atau tidak sesuai kelipatan sesudah MOQ ditolak; tanpa harga disetujui: harga lewat penawaran.
 */

/** Aturan pembulatan SEMENTARA, sama dengan server, menunggu keputusan Owner N4. */
const val PEMBULATAN_HARGA_SEMENTARA = "RUPIAH_TERDEKAT_SEMENTARA_N4"

private const val CM2_PER_M2 = 10_000L

/** Batas angka aman JavaScript (2^53 − 1); dipakai agar batas Android sama dengan server. */
private const val ANGKA_AMAN_MAKS = 9_007_199_254_740_991L

sealed interface MasukanKalkulator {
    val idVarian: String

    data class Luas(override val idVarian: String, val lebarCm: Long, val tinggiCm: Long, val jumlah: Long) :
        MasukanKalkulator

    data class Jumlah(override val idVarian: String, val jumlah: Long) : MasukanKalkulator
}

enum class AlasanDitolak {
    HARGA_LEWAT_PENAWARAN,
    VARIAN_TIDAK_AKTIF,
    CARA_TIDAK_SESUAI,
    ANGKA_TIDAK_SAH,
    DI_BAWAH_MOQ,
    BUKAN_KELIPATAN,
    DI_LUAR_RENTANG
}

sealed interface HasilKalkulator {
    data class Berhasil(
        /** Total rupiah bulat sesudah pembulatan. */
        val totalRp: Long,
        /** Harga per satuan jual pada rentang yang dipakai. */
        val hargaSatuanRp: Long,
        /** Untuk [MasukanKalkulator.Luas]: luas total dalam cm²; untuk [MasukanKalkulator.Jumlah]: jumlah. */
        val kuantitas: Long,
        val pembulatan: String = PEMBULATAN_HARGA_SEMENTARA
    ) : HasilKalkulator

    data class Ditolak(val alasan: AlasanDitolak, val pesan: String) : HasilKalkulator
}

/** Satuan jual produk dihitung dari ukuran (lebar × tinggi), bukan dari jumlah. */
fun Produk.dihitungDariLuas(): Boolean = satuanJual == SATUAN_PER_LUAS

fun hitungHarga(produk: Produk, berlaku: UsulanHarga?, masukan: MasukanKalkulator): HasilKalkulator {
    val varian = produk.varian.firstOrNull { it.id == masukan.idVarian }
    val perLuas = produk.dihitungDariLuas()
    val masukanLuas = masukan is MasukanKalkulator.Luas
    return when {
        berlaku == null -> ditolak(
            AlasanDitolak.HARGA_LEWAT_PENAWARAN,
            "Produk ini belum punya harga resmi. Harga lewat penawaran."
        )
        varian == null || !varian.aktif -> ditolak(
            AlasanDitolak.VARIAN_TIDAK_AKTIF,
            "Varian tidak ada atau tidak aktif."
        )
        perLuas != masukanLuas -> ditolak(
            AlasanDitolak.CARA_TIDAK_SESUAI,
            if (perLuas) {
                "Produk ini dihitung dari ukuran (lebar × tinggi)."
            } else {
                "Produk ini dihitung dari jumlah, bukan ukuran."
            }
        )
        !angkaSah(
            masukan
        ) -> ditolak(AlasanDitolak.ANGKA_TIDAK_SAH, "Ukuran dan jumlah harus bilangan bulat lebih dari 0.")
        else -> hitungSah(produk, varian, berlaku, masukan)
    }
}

private fun ditolak(alasan: AlasanDitolak, pesan: String) = HasilKalkulator.Ditolak(alasan, pesan)

private fun angkaSah(masukan: MasukanKalkulator): Boolean {
    val angka = when (masukan) {
        is MasukanKalkulator.Luas -> listOf(masukan.lebarCm, masukan.tinggiCm, masukan.jumlah)
        is MasukanKalkulator.Jumlah -> listOf(masukan.jumlah)
    }
    return angka.all { it in 1..ANGKA_AMAN_MAKS }
}

private fun luasCm2(masukan: MasukanKalkulator): BigInteger = when (masukan) {
    is MasukanKalkulator.Luas ->
        BigInteger.valueOf(masukan.lebarCm) * BigInteger.valueOf(masukan.tinggiCm) * BigInteger.valueOf(masukan.jumlah)
    is MasukanKalkulator.Jumlah -> BigInteger.ZERO
}

/** Kuantitas dalam satuan jual untuk MOQ, kelipatan, dan pemilihan rentang. */
private fun kuantitasJual(masukan: MasukanKalkulator, luas: BigInteger): BigInteger = when (masukan) {
    is MasukanKalkulator.Luas -> {
        val m2 = BigInteger.valueOf(CM2_PER_M2)
        (luas + m2 - BigInteger.ONE) / m2
    }
    is MasukanKalkulator.Jumlah -> BigInteger.valueOf(masukan.jumlah)
}

private fun hitungSah(
    produk: Produk,
    varian: VarianProduk,
    berlaku: UsulanHarga,
    masukan: MasukanKalkulator
): HasilKalkulator {
    val luas = luasCm2(masukan)
    val kuantitas = kuantitasJual(masukan, luas)
    val moq = BigInteger.valueOf((varian.moq ?: 1).toLong())
    val kelipatan = varian.kelipatan?.let { BigInteger.valueOf(it.toLong()) }
    val tingkat = berlaku.tingkat.firstOrNull {
        it.idVarian == varian.id &&
            BigInteger.valueOf(it.jumlahMin.toLong()) <= kuantitas &&
            (it.jumlahMaks == null || kuantitas <= BigInteger.valueOf(it.jumlahMaks.toLong()))
    }
    return when {
        kuantitas < moq -> ditolak(
            AlasanDitolak.DI_BAWAH_MOQ,
            "Jumlah minimal pesanan $moq ${produk.satuanJual.orEmpty()}".trim() + "."
        )
        masukan is MasukanKalkulator.Jumlah && kelipatan != null && (kuantitas - moq).mod(kelipatan).signum() != 0 ->
            ditolak(AlasanDitolak.BUKAN_KELIPATAN, "Jumlah sesudah $moq harus kelipatan $kelipatan.")
        tingkat == null -> ditolak(
            AlasanDitolak.DI_LUAR_RENTANG,
            "Jumlah ini di luar daftar harga. Harga lewat penawaran."
        )
        else -> totalDari(tingkat, masukan, luas)
    }
}

private fun totalDari(tingkat: TingkatHarga, masukan: MasukanKalkulator, luas: BigInteger): HasilKalkulator {
    val harga = BigInteger.valueOf(tingkat.hargaRp)
    val total = when (masukan) {
        is MasukanKalkulator.Luas -> bagiBulatkan(harga * luas, BigInteger.valueOf(CM2_PER_M2))
        is MasukanKalkulator.Jumlah -> harga * BigInteger.valueOf(masukan.jumlah)
    }
    if (total > BigInteger.valueOf(ANGKA_AMAN_MAKS) || luas > BigInteger.valueOf(ANGKA_AMAN_MAKS)) {
        return ditolak(AlasanDitolak.ANGKA_TIDAK_SAH, "Jumlah terlalu besar untuk dihitung.")
    }
    val kuantitas = when (masukan) {
        is MasukanKalkulator.Luas -> luas.toLong()
        is MasukanKalkulator.Jumlah -> masukan.jumlah
    }
    return HasilKalkulator.Berhasil(totalRp = total.toLong(), hargaSatuanRp = tingkat.hargaRp, kuantitas = kuantitas)
}

/** Pembagian bilangan bulat dengan pembulatan ke terdekat, setengah ke atas (N4 sementara). */
private fun bagiBulatkan(pembilang: BigInteger, penyebut: BigInteger): BigInteger {
    val dua = BigInteger.valueOf(2)
    return (pembilang * dua + penyebut) / (penyebut * dua)
}
