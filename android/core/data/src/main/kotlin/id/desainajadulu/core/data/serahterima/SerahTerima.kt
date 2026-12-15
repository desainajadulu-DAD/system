package id.desainajadulu.core.data.serahterima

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

// Model mengikuti `server/src/kontrak/serah-terima/kontrak.ts` (F-054; SRT-01 sampai SRT-05). Tes data contoh
// memastikan bentuknya sama persis. Status pembayaran hanya `lunas` dan `tempoDisetujui`, tanpa nominal.

object StatusSerahTerima {
    const val MENUNGGU = "MENUNGGU"
    const val SEBAGIAN = "SEBAGIAN"
    const val SELESAI = "SELESAI"
}

object CaraSerahTerima {
    const val AMBIL_DI_TOKO = "AMBIL_DI_TOKO"
    const val EKSPEDISI = "EKSPEDISI"
    const val INSTALASI = "INSTALASI"
}

object JenisFotoSerahTerima {
    const val BARANG = "BARANG"
    const val SEBELUM = "SEBELUM"
    const val SESUDAH = "SESUDAH"
}

object KondisiBarang {
    const val BAIK = "BAIK"
    const val ADA_CATATAN = "ADA_CATATAN"
}

object KodeTindakanSerahTerima {
    const val SERAHKAN = "SERAHKAN"
    const val UNGGAH_FOTO = "UNGGAH_FOTO"
}

val TIPE_FOTO_SERAH_TERIMA = setOf("image/jpeg", "image/png", "image/webp")

/** Batas teknis tanda tangan PNG dalam base64, sama dengan kontrak. */
const val PANJANG_MAKS_TANDA_TANGAN = 400_000
const val PANJANG_MIN_NAMA_PENERIMA = 2
const val PANJANG_MIN_RESI = 3
const val PANJANG_MIN_CATATAN_KONDISI = 5

/** Cara yang boleh dipilih untuk jalur pesanan; instalasi hanya Jalur Proyek. */
fun caraUntukJalur(jalur: String): List<String> = if (jalur == "PROYEK") {
    listOf(CaraSerahTerima.AMBIL_DI_TOKO, CaraSerahTerima.EKSPEDISI, CaraSerahTerima.INSTALASI)
} else {
    listOf(CaraSerahTerima.AMBIL_DI_TOKO, CaraSerahTerima.EKSPEDISI)
}

@Serializable
data class OrangSerahTerima(val id: String, val nama: String)

@Serializable
data class PesananSerahTerima(val id: String, val nomor: String, val judul: String, val pelanggan: OrangSerahTerima)

@Serializable
data class RingkasSerahTerima(
    val id: String,
    val demo: Boolean,
    val pesanan: PesananSerahTerima,
    val jalur: String,
    val status: String,
    val terkunci: Boolean,
    val jadwalInstalasi: String?,
    val penanggungJawab: OrangSerahTerima,
    val tenggat: String?,
    val diubahPada: String
)

@Serializable
data class PembayaranSerahTerima(val lunas: Boolean, val tempoDisetujui: Boolean)

@Serializable
data class ItemSerahTerima(
    val id: String,
    val nama: String,
    val satuan: String,
    val jumlahPesanan: Int,
    val jumlahDiserahkan: Int
) {
    val sisa: Int get() = jumlahPesanan - jumlahDiserahkan
}

@Serializable
data class LokasiSerahTerima(val alamat: String, val lintang: Double?, val bujur: Double?)

@Serializable
data class FotoSerahTerima(
    val id: String,
    val jenis: String,
    val tipe: String,
    val ukuranByte: Long,
    val url: String,
    val penyerahanId: String?,
    val oleh: OrangSerahTerima,
    val pada: String
)

@Serializable
data class JumlahItem(val itemId: String, val jumlah: Int)

@Serializable
data class Penyerahan(
    val id: String,
    val cara: String,
    val nomorResi: String?,
    val kurir: String?,
    val jumlah: List<JumlahItem>,
    val kondisi: String,
    val catatanKondisi: String?,
    val namaPenerima: String,
    val tandaTanganUrl: String,
    val garansiMulai: String?,
    val oleh: OrangSerahTerima,
    val pada: String
)

