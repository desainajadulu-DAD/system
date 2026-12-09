package id.desainajadulu.core.data.katalog

import id.desainajadulu.core.data.HasilData
import java.math.BigInteger

/**
 * Kalkulator harga untuk repositori palsu (tahap frontend). Aturannya meniru yang wajib dipakai server TASK-021
 * (MST-07, MST-08, R14), termasuk teks pesan galatnya, agar layar bisa dicoba dengan masukan apa pun sebelum
 * server ada. Di tahap backend, hitungan sesungguhnya selalu dari server; berkas ini hanya untuk data contoh.
 *
 * Semua hitungan memakai bilangan bulat: luas dalam cm², uang dalam rupiah, dan pembulatan dilakukan sekali
 * pada total (bukan per lembar) dengan nilai sementara "ke rupiah terdekat" sampai keputusan N4.
 */
object KalkulatorHargaContoh {
    /** Nilai sementara keputusan N4, ditandai jelas sebagai sementara. */
    val PEMBULATAN_SEMENTARA = Pembulatan(AturanPembulatan.KE_RUPIAH_TERDEKAT, sementara = true)

    private val CM2_PER_M2: BigInteger = BigInteger.valueOf(10_000)
    private val DUA: BigInteger = BigInteger.valueOf(2)
    private val BATAS_LONG: BigInteger = BigInteger.valueOf(Long.MAX_VALUE)

    private const val STATUS_VALIDASI = 400
    private const val STATUS_TIDAK_DITEMUKAN = 404
    private const val STATUS_PENAWARAN = 409

    fun hitung(daftar: List<Produk>, permintaan: PermintaanHitungHarga): HasilData<ResponsHitungHarga> {
        val produk = daftar.firstOrNull { p -> p.varian.any { it.id == permintaan.varianId } }
        val varian = produk?.varian?.first { it.id == permintaan.varianId }
        return when {
            produk == null || varian == null ->
                HasilData.Galat(STATUS_TIDAK_DITEMUKAN, "TIDAK_DITEMUKAN", "Produk atau varian tidak ditemukan.")
            permintaan.jumlah < 1 -> galatValidasi("Jumlah minimal 1.")
            else -> hitungVarian(produk, varian, permintaan)
        }
    }

    private fun hitungVarian(
        produk: Produk,
        varian: Varian,
        permintaan: PermintaanHitungHarga
    ): HasilData<ResponsHitungHarga> {
        val nama = "${produk.nama} (${varian.nama})"
        val satuan = produk.satuanJual
        val jumlah = permintaan.jumlah
        val harga = varian.harga
        val ukuran = permintaan.ukuran.takeIf { harga?.metode == MetodeHarga.PER_M2 }
        val tingkat = harga?.tingkat?.firstOrNull { it.mencakup(jumlah) }
        val moq = varian.moq
        val kelipatan = varian.kelipatan
        return when {
            harga == null -> galatPenawaran("$nama belum punya harga resmi. Harga dibuat lewat penawaran.")
            harga.metode == MetodeHarga.PER_M2 && ukuran == null ->
                galatValidasi("Isi lebar dan tinggi (cm) untuk ${produk.nama}.")
            moq != null && jumlah < moq ->
                HasilData.Galat(STATUS_VALIDASI, "JUMLAH_DI_BAWAH_MOQ", "Jumlah minimal $nama adalah $moq $satuan.")
            kelipatan != null && (jumlah - (moq ?: 0)) % kelipatan != 0 ->
                HasilData.Galat(
                    STATUS_VALIDASI,
                    "JUMLAH_BUKAN_KELIPATAN",
                    "Jumlah $nama harus ${moq ?: 0} $satuan ditambah kelipatan $kelipatan $satuan."
                )
            tingkat == null ->
                galatPenawaran("Belum ada harga resmi $nama untuk $jumlah $satuan. Harga dibuat lewat penawaran.")
            else -> hasil(produk, varian, harga.metode, permintaan.copy(ukuran = ukuran), tingkat.hargaRp)
        }
    }

    private fun hasil(
        produk: Produk,
        varian: Varian,
        metode: MetodeHarga,
        permintaan: PermintaanHitungHarga,
        hargaSatuanRp: Long
    ): HasilData<ResponsHitungHarga> {
        val luasCm2 = permintaan.ukuran?.let { it.lebarCm.toLong() * it.tinggiCm.toLong() }
        val dasar = BigInteger.valueOf(hargaSatuanRp) * BigInteger.valueOf(permintaan.jumlah.toLong())
        val total = if (luasCm2 == null) dasar else bagiBulatTerdekat(dasar * BigInteger.valueOf(luasCm2), CM2_PER_M2)
        if (total > BATAS_LONG) return galatValidasi("Hasil hitungan terlalu besar. Periksa ukuran dan jumlah.")
        val hitungan =
            Hitungan(
                produkId = produk.id,
                varianId = varian.id,
                metode = metode,
                jumlah = permintaan.jumlah,
                satuan = produk.satuanJual,
                ukuran = permintaan.ukuran,
                luasCm2 = luasCm2,
                hargaSatuanRp = hargaSatuanRp,
                totalRp = total.toLong(),
                pembulatan = PEMBULATAN_SEMENTARA
            )
        return HasilData.Berhasil(ResponsHitungHarga(hitungan))
    }

    /** Pembagian bilangan bulat positif dengan pembulatan setengah ke atas. */
    private fun bagiBulatTerdekat(pembilang: BigInteger, penyebut: BigInteger): BigInteger {
        val (hasilBagi, sisa) = pembilang.divideAndRemainder(penyebut)
        return if (sisa * DUA >= penyebut) hasilBagi + BigInteger.ONE else hasilBagi
    }

    private fun galatValidasi(pesan: String) = HasilData.Galat(STATUS_VALIDASI, "VALIDASI_GAGAL", pesan)

    private fun galatPenawaran(pesan: String) = HasilData.Galat(STATUS_PENAWARAN, "HARGA_LEWAT_PENAWARAN", pesan)
}
