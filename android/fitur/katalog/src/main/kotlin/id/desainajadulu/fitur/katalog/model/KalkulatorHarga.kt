package id.desainajadulu.fitur.katalog.model

import id.desainajadulu.core.data.katalog.ProdukKatalog
import id.desainajadulu.core.data.katalog.VarianProdukKatalog

/** Jenis penolakan kalkulator agar UI dapat menampilkan pesan terlokalisasi atau dari aturan bisnis. */
enum class JenisGalatKalkulator {
    HARGA_PENAWARAN,
    UKURAN_TIDAK_VALID,
    JUMLAH_TIDAK_VALID,
    DI_BAWAH_MOQ,
    BUKAN_KELIPATAN
}

sealed interface HasilKalkulator {
    data class Berhasil(
        val hargaSatuanRp: Long,
        val totalRp: Long,
        val luasM2PerUnit: String?,
        val aturanPembulatan: String
    ) : HasilKalkulator

    data class Gagal(val jenis: JenisGalatKalkulator, val pesan: String) : HasilKalkulator
}

/**
 * Kalkulator harga murni tanpa jaringan dan tanpa floating point (MST-07, MST-08).
 * Hasil perhitungan harus sama persis dengan kontrak server (`TASK-021`).
 */
object KalkulatorHarga {
    private const val CM2_PER_M2 = 10_000L
    private const val SETENGAH_M2_CM2 = 5_000L
    private const val PERSERATUS_PEMBULATAN = 50L
    private const val SKALA_DESIMAL = 100L
    private const val ATURAN_PEMBULATAN_SEMENTARA = "Ke rupiah terdekat (sementara, menunggu keputusan N4)"

    fun hitung(
        produk: ProdukKatalog,
        varian: VarianProdukKatalog,
        jumlah: Int,
        panjangCm: Int?,
        lebarCm: Int?
    ): HasilKalkulator = when {
        !produk.punyaHargaResmi || !varian.punyaHargaResmi || produk.caraHitung == "PENAWARAN" -> {
            HasilKalkulator.Gagal(
                JenisGalatKalkulator.HARGA_PENAWARAN,
                "Produk ini belum memiliki harga resmi; harga lewat penawaran."
            )
        }
        jumlah < 1 -> {
            HasilKalkulator.Gagal(
                JenisGalatKalkulator.JUMLAH_TIDAK_VALID,
                "Jumlah wajib minimal 1 ${produk.satuanJual.lowercase()}."
            )
        }
        jumlah < produk.moq -> {
            HasilKalkulator.Gagal(
                JenisGalatKalkulator.DI_BAWAH_MOQ,
                "Jumlah di bawah minimal order (MOQ ${produk.moq} ${produk.satuanJual.lowercase()})."
            )
        }
        produk.kelipatanOrder > 1 && jumlah % produk.kelipatanOrder != 0 -> {
            HasilKalkulator.Gagal(
                JenisGalatKalkulator.BUKAN_KELIPATAN,
                "Jumlah harus kelipatan ${produk.kelipatanOrder} ${produk.satuanJual.lowercase()}."
            )
        }
        produk.caraHitung == "LUAS_M2" -> hitungLuas(varian, jumlah, panjangCm, lebarCm)
        else -> hitungJumlah(varian, jumlah)
    }

    private fun hitungLuas(varian: VarianProdukKatalog, jumlah: Int, panjangCm: Int?, lebarCm: Int?): HasilKalkulator {
        val panjang = panjangCm ?: 0
        val lebar = lebarCm ?: 0
        val hargaPerM2 = varian.hargaSatuanRp
        return when {
            panjang <= 0 || lebar <= 0 -> {
                HasilKalkulator.Gagal(
                    JenisGalatKalkulator.UKURAN_TIDAK_VALID,
                    "Panjang dan lebar dalam cm wajib diisi dan lebih dari 0."
                )
            }
            hargaPerM2 == null -> {
                HasilKalkulator.Gagal(
                    JenisGalatKalkulator.HARGA_PENAWARAN,
                    "Varian ini belum memiliki harga resmi; harga lewat penawaran."
                )
            }
            else -> {
                val luasCm2 = panjang.toLong() * lebar.toLong()
                val totalRp = (luasCm2 * jumlah.toLong() * hargaPerM2 + SETENGAH_M2_CM2) / CM2_PER_M2
                HasilKalkulator.Berhasil(
                    hargaSatuanRp = hargaPerM2,
                    totalRp = totalRp,
                    luasM2PerUnit = formatLuasM2(luasCm2),
                    aturanPembulatan = ATURAN_PEMBULATAN_SEMENTARA
                )
            }
        }
    }

    private fun hitungJumlah(varian: VarianProdukKatalog, jumlah: Int): HasilKalkulator {
        val tingkatCocok = varian.tingkatHarga.firstOrNull { tingkat ->
            jumlah >= tingkat.minJumlah && (tingkat.maxJumlah == null || jumlah <= tingkat.maxJumlah!!)
        }
        val hargaSatuanRp = tingkatCocok?.hargaSatuanRp ?: varian.hargaSatuanRp
        return if (hargaSatuanRp == null) {
            HasilKalkulator.Gagal(
                JenisGalatKalkulator.HARGA_PENAWARAN,
                "Varian ini belum memiliki harga resmi; harga lewat penawaran."
            )
        } else {
            HasilKalkulator.Berhasil(
                hargaSatuanRp = hargaSatuanRp,
                totalRp = hargaSatuanRp * jumlah.toLong(),
                luasM2PerUnit = null,
                aturanPembulatan = ATURAN_PEMBULATAN_SEMENTARA
            )
        }
    }

    /** Format luas cm² ke teks m² dua desimal memakai aritmetika bilangan bulat. */
    private fun formatLuasM2(luasCm2: Long): String {
        val perseratusM2 = (luasCm2 + PERSERATUS_PEMBULATAN) / SKALA_DESIMAL
        val utuh = perseratusM2 / SKALA_DESIMAL
        val desimal = (perseratusM2 % SKALA_DESIMAL).toString().padStart(2, '0')
        return "$utuh,$desimal m²"
    }
}
