package id.desainajadulu.core.data.desain

import id.desainajadulu.core.data.HasilData
import id.desainajadulu.core.data.panggilApi
import kotlinx.serialization.Serializable
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.RequestBody
import okhttp3.RequestBody.Companion.toRequestBody
import retrofit2.Response
import retrofit2.http.Body
import retrofit2.http.GET
import retrofit2.http.Header
import retrofit2.http.POST
import retrofit2.http.PUT
import retrofit2.http.Path
import retrofit2.http.Query

// Model mengikuti `server/src/kontrak/desain/kontrak.ts` (F-051; DSN-01 sampai DSN-05). Tes data contoh memastikan
// bentuknya sama persis. Modul desain sengaja tidak memuat data uang apa pun: desainer tidak melihat pembayaran.

object StatusDesain {
    const val DIKERJAKAN = "DIKERJAKAN"
    const val MENUNGGU_PERSETUJUAN = "MENUNGGU_PERSETUJUAN"
    const val REVISI_DIMINTA = "REVISI_DIMINTA"
    const val DISETUJUI = "DISETUJUI"
    const val FINAL = "FINAL"
}

object StatusVersi {
    const val DRAF = "DRAF"
    const val MENUNGGU_PERSETUJUAN = "MENUNGGU_PERSETUJUAN"
    const val REVISI_DIMINTA = "REVISI_DIMINTA"
    const val DISETUJUI = "DISETUJUI"
}

/** Tab antrean desain, urut seperti di layar. */
enum class TabAntreanDesain { DIKERJAKAN, MENUNGGU_PELANGGAN, REVISI_MASUK, CEK_SIAP_CETAK }

object KodeTindakanDesain {
    const val UNGGAH_DRAF = "UNGGAH_DRAF"
    const val KIRIM_KE_PELANGGAN = "KIRIM_KE_PELANGGAN"
    const val MULAI_REVISI = "MULAI_REVISI"
    const val TANDAI_SIAP_CETAK = "TANDAI_SIAP_CETAK"
}

/** Tab tempat pekerjaan berstatus [status] tampil; `null` untuk desain final (keluar dari antrean). */
fun tabUntukStatus(status: String): TabAntreanDesain? = when (status) {
    StatusDesain.DIKERJAKAN -> TabAntreanDesain.DIKERJAKAN
    StatusDesain.MENUNGGU_PERSETUJUAN -> TabAntreanDesain.MENUNGGU_PELANGGAN
    StatusDesain.REVISI_DIMINTA -> TabAntreanDesain.REVISI_MASUK
    StatusDesain.DISETUJUI -> TabAntreanDesain.CEK_SIAP_CETAK
    else -> null
}

/** Tipe berkas draf yang diterima server. */
val TIPE_BERKAS_DESAIN = setOf("image/jpeg", "image/png", "image/webp", "application/pdf")

/** Batas jumlah berkas dalam satu versi draf, sama dengan kontrak. */
const val JUMLAH_BERKAS_PER_VERSI = 10

@Serializable
data class OrangDesain(val id: String, val nama: String)

@Serializable
data class PesananDesain(val id: String, val nomor: String, val judul: String, val pelanggan: OrangDesain)

@Serializable
data class RevisiDesain(
    val dipakai: Int,
    /** `null`: jatah revisi belum diatur untuk produk ini. */
    val jatah: Int?,
    val diAtasJatah: Boolean,
    val menungguBiayaTambahan: Boolean
)

@Serializable
data class RingkasDesain(
    val id: String,
    val demo: Boolean,
    val pesanan: PesananDesain,
    val jalur: String,
    val status: String,
    val versiTerakhir: Int,
    val revisi: RevisiDesain,
    val tenggat: String?,
    val terlambat: Boolean,
    val desainer: OrangDesain?,
    val diubahPada: String
)

@Serializable
data class BerkasDesain(
    val id: String,
    val nama: String,
    val tipe: String,
    val ukuranByte: Long,
    val url: String,
    val diunggahPada: String
)

@Serializable
data class ItemBrief(val id: String, val nama: String, val spesifikasi: String?, val jumlah: String)

@Serializable
data class BriefDesain(val item: List<ItemBrief>, val catatan: String?)

@Serializable
data class KeputusanPelanggan(val pada: String, val catatan: String?)

@Serializable
data class VersiDesain(
    val nomor: Int,
    val status: String,
    val catatanDesainer: String?,
    val berkas: List<BerkasDesain>,
    val jumlahBerkasDirencanakan: Int,
    val dibuatOleh: OrangDesain,
    val dibuatPada: String,
    val dikirimPada: String?,
    val keputusan: KeputusanPelanggan?
)

@Serializable
data class ButirCek(val kode: String, val label: String, val keterangan: String?, val dicentang: Boolean)

@Serializable
data class SelesaiCek(val oleh: OrangDesain, val pada: String)

@Serializable
data class CekSiapCetak(val butir: List<ButirCek>, val selesai: SelesaiCek?)

@Serializable
data class FileFinal(val versi: Int, val berkas: List<BerkasDesain>)

@Serializable
data class TindakanDesain(val kode: String, val label: String, val boleh: Boolean, val alasanTidakBoleh: String?)

