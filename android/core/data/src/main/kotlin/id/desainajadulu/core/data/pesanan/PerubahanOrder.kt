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

/** Status permintaan perubahan order, salinan `DAFTAR_STATUS_PERUBAHAN` kontrak server (TASK-043b; N67). */
object StatusPerubahan {
    const val DICATAT = "DICATAT"
    const val DINILAI = "DINILAI"
    const val MENYIAPKAN_REVISI = "MENYIAPKAN_REVISI"
    const val MENUNGGU_PELANGGAN = "MENUNGGU_PELANGGAN"
    const val DITOLAK_PELANGGAN = "DITOLAK_PELANGGAN"
    const val KEDALUWARSA = "KEDALUWARSA"
    const val DISETUJUI_PELANGGAN = "DISETUJUI_PELANGGAN"
    const val MENUNGGU_OWNER = "MENUNGGU_OWNER"
    const val DITOLAK_OWNER = "DITOLAK_OWNER"
    const val SIAP_DITERAPKAN = "SIAP_DITERAPKAN"
    const val DITERAPKAN = "DITERAPKAN"
    const val DIBATALKAN = "DIBATALKAN"
}

/** Tindakan yang dikirim server untuk pelaku (`DAFTAR_TINDAKAN_PERUBAHAN`). */
object TindakanPerubahan {
    const val NILAI_DAMPAK = "NILAI_DAMPAK"
    const val BUAT_REVISI = "BUAT_REVISI"
    const val AJUKAN_OWNER = "AJUKAN_OWNER"
    const val TERAPKAN = "TERAPKAN"
    const val BATALKAN = "BATALKAN"
}

@Serializable
data class JejakPerubahan(val oleh: OrangPesanan, val pada: String)

@Serializable
data class PenilaianDampak(val bahan: String, val jadwal: String, val pekerjaanBerjalan: String)

@Serializable
data class PenilaianTercatat(
    val bahan: String,
    val jadwal: String,
    val pekerjaanBerjalan: String,
    val oleh: OrangPesanan,
    val pada: String
)

/** Perbandingan uang versi berlaku dan revisi; `null` untuk peran yang tidak boleh melihat pembayaran. */
@Serializable
data class UangPerubahan(
    val totalLamaRp: Long,
    val totalBaruRp: Long,
    val selisihRp: Long,
    val dpSyaratLamaRp: Long,
    val dpSyaratBaruRp: Long
)

@Serializable
data class RevisiPerubahan(
    val penawaranId: String,
    val nomorPenawaran: String,
    val versiId: String,
    val nomorVersi: Int,
    val statusVersi: String,
    val uang: UangPerubahan?
)

@Serializable
data class PersetujuanPerubahan(val id: String, val nomor: String, val status: String, val alasanDitolak: String?)

@Serializable
data class DibatalkanPerubahan(val oleh: OrangPesanan, val pada: String, val alasan: String)

@Serializable
data class TindakanTertahan(val tindakan: String, val alasan: String)

@Serializable
data class PerubahanOrder(
    val id: String,
    val nomor: String,
    val status: String,
    val permintaan: String,
    val dicatat: JejakPerubahan,
    val penilaian: PenilaianTercatat?,
    val revisi: RevisiPerubahan?,
    val persetujuan: PersetujuanPerubahan?,
    val diterapkan: JejakPerubahan?,
    val dibatalkan: DibatalkanPerubahan?,
    val versiData: Int,
    val tindakan: List<String>,
    val tindakanTertahan: List<TindakanTertahan>
)

@Serializable
data class PesananPerubahan(
    val id: String,
    val nomor: String,
    val judul: String,
    val status: String,
    val versiData: Int,
    val jalur: List<String>,
    val pelanggan: OrangPesanan
)

@Serializable
data class ResponsPerubahanOrder(
    val demo: Boolean,
    val pesanan: PesananPerubahan,
    val aktif: PerubahanOrder?,
    val riwayat: List<PerubahanOrder>,
    val bolehDicatat: Boolean,
    val alasanTidakBoleh: String?
)

@Serializable
data class PermintaanCatatPerubahan(val kunciIdempotensi: String, val versiData: Int, val permintaan: String)

