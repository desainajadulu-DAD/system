package id.desainajadulu.core.data.spk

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
import retrofit2.http.Path
import retrofit2.http.Query

// Model mengikuti `server/src/kontrak/spk/kontrak.ts` (F-052; SPK-02 sampai SPK-06). Tes data contoh memastikan
// bentuknya sama persis. Modul SPK sengaja tidak memuat data uang apa pun: pelaksana produksi tidak melihat harga.

object StatusSpk {
    const val SIAP_DIKERJAKAN = "SIAP_DIKERJAKAN"
    const val DIKERJAKAN = "DIKERJAKAN"
    const val TERTAHAN = "TERTAHAN"
    const val SELESAI = "SELESAI"
}

object StatusTahap {
    const val BELUM = "BELUM"
    const val DIKERJAKAN = "DIKERJAKAN"
    const val SELESAI = "SELESAI"
}

object JalurSpk {
    const val CETAK = "CETAK"
    const val PROYEK = "PROYEK"
}

/** Tab antrean SPK, urut seperti di layar. */
enum class TabAntreanSpk { CETAK, PROYEK, TERTAHAN }

object KodeTindakanSpk {
    const val MULAI_TAHAP = "MULAI_TAHAP"
    const val SELESAIKAN_TAHAP = "SELESAIKAN_TAHAP"
    const val CATAT_KENDALA = "CATAT_KENDALA"
    const val UNGGAH_FOTO = "UNGGAH_FOTO"
    const val MINTA_KLARIFIKASI = "MINTA_KLARIFIKASI"
    const val JAWAB_KLARIFIKASI = "JAWAB_KLARIFIKASI"
}

/** Aksi pada tahap aktif. */
object AksiTahap {
    const val MULAI = "MULAI"
    const val SELESAI = "SELESAI"
}

/** Tab tempat SPK tampil; `null` untuk SPK selesai (keluar dari antrean). */
fun tabUntukSpk(jalur: String, status: String): TabAntreanSpk? = when (status) {
    StatusSpk.SELESAI -> null
    StatusSpk.TERTAHAN -> TabAntreanSpk.TERTAHAN
    else -> if (jalur == JalurSpk.CETAK) TabAntreanSpk.CETAK else TabAntreanSpk.PROYEK
}

/** Tipe foto progres yang diterima server. */
val TIPE_FOTO_PROGRES = setOf("image/jpeg", "image/png", "image/webp")

/** Panjang minimal alasan klarifikasi, jawaban, dan catatan kendala, sama dengan kontrak. */
const val PANJANG_MIN_ALASAN_SPK = 5
const val PANJANG_MAKS_ALASAN_SPK = 500

@Serializable
data class OrangSpk(val id: String, val nama: String)

@Serializable
data class PesananSpk(val id: String, val nomor: String, val judul: String, val pelanggan: OrangSpk)

@Serializable
data class TahapAktif(val urutan: Int, val nama: String)

@Serializable
data class RingkasSpk(
    val id: String,
    val demo: Boolean,
    val nomor: String,
    val pesanan: PesananSpk,
    val jalur: String,
    val status: String,
    val tahapSelesai: Int,
    val tahapTotal: Int,
    val tahapAktif: TahapAktif?,
    val penanggungJawab: List<OrangSpk>,
    val tenggat: String?,
    val terlambat: Boolean,
    val jumlahFoto: Int,
    val diubahPada: String
)

@Serializable
data class ButirSpesifikasi(val label: String, val nilai: String)

@Serializable
data class BerkasSpk(val id: String, val nama: String, val tipe: String, val ukuranByte: Long, val url: String)

@Serializable
data class LokasiSpk(val alamat: String, val lintang: Double?, val bujur: Double?)

@Serializable
data class TahapSpk(
    val id: String,
    val urutan: Int,
    val nama: String,
    val status: String,
    val mulaiPada: String?,
    val selesaiPada: String?,
    val oleh: OrangSpk?
)

@Serializable
data class KendalaSpk(val id: String, val catatan: String, val oleh: OrangSpk, val pada: String)

@Serializable
data class FotoSpk(
    val id: String,
    val tipe: String,
    val ukuranByte: Long,
    val url: String,
    val tahapId: String?,
    val oleh: OrangSpk,
    val pada: String
)

@Serializable
data class KlarifikasiSpk(
    val id: String,
    val alasan: String,
    val dimintaOleh: OrangSpk,
    val dimintaPada: String,
    val jawaban: String?,
    val dijawabOleh: OrangSpk?,
    val dijawabPada: String?
)

@Serializable
data class TindakanSpk(val kode: String, val label: String, val boleh: Boolean, val alasanTidakBoleh: String?)

@Serializable
data class DetailSpk(
    val id: String,
    val demo: Boolean,
    val nomor: String,
    val pesanan: PesananSpk,
    val jalur: String,
    val status: String,
    val tahapSelesai: Int,
    val tahapTotal: Int,
    val tahapAktif: TahapAktif?,
    val penanggungJawab: List<OrangSpk>,
    val tenggat: String?,
    val terlambat: Boolean,
    val jumlahFoto: Int,
    val diubahPada: String,
    val versiData: Int,
    val terbitPada: String,
    val diterbitkanOleh: OrangSpk,
    val spesifikasi: List<ButirSpesifikasi>,
    val catatan: String?,
    val fileFinal: List<BerkasSpk>,
    val lokasi: LokasiSpk?,
    val tahap: List<TahapSpk>,
    val kendala: List<KendalaSpk>,
    val foto: List<FotoSpk>,
    val klarifikasi: List<KlarifikasiSpk>,
    val tindakan: List<TindakanSpk>
) {
    fun tindakan(kode: String): TindakanSpk? = tindakan.firstOrNull { it.kode == kode }

    /** Tahap pertama yang belum selesai. */
    val tahapSekarang: TahapSpk? get() = tahap.firstOrNull { it.status != StatusTahap.SELESAI }

    /** Klarifikasi yang menahan SPK (SPK-06). */
    val klarifikasiTerbuka: KlarifikasiSpk? get() = klarifikasi.firstOrNull()?.takeIf { it.jawaban == null }
}