@Serializable
data class DetailDesain(
    val id: String,
    val demo: Boolean,
    val pesanan: PesananDesain,
    val jalur: String,
    val status: String,
    val versiTerakhir: Int,
    val revisi: RevisiDesain,
    val tenggat: String?,
    val terlambat: Boolean,
    val desainer: OrangDesain?,
    val diubahPada: String,
    val versiData: Int,
    val brief: BriefDesain,
    val fileAsli: List<BerkasDesain>,
    /** Dari yang terbaru. */
    val versi: List<VersiDesain>,
    val cekSiapCetak: CekSiapCetak?,
    val fileFinal: FileFinal?,
    /** Dihitung server untuk peran pelaku; kosong untuk peran yang hanya melihat. */
    val tindakan: List<TindakanDesain>
) {
    fun tindakan(kode: String): TindakanDesain? = tindakan.firstOrNull { it.kode == kode }
}

@Serializable
data class ResponsDesain(val desain: DetailDesain)

@Serializable
data class ResponsAntreanDesain(
    val tab: TabAntreanDesain,
    val pekerjaan: List<RingkasDesain>,
    val kursorBerikutnya: String?,
    val jumlahPerTab: Map<TabAntreanDesain, Int>
)

@Serializable
data class PermintaanVersiDesain(
    val kunciIdempotensi: String,
    val versiData: Int,
    val catatan: String?,
    val jumlahBerkasDirencanakan: Int
)

@Serializable
data class PermintaanTindakanDesain(val kunciIdempotensi: String, val versiData: Int, val kode: String)

@Serializable
data class PermintaanSiapCetak(val kunciIdempotensi: String, val versiData: Int, val butirDicentang: List<String>)

/** Repositori desain. Layar hanya mengenal antarmuka ini; sumbernya dipilih `PabrikRepositori`. */
interface DesainRepository {
    /** [hanyaSaya]: hanya pekerjaan dengan desainer pelaku. */
    suspend fun antrean(tab: TabAntreanDesain, hanyaSaya: Boolean, kursor: String?): HasilData<ResponsAntreanDesain>

    suspend fun detail(id: String): HasilData<ResponsDesain>

    /** Membuka versi draf baru; berkasnya menyusul lewat [unggahBerkas]. */
    suspend fun buatVersi(id: String, permintaan: PermintaanVersiDesain): HasilData<ResponsDesain>

    suspend fun unggahBerkas(
        id: String,
        nomorVersi: Int,
        namaBerkas: String,
        isi: ByteArray,
        tipe: String
    ): HasilData<ResponsDesain>

    suspend fun tindakan(id: String, permintaan: PermintaanTindakanDesain): HasilData<ResponsDesain>

    suspend fun siapCetak(id: String, permintaan: PermintaanSiapCetak): HasilData<ResponsDesain>
}

/** Endpoint desain untuk Retrofit. */
interface LayananDesainApi {
    @GET("api/v1/desain")
    suspend fun antrean(
        @Query("tab") tab: String,
        @Query("desainer") desainer: String?,
        @Query("kursor") kursor: String?
    ): Response<ResponsAntreanDesain>

    @GET("api/v1/desain/{id}")
    suspend fun detail(@Path("id") id: String): Response<ResponsDesain>

    @POST("api/v1/desain/{id}/versi")
    suspend fun buatVersi(@Path("id") id: String, @Body permintaan: PermintaanVersiDesain): Response<ResponsDesain>

    @POST("api/v1/desain/{id}/versi/{nomor}/berkas")
    suspend fun unggahBerkas(
        @Path("id") id: String,
        @Path("nomor") nomor: Int,
        @Header("X-Nama-Berkas") namaBerkas: String,
        @Body isi: RequestBody
    ): Response<ResponsDesain>

    @POST("api/v1/desain/{id}/tindakan")
    suspend fun tindakan(@Path("id") id: String, @Body permintaan: PermintaanTindakanDesain): Response<ResponsDesain>

    @PUT("api/v1/desain/{id}/siap-cetak")
    suspend fun siapCetak(@Path("id") id: String, @Body permintaan: PermintaanSiapCetak): Response<ResponsDesain>
}

class ApiDesainRepository(private val api: LayananDesainApi) : DesainRepository {
    override suspend fun antrean(tab: TabAntreanDesain, hanyaSaya: Boolean, kursor: String?) =
        panggilApi { api.antrean(tab.name, if (hanyaSaya) "SAYA" else null, kursor) }

    override suspend fun detail(id: String) = panggilApi { api.detail(id) }

    override suspend fun buatVersi(id: String, permintaan: PermintaanVersiDesain) =
        panggilApi { api.buatVersi(id, permintaan) }

    override suspend fun unggahBerkas(id: String, nomorVersi: Int, namaBerkas: String, isi: ByteArray, tipe: String) =
        panggilApi { api.unggahBerkas(id, nomorVersi, namaBerkas, isi.toRequestBody(tipe.toMediaType())) }

    override suspend fun tindakan(id: String, permintaan: PermintaanTindakanDesain) =
        panggilApi { api.tindakan(id, permintaan) }

    override suspend fun siapCetak(id: String, permintaan: PermintaanSiapCetak) =
        panggilApi { api.siapCetak(id, permintaan) }
}
