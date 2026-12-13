package id.desainajadulu.core.data.katalog

import id.desainajadulu.core.data.HasilData
import id.desainajadulu.core.data.contoh.PembacaContoh

/**
 * Repositori palsu dari data contoh kontrak master. Kontrak hanya punya satu contoh detail (P04), jadi detail
 * produk lain dibentuk dari daftar: checklist kosong dan tanpa harga berlaku (harga lewat penawaran).
 *
 * Agar kalkulator bisa ditinjau tanpa server, usulan contoh yang sudah disetujui dari kontrak
 * (`master/keputusan-berhasil.json`, bertanda "CONTOH BENTUK API, bukan harga asli DAD") dipakai sebagai harga
 * berlaku produknya. Tidak ada harga yang dikarang di sini (keputusan N36).
 *
 * [skenario] mengunci jawaban galat per endpoint, misalnya `mapOf("daftarProdukMaster" to "akses-ditolak")`.
 */
class FakeKatalogRepository(
    private val pembaca: PembacaContoh = PembacaContoh(),
    private val skenario: Map<String, String> = emptyMap()
) : KatalogRepository {
    private val hargaContoh: UsulanHarga by lazy {
        berhasil(pembaca.jawab(MODUL, KEPUTUSAN, null, ResponsUsulanHarga.serializer())).usulan
    }

    override suspend fun daftar(): HasilData<ResponsDaftarProduk> {
        skenario[DAFTAR]?.let { return pembaca.jawab(MODUL, DAFTAR, it, ResponsDaftarProduk.serializer()) }
        val asli = berhasil(pembaca.jawab(MODUL, DAFTAR, null, ResponsDaftarProduk.serializer()))
        val produk = asli.produk.map {
            if (it.produk.kode == hargaContoh.kodeProduk) it.copy(harga = KeadaanHarga.BERLAKU) else it
        }
        return HasilData.Berhasil(asli.copy(produk = produk))
    }

    override suspend fun detail(kode: String): HasilData<DetailProduk> {
        skenario[DETAIL]?.let { return pembaca.jawab(MODUL, DETAIL, it, DetailProduk.serializer()) }
        val contoh = berhasil(pembaca.jawab(MODUL, DETAIL, null, DetailProduk.serializer()))
        val produk = berhasil(pembaca.jawab(MODUL, DAFTAR, null, ResponsDaftarProduk.serializer())).produk
            .firstOrNull { it.produk.kode == kode }?.produk
        return when {
            kode == contoh.produk.kode -> HasilData.Berhasil(contoh)
            produk == null -> pembaca.jawab(MODUL, DETAIL, "tidak-ditemukan", DetailProduk.serializer())
            else -> HasilData.Berhasil(detailDari(produk))
        }
    }

    private fun detailDari(produk: Produk): DetailProduk {
        val harga = hargaContoh.takeIf { it.kodeProduk == produk.kode }
        return DetailProduk(
            produk = produk,
            checklist = emptyList(),
            hargaBerlaku = harga,
            riwayatHarga = listOfNotNull(harga)
        )
    }

    private companion object {
        const val MODUL = "master"
        const val DAFTAR = "daftarProdukMaster"
        const val DETAIL = "detailProdukMaster"
        const val KEPUTUSAN = "putuskanHargaProduk"

        fun <T> berhasil(hasil: HasilData<T>): T = (hasil as HasilData.Berhasil).data
    }
}
