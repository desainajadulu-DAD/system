package id.desainajadulu.core.data.kesehatan

import id.desainajadulu.core.data.HasilData
import id.desainajadulu.core.data.contoh.PembacaContoh
import id.desainajadulu.core.data.panggilApi
import kotlinx.serialization.Serializable
import retrofit2.Response
import retrofit2.http.GET

/** Respons `GET /api/v1/kesehatan`; bentuknya mengikuti `server/src/kontrak/kesehatan/kontrak.ts`. */
@Serializable
data class StatusKesehatan(val status: String, val basisData: String)

/** Pemeriksaan kesehatan server, dipakai layar status koneksi. */
interface KesehatanRepository {
    suspend fun periksa(): HasilData<StatusKesehatan>
}

/** Repositori palsu dari data contoh kontrak; [skenario] memilih contoh (misalnya `basis-data-mati`). */
class FakeKesehatanRepository(
    private val pembaca: PembacaContoh = PembacaContoh(),
    private val skenario: String? = null
) : KesehatanRepository {
    override suspend fun periksa(): HasilData<StatusKesehatan> =
        pembaca.jawab(MODUL, ENDPOINT, skenario, StatusKesehatan.serializer())

    private companion object {
        const val MODUL = "kesehatan"
        const val ENDPOINT = "periksaKesehatan"
    }
}

/** Endpoint kesehatan untuk Retrofit. */
interface LayananKesehatanApi {
    @GET("api/v1/kesehatan")
    suspend fun periksa(): Response<StatusKesehatan>
}

/** Repositori dari server sungguhan. */
class ApiKesehatanRepository(private val api: LayananKesehatanApi) : KesehatanRepository {
    override suspend fun periksa(): HasilData<StatusKesehatan> = panggilApi { api.periksa() }
}
