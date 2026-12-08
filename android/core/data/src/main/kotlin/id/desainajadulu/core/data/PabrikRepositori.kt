package id.desainajadulu.core.data

import id.desainajadulu.core.data.contoh.PembacaContoh
import id.desainajadulu.core.data.kesehatan.ApiKesehatanRepository
import id.desainajadulu.core.data.kesehatan.FakeKesehatanRepository
import id.desainajadulu.core.data.kesehatan.KesehatanRepository
import id.desainajadulu.core.data.kesehatan.LayananKesehatanApi
import id.desainajadulu.core.jaringan.KlienApi
import retrofit2.Retrofit

/**
 * Satu-satunya tempat yang memilih repositori palsu atau repositori API berdasarkan [KonfigurasiData].
 * Layar dan ViewModel hanya mengenal antarmuka repositori, sehingga peralihan dari data contoh
 * ke API di tahap backend tidak mengubah kode layar.
 */
class PabrikRepositori(
    private val konfigurasi: KonfigurasiData,
    private val pembacaContoh: PembacaContoh = PembacaContoh()
) {
    // Dibuat hanya saat sumber API dipakai.
    private val retrofit: Retrofit by lazy { KlienApi.buatRetrofit(konfigurasi.alamatApi) }

    fun kesehatan(): KesehatanRepository = when (konfigurasi.sumber) {
        SumberData.CONTOH -> FakeKesehatanRepository(pembacaContoh)
        SumberData.API -> ApiKesehatanRepository(retrofit.create(LayananKesehatanApi::class.java))
    }
}
