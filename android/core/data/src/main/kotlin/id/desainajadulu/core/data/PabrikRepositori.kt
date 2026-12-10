package id.desainajadulu.core.data

import id.desainajadulu.core.data.akses.AksesRepository
import id.desainajadulu.core.data.akses.ApiAksesRepository
import id.desainajadulu.core.data.akses.FakeAksesRepository
import id.desainajadulu.core.data.akses.LayananAksesApi
import id.desainajadulu.core.data.contoh.PembacaContoh
import id.desainajadulu.core.data.kasir.ApiKasirRepository
import id.desainajadulu.core.data.kasir.FakeKasirRepository
import id.desainajadulu.core.data.kasir.KasirRepository
import id.desainajadulu.core.data.kasir.LayananKasirApi
import id.desainajadulu.core.data.katalog.ApiKatalogRepository
import id.desainajadulu.core.data.katalog.FakeKatalogRepository
import id.desainajadulu.core.data.katalog.KatalogRepository
import id.desainajadulu.core.data.katalog.LayananKatalogApi
import id.desainajadulu.core.data.kesehatan.ApiKesehatanRepository
import id.desainajadulu.core.data.kesehatan.FakeKesehatanRepository
import id.desainajadulu.core.data.kesehatan.KesehatanRepository
import id.desainajadulu.core.data.kesehatan.LayananKesehatanApi
import id.desainajadulu.core.jaringan.KlienApi
import id.desainajadulu.core.jaringan.PemegangSesi
import retrofit2.Retrofit

/**
 * Satu-satunya tempat yang memilih repositori palsu atau repositori API berdasarkan [KonfigurasiData].
 * Layar dan ViewModel hanya mengenal antarmuka repositori, sehingga peralihan dari data contoh
 * ke API di tahap backend tidak mengubah kode layar.
 *
 * [pemegangSesi] memberi token sesi ke setiap permintaan API dan menerima laporan sesi dicabut.
 */
class PabrikRepositori(
    private val konfigurasi: KonfigurasiData,
    private val pembacaContoh: PembacaContoh = PembacaContoh(),
    private val pemegangSesi: PemegangSesi? = null
) {
    // Dibuat hanya saat sumber API dipakai.
    private val retrofit: Retrofit by lazy { KlienApi.buatRetrofit(konfigurasi.alamatApi, pemegangSesi) }

    fun kesehatan(): KesehatanRepository = when (konfigurasi.sumber) {
        SumberData.CONTOH -> FakeKesehatanRepository(pembacaContoh)
        SumberData.API -> ApiKesehatanRepository(retrofit.create(LayananKesehatanApi::class.java))
    }

    fun akses(): AksesRepository = when (konfigurasi.sumber) {
        SumberData.CONTOH -> FakeAksesRepository(pembacaContoh)
        SumberData.API -> ApiAksesRepository(retrofit.create(LayananAksesApi::class.java))
    }

    fun kasir(): KasirRepository = when (konfigurasi.sumber) {
        SumberData.CONTOH -> FakeKasirRepository(pembacaContoh)
        SumberData.API -> ApiKasirRepository(retrofit.create(LayananKasirApi::class.java))
    }

    fun katalog(): KatalogRepository = when (konfigurasi.sumber) {
        SumberData.CONTOH -> FakeKatalogRepository(pembacaContoh)
        SumberData.API -> ApiKatalogRepository(retrofit.create(LayananKatalogApi::class.java))
    }
}