@Serializable
data class ResponsSpk(val spk: DetailSpk)

@Serializable
data class ResponsAntreanSpk(
    val tab: TabAntreanSpk,
    val tabTersedia: List<TabAntreanSpk>,
    val spk: List<RingkasSpk>,
    val kursorBerikutnya: String?,
    val jumlahPerTab: Map<TabAntreanSpk, Int>
)

@Serializable
data class PermintaanTahapSpk(val kunciIdempotensi: String, val versiData: Int, val tahapId: String, val aksi: String)

@Serializable
data class PermintaanKendalaSpk(val kunciIdempotensi: String, val catatan: String)

@Serializable
data class PermintaanKlarifikasiSpk(val kunciIdempotensi: String, val versiData: Int, val alasan: String)

@Serializable
data class PermintaanJawabKlarifikasiSpk(val kunciIdempotensi: String, val versiData: Int, val jawaban: String)

/** Akses SPK (TASK-056 frontend; dipenuhi server di TASK-052). */
interface SpkRepository {
    /** [tab] `null`: tab pertama yang tersedia untuk peran pelaku. */
    suspend fun antrean(tab: TabAntreanSpk?, hanyaSaya: Boolean, kursor: String?): HasilData<ResponsAntreanSpk>

    suspend fun detail(id: String): HasilData<ResponsSpk>

    suspend fun tahap(id: String, permintaan: PermintaanTahapSpk): HasilData<ResponsSpk>

    suspend fun kendala(id: String, permintaan: PermintaanKendalaSpk): HasilData<ResponsSpk>

    /** Dipanggil antrean unggah foto (lihat `AntreanBukti`); foto yang sama tidak berlipat di server. */
    suspend fun unggahFoto(id: String, tahapId: String?, isi: ByteArray, tipe: String): HasilData<ResponsSpk>

    suspend fun mintaKlarifikasi(id: String, permintaan: PermintaanKlarifikasiSpk): HasilData<ResponsSpk>

    suspend fun jawabKlarifikasi(id: String, permintaan: PermintaanJawabKlarifikasiSpk): HasilData<ResponsSpk>
}

/** Endpoint SPK untuk Retrofit. */
interface LayananSpkApi {
    @GET("api/v1/spk")
    suspend fun antrean(
        @Query("tab") tab: String?,
        @Query("pelaksana") pelaksana: String?,
        @Query("kursor") kursor: String?
    ): Response<ResponsAntreanSpk>

    @GET("api/v1/spk/{id}")
    suspend fun detail(@Path("id") id: String): Response<ResponsSpk>

    @POST("api/v1/spk/{id}/tahap")
    suspend fun tahap(@Path("id") id: String, @Body permintaan: PermintaanTahapSpk): Response<ResponsSpk>

    @POST("api/v1/spk/{id}/kendala")
    suspend fun kendala(@Path("id") id: String, @Body permintaan: PermintaanKendalaSpk): Response<ResponsSpk>

    @POST("api/v1/spk/{id}/foto")
    suspend fun unggahFoto(
        @Path("id") id: String,
        @Header("X-Tahap-Id") tahapId: String?,
        @Body isi: RequestBody
    ): Response<ResponsSpk>

    @POST("api/v1/spk/{id}/klarifikasi")
    suspend fun mintaKlarifikasi(
        @Path("id") id: String,
        @Body permintaan: PermintaanKlarifikasiSpk
    ): Response<ResponsSpk>

    @POST("api/v1/spk/{id}/klarifikasi/jawab")
    suspend fun jawabKlarifikasi(
        @Path("id") id: String,
        @Body permintaan: PermintaanJawabKlarifikasiSpk
    ): Response<ResponsSpk>
}

class ApiSpkRepository(private val api: LayananSpkApi) : SpkRepository {
    override suspend fun antrean(tab: TabAntreanSpk?, hanyaSaya: Boolean, kursor: String?) =
        panggilApi { api.antrean(tab?.name, if (hanyaSaya) "SAYA" else null, kursor) }

    override suspend fun detail(id: String) = panggilApi { api.detail(id) }

    override suspend fun tahap(id: String, permintaan: PermintaanTahapSpk) = panggilApi { api.tahap(id, permintaan) }

    override suspend fun kendala(id: String, permintaan: PermintaanKendalaSpk) =
        panggilApi { api.kendala(id, permintaan) }

    override suspend fun unggahFoto(id: String, tahapId: String?, isi: ByteArray, tipe: String) =
        panggilApi { api.unggahFoto(id, tahapId, isi.toRequestBody(tipe.toMediaType())) }

    override suspend fun mintaKlarifikasi(id: String, permintaan: PermintaanKlarifikasiSpk) =
        panggilApi { api.mintaKlarifikasi(id, permintaan) }

    override suspend fun jawabKlarifikasi(id: String, permintaan: PermintaanJawabKlarifikasiSpk) =
        panggilApi { api.jawabKlarifikasi(id, permintaan) }
}
