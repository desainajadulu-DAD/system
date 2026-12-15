package id.desainajadulu.core.data.pesanan

import id.desainajadulu.core.data.HasilData
import id.desainajadulu.core.data.contoh.PembacaContoh
import id.desainajadulu.core.data.panggilApi
import kotlinx.serialization.Serializable
import retrofit2.Response
import retrofit2.http.Body
import retrofit2.http.GET
import retrofit2.http.POST
import retrofit2.http.Path

/** Langkah berikutnya untuk pelaku, salinan `skemaLangkahPembatalan` kontrak server (TASK-043a). */
object LangkahPembatalan {
    const val AJUKAN = "AJUKAN"
    const val MENUNGGU_PERSETUJUAN = "MENUNGGU_PERSETUJUAN"
    const val JALANKAN = "JALANKAN"
    const val SUDAH_DIBATALKAN = "SUDAH_DIBATALKAN"
    const val TIDAK_BOLEH = "TIDAK_BOLEH"
}

/** Status pengajuan pembatalan. */
object StatusPembatalan {
    const val MENUNGGU_PERSETUJUAN = "MENUNGGU_PERSETUJUAN"
    const val DISETUJUI = "DISETUJUI"
    const val DITOLAK = "DITOLAK"
    const val SELESAI = "SELESAI"
}

/** Ringkasan pekerjaan dan dana saat pembatalan. Aturan G2: DP tidak dikembalikan. */
@Serializable
data class RingkasanPembatalan(
    val pekerjaan: List<StatusPekerjaanRingkas>,
    val totalRp: Long,
    val dpSyaratRp: Long,
    val terverifikasiRp: Long,
    val menungguVerifikasiRp: Long,
    val dpTidakDikembalikanRp: Long,
    val kelebihanDpRp: Long
)

@Serializable
data class PersetujuanPembatalan(val id: String, val nomor: String, val status: String, val alasanDitolak: String?)

@Serializable
data class JejakPembatalan(val oleh: OrangPesanan, val pada: String)

@Serializable
data class Pembatalan(
    val id: String,
    val status: String,
    val dasar: String,
    val alasan: String,
    val biayaKeluarRp: Long?,
    val catatanBiaya: String?,
    val ringkasan: RingkasanPembatalan,
    val persetujuan: PersetujuanPembatalan?,
    val diajukan: JejakPembatalan,
    val dijalankan: JejakPembatalan?
)

@Serializable
data class PesananPembatalan(
    val id: String,
    val nomor: String,
    val judul: String,
    val status: String,
    val versiData: Int,
    val pelanggan: OrangPesanan
)

@Serializable
data class ResponsPembatalan(
    val demo: Boolean,
    val pesanan: PesananPembatalan,
    val ringkasan: RingkasanPembatalan,
    val butuhPersetujuan: Boolean,
    val langkah: String,
    val alasanTidakBoleh: String?,
    val terakhir: Pembatalan?
)

@Serializable
data class PermintaanAjukanPembatalan(
    val kunciIdempotensi: String,
    val versiData: Int,
    val alasan: String,
    val biayaKeluarRp: Long?,
    val catatanBiaya: String?
)

@Serializable
data class PermintaanJalankanPembatalan(val kunciIdempotensi: String, val versiData: Int)

/**
 * Pembatalan pesanan (PSN-07, U13). Admin dan Manager mengajukan, Owner memutuskan di antrean persetujuan, lalu
 * pengaju menjalankan. Owner membatalkan langsung. Pembatalan tidak pernah membuat refund.
 */
interface PembatalanPesananRepository {
    suspend fun pratinjau(id: String): HasilData<ResponsPembatalan>

    suspend fun ajukan(id: String, permintaan: PermintaanAjukanPembatalan): HasilData<ResponsPembatalan>

    suspend fun jalankan(id: String, permintaan: PermintaanJalankanPembatalan): HasilData<ResponsPembatalan>
}

/** Endpoint pembatalan pesanan untuk Retrofit. */
interface LayananPembatalanPesananApi {
    @GET("api/v1/pesanan/{id}/pembatalan")
    suspend fun pratinjau(@Path("id") id: String): Response<ResponsPembatalan>

    @POST("api/v1/pesanan/{id}/pembatalan")
    suspend fun ajukan(
        @Path("id") id: String,
        @Body permintaan: PermintaanAjukanPembatalan
    ): Response<ResponsPembatalan>

    @POST("api/v1/pesanan/{id}/pembatalan/jalankan")
    suspend fun jalankan(
        @Path("id") id: String,
        @Body permintaan: PermintaanJalankanPembatalan
    ): Response<ResponsPembatalan>
}

class ApiPembatalanPesananRepository(private val api: LayananPembatalanPesananApi) : PembatalanPesananRepository {
    override suspend fun pratinjau(id: String) = panggilApi { api.pratinjau(id) }

    override suspend fun ajukan(id: String, permintaan: PermintaanAjukanPembatalan) =
        panggilApi { api.ajukan(id, permintaan) }

    override suspend fun jalankan(id: String, permintaan: PermintaanJalankanPembatalan) =
        panggilApi { api.jalankan(id, permintaan) }
}

/**
 * Repositori palsu dari data contoh kontrak. Jawaban berhasil terakhir disimpan di memori, sehingga setelah
 * mengajukan atau menjalankan, pratinjau menampilkan keadaan baru. Data contoh hanya satu pesanan DEMO, jadi [id]
 * tidak dipakai untuk memilih jawaban.
 *
 * [skenario] mengunci jawaban per endpoint untuk tes, misalnya `mapOf("jalankanPembatalan" to "belum-disetujui")`.
 */
class FakePembatalanPesananRepository(
    private val pembaca: PembacaContoh = PembacaContoh(),
    private val skenario: Map<String, String> = emptyMap()
) : PembatalanPesananRepository {
    private var terakhir: ResponsPembatalan? = null

    override suspend fun pratinjau(id: String): HasilData<ResponsPembatalan> =
        terakhir?.takeIf { PRATINJAU !in skenario }?.let { HasilData.Berhasil(it) } ?: jawab(PRATINJAU)

    override suspend fun ajukan(id: String, permintaan: PermintaanAjukanPembatalan) = jawab(AJUKAN)

    override suspend fun jalankan(id: String, permintaan: PermintaanJalankanPembatalan) = jawab(JALANKAN)

    private fun jawab(endpoint: String): HasilData<ResponsPembatalan> {
        val hasil = pembaca.jawab(MODUL, endpoint, skenario[endpoint], ResponsPembatalan.serializer())
        if (hasil is HasilData.Berhasil && endpoint != PRATINJAU) terakhir = hasil.data
        return hasil
    }

    private companion object {
        const val MODUL = "pembatalan-pesanan"
        const val PRATINJAU = "pratinjauPembatalan"
        const val AJUKAN = "ajukanPembatalan"
        const val JALANKAN = "jalankanPembatalan"
    }
}
