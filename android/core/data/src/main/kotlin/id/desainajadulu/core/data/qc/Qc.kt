package id.desainajadulu.core.data.qc

import id.desainajadulu.core.data.HasilData
import id.desainajadulu.core.data.panggilApi
import kotlinx.serialization.Serializable
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.RequestBody
import okhttp3.RequestBody.Companion.toRequestBody
import retrofit2.Response
import retrofit2.http.Body
import retrofit2.http.GET
import retrofit2.http.POST
import retrofit2.http.Path
import retrofit2.http.Query

// Model mengikuti `server/src/kontrak/qc/kontrak.ts` (F-053; QC-01 sampai QC-04). Tes data contoh memastikan bentuknya
// sama persis. Modul QC tidak memuat data uang: pemeriksa mutu tidak melihat harga atau pembayaran.

object StatusQc {
    const val MENUNGGU = "MENUNGGU"
    const val PERBAIKAN = "PERBAIKAN"
    const val MENUNGGU_KEPUTUSAN = "MENUNGGU_KEPUTUSAN"
    const val LULUS = "LULUS"
    const val DITOLAK = "DITOLAK"
}

object HasilQc {
    const val LULUS = "LULUS"
    const val PERBAIKAN = "PERBAIKAN"
    const val TOLAK = "TOLAK"
}

object KodeTindakanQc {
    const val SIMPAN_HASIL = "SIMPAN_HASIL"
    const val UNGGAH_FOTO = "UNGGAH_FOTO"
}

/** Kelompok butir QC sesuai SOP bagian 10, urut seperti di layar. */
val KELOMPOK_QC = listOf(
    "UKURAN",
    "BAHAN",
    "WARNA",
    "FINISHING",
    "KONSTRUKSI",
    "FUNGSI",
    "JUMLAH",
    "KEBERSIHAN_KEMASAN"
)

val TIPE_FOTO_QC = setOf("image/jpeg", "image/png", "image/webp")

/** Panjang alasan perbaikan atau tolak, sama dengan kontrak. */
const val PANJANG_MIN_ALASAN_QC = 5
const val PANJANG_MAKS_ALASAN_QC = 500
const val PANJANG_MAKS_CATATAN_BUTIR = 300

@Serializable
data class OrangQc(val id: String, val nama: String)

@Serializable
data class PesananQc(val id: String, val nomor: String, val judul: String, val pelanggan: OrangQc)

@Serializable
data class SpkQc(val id: String, val nomor: String)

@Serializable
data class RingkasQc(
    val id: String,
    val demo: Boolean,
    val pesanan: PesananQc,
    val spk: SpkQc,
    val jalur: String,
    val status: String,
    val putaran: Int,
    val fotoWajib: Boolean,
    val pemeriksa: OrangQc,
    val tenggat: String?,
    val terlambat: Boolean,
    val diubahPada: String
)

@Serializable
data class SpesifikasiQc(val label: String, val nilai: String)

@Serializable
data class ButirQc(val id: String, val kelompok: String, val nama: String, val acuan: String)

@Serializable
data class FotoQc(
    val id: String,
    val tipe: String,
    val ukuranByte: Long,
    val url: String,
    val putaran: Int,
    val oleh: OrangQc,
    val pada: String
)

@Serializable
data class CatatanButirQc(val butirId: String, val catatan: String)

@Serializable
data class RiwayatQc(
    val putaran: Int,
    val hasil: String,
    val alasan: String?,
    val penanggungJawab: OrangQc?,
    val butirTidakSesuai: List<CatatanButirQc>,
    val oleh: OrangQc,
    val pada: String
)

@Serializable
data class TindakanQc(val kode: String, val label: String, val boleh: Boolean, val alasanTidakBoleh: String?)

@Serializable
data class DetailQc(
    val id: String,
    val demo: Boolean,
    val pesanan: PesananQc,
    val spk: SpkQc,
    val jalur: String,
    val status: String,
    val putaran: Int,
    val fotoWajib: Boolean,
    val pemeriksa: OrangQc,
    val tenggat: String?,
    val terlambat: Boolean,
    val diubahPada: String,
    val versiData: Int,
    val spesifikasi: List<SpesifikasiQc>,
    val butir: List<ButirQc>,
    val foto: List<FotoQc>,
    val riwayat: List<RiwayatQc>,
    val pilihanPenanggungJawab: List<OrangQc>,
    val tindakan: List<TindakanQc>
) {
    fun tindakan(kode: String): TindakanQc? = tindakan.firstOrNull { it.kode == kode }

    /** Foto putaran berjalan; foto wajib dihitung dari sini. */
    val fotoPutaranIni: List<FotoQc> get() = foto.filter { it.putaran == putaran }
}

@Serializable
data class ResponsQc(val qc: DetailQc)

@Serializable
data class ResponsAntreanQc(val qc: List<RingkasQc>, val kursorBerikutnya: String?)

@Serializable
data class ButirHasilQc(val butirId: String, val sesuai: Boolean, val catatan: String?)

@Serializable
data class PermintaanHasilQc(
    val kunciIdempotensi: String,
    val versiData: Int,
    val butir: List<ButirHasilQc>,
    val hasil: String,
    val alasan: String?,
    val penanggungJawabId: String?
)

interface QcRepository {
    suspend fun antrean(kursor: String?): HasilData<ResponsAntreanQc>

    suspend fun detail(id: String): HasilData<ResponsQc>

    /** Foto dikirim langsung: hasil QC baru bisa disimpan setelah foto bukti diterima server (QC-04). */
    suspend fun unggahFoto(id: String, isi: ByteArray, tipe: String): HasilData<ResponsQc>

    suspend fun simpanHasil(id: String, permintaan: PermintaanHasilQc): HasilData<ResponsQc>
}

/** Endpoint QC untuk Retrofit. */
interface LayananQcApi {
    @GET("api/v1/qc")
    suspend fun antrean(@Query("kursor") kursor: String?): Response<ResponsAntreanQc>

    @GET("api/v1/qc/{id}")
    suspend fun detail(@Path("id") id: String): Response<ResponsQc>

    @POST("api/v1/qc/{id}/foto")
    suspend fun unggahFoto(@Path("id") id: String, @Body isi: RequestBody): Response<ResponsQc>

    @POST("api/v1/qc/{id}/hasil")
    suspend fun simpanHasil(@Path("id") id: String, @Body permintaan: PermintaanHasilQc): Response<ResponsQc>
}

class ApiQcRepository(private val api: LayananQcApi) : QcRepository {
    override suspend fun antrean(kursor: String?) = panggilApi { api.antrean(kursor) }

    override suspend fun detail(id: String) = panggilApi { api.detail(id) }

    override suspend fun unggahFoto(id: String, isi: ByteArray, tipe: String) =
        panggilApi { api.unggahFoto(id, isi.toRequestBody(tipe.toMediaType())) }

    override suspend fun simpanHasil(id: String, permintaan: PermintaanHasilQc) =
        panggilApi { api.simpanHasil(id, permintaan) }
}