@Serializable
data class TindakanSerahTerima(val kode: String, val label: String, val boleh: Boolean, val alasanTidakBoleh: String?)

@Serializable
data class DetailSerahTerima(
    val id: String,
    val demo: Boolean,
    val pesanan: PesananSerahTerima,
    val jalur: String,
    val status: String,
    val terkunci: Boolean,
    val jadwalInstalasi: String?,
    val penanggungJawab: OrangSerahTerima,
    val tenggat: String?,
    val diubahPada: String,
    val versiData: Int,
    val pembayaran: PembayaranSerahTerima,
    val caraTersedia: List<String>,
    val item: List<ItemSerahTerima>,
    val lokasi: LokasiSerahTerima?,
    val foto: List<FotoSerahTerima>,
    val penyerahan: List<Penyerahan>,
    val tindakan: List<TindakanSerahTerima>
) {
    fun tindakan(kode: String): TindakanSerahTerima? = tindakan.firstOrNull { it.kode == kode }

    /** Foto yang belum dipakai penyerahan; dikirim bersama penyerahan berikutnya. */
    val fotoBaru: List<FotoSerahTerima> get() = foto.filter { it.penyerahanId == null }
}

@Serializable
data class ResponsSerahTerima(val serahTerima: DetailSerahTerima)

@Serializable
data class ResponsAntreanSerahTerima(val serahTerima: List<RingkasSerahTerima>, val kursorBerikutnya: String?)

@Serializable
data class PermintaanSerahkan(
    val kunciIdempotensi: String,
    val versiData: Int,
    val cara: String,
    val nomorResi: String?,
    val kurir: String?,
    val jumlah: List<JumlahItem>,
    val kondisi: String,
    val catatanKondisi: String?,
    val namaPenerima: String,
    val tandaTanganPng: String,
    val fotoId: List<String>
)

interface SerahTerimaRepository {
    suspend fun antrean(kursor: String?): HasilData<ResponsAntreanSerahTerima>

    suspend fun detail(id: String): HasilData<ResponsSerahTerima>

    /** Foto dikirim langsung: penyerahan merujuk id foto yang sudah diterima server. */
    suspend fun unggahFoto(id: String, jenis: String, isi: ByteArray, tipe: String): HasilData<ResponsSerahTerima>

    suspend fun serahkan(id: String, permintaan: PermintaanSerahkan): HasilData<ResponsSerahTerima>
}

/** Endpoint serah terima untuk Retrofit. */
interface LayananSerahTerimaApi {
    @GET("api/v1/serah-terima")
    suspend fun antrean(@Query("kursor") kursor: String?): Response<ResponsAntreanSerahTerima>

    @GET("api/v1/serah-terima/{id}")
    suspend fun detail(@Path("id") id: String): Response<ResponsSerahTerima>

    @POST("api/v1/serah-terima/{id}/foto")
    suspend fun unggahFoto(
        @Path("id") id: String,
        @Header("X-Jenis-Foto") jenis: String,
        @Body isi: RequestBody
    ): Response<ResponsSerahTerima>

    @POST("api/v1/serah-terima/{id}/serahkan")
    suspend fun serahkan(@Path("id") id: String, @Body permintaan: PermintaanSerahkan): Response<ResponsSerahTerima>
}

class ApiSerahTerimaRepository(private val api: LayananSerahTerimaApi) : SerahTerimaRepository {
    override suspend fun antrean(kursor: String?) = panggilApi { api.antrean(kursor) }

    override suspend fun detail(id: String) = panggilApi { api.detail(id) }

    override suspend fun unggahFoto(id: String, jenis: String, isi: ByteArray, tipe: String) =
        panggilApi { api.unggahFoto(id, jenis, isi.toRequestBody(tipe.toMediaType())) }

    override suspend fun serahkan(id: String, permintaan: PermintaanSerahkan) =
        panggilApi { api.serahkan(id, permintaan) }
}