/**
 * Satu tindakan. Kolom yang tidak dipakai tindakan ini dibiarkan `null` dan tidak ikut terkirim (nilai bawaan tidak
 * diserialkan), karena kontrak server menolak kolom asing: [penilaian] hanya untuk `NILAI_DAMPAK`, [alasan] hanya
 * untuk `BATALKAN`.
 */
@Serializable
data class PermintaanTindakanPerubahan(
    val kunciIdempotensi: String,
    val perubahanId: String,
    val versiData: Int,
    val tindakan: String,
    val penilaian: PenilaianDampak? = null,
    val alasan: String? = null
)

/**
 * Permintaan perubahan order (PSN-06; N67). Staf mencatat permintaan, Desainer atau tim produksi menilai dampaknya,
 * Admin membuat revisi penawaran, pelanggan menyetujui, Owner memutuskan, lalu perubahan diterapkan. Selama belum
 * diterapkan, produksi tetap memakai spesifikasi lama.
 */
interface PerubahanOrderRepository {
    suspend fun baca(id: String): HasilData<ResponsPerubahanOrder>

    suspend fun catat(id: String, permintaan: PermintaanCatatPerubahan): HasilData<ResponsPerubahanOrder>

    suspend fun tindakan(id: String, permintaan: PermintaanTindakanPerubahan): HasilData<ResponsPerubahanOrder>
}

/** Endpoint perubahan order untuk Retrofit. */
interface LayananPerubahanOrderApi {
    @GET("api/v1/pesanan/{id}/perubahan")
    suspend fun baca(@Path("id") id: String): Response<ResponsPerubahanOrder>

    @POST("api/v1/pesanan/{id}/perubahan")
    suspend fun catat(
        @Path("id") id: String,
        @Body permintaan: PermintaanCatatPerubahan
    ): Response<ResponsPerubahanOrder>

    @POST("api/v1/pesanan/{id}/perubahan/tindakan")
    suspend fun tindakan(
        @Path("id") id: String,
        @Body permintaan: PermintaanTindakanPerubahan
    ): Response<ResponsPerubahanOrder>
}

class ApiPerubahanOrderRepository(private val api: LayananPerubahanOrderApi) : PerubahanOrderRepository {
    override suspend fun baca(id: String) = panggilApi { api.baca(id) }

    override suspend fun catat(id: String, permintaan: PermintaanCatatPerubahan) =
        panggilApi { api.catat(id, permintaan) }

    override suspend fun tindakan(id: String, permintaan: PermintaanTindakanPerubahan) =
        panggilApi { api.tindakan(id, permintaan) }
}

/**
 * Repositori palsu dari data contoh kontrak. Jawaban berhasil terakhir disimpan di memori, sehingga setelah mencatat
 * atau menjalankan tindakan, layar menampilkan keadaan baru. Data contoh hanya satu pesanan DEMO, jadi [id] tidak
 * dipakai untuk memilih jawaban.
 *
 * [skenario] mengunci jawaban per endpoint untuk tes, misalnya `mapOf("bacaPerubahanOrder" to "tanpa-uang")`.
 */
class FakePerubahanOrderRepository(
    private val pembaca: PembacaContoh = PembacaContoh(),
    private val skenario: Map<String, String> = emptyMap()
) : PerubahanOrderRepository {
    private var terakhir: ResponsPerubahanOrder? = null

    override suspend fun baca(id: String): HasilData<ResponsPerubahanOrder> =
        terakhir?.takeIf { BACA !in skenario }?.let { HasilData.Berhasil(it) } ?: jawab(BACA)

    override suspend fun catat(id: String, permintaan: PermintaanCatatPerubahan) = jawab(CATAT)

    override suspend fun tindakan(id: String, permintaan: PermintaanTindakanPerubahan) = jawab(TINDAKAN)

    private fun jawab(endpoint: String): HasilData<ResponsPerubahanOrder> {
        val hasil = pembaca.jawab(MODUL, endpoint, skenario[endpoint], ResponsPerubahanOrder.serializer())
        if (hasil is HasilData.Berhasil && endpoint != BACA) terakhir = hasil.data
        return hasil
    }

    private companion object {
        const val MODUL = "perubahan-order"
        const val BACA = "bacaPerubahanOrder"
        const val CATAT = "catatPerubahanOrder"
        const val TINDAKAN = "tindakanPerubahanOrder"
    }
}
