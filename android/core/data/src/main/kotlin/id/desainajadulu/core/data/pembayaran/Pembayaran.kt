package id.desainajadulu.core.data.pembayaran

import id.desainajadulu.core.data.HasilData
import id.desainajadulu.core.data.panggilApi
import kotlinx.serialization.Serializable
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.RequestBody.Companion.toRequestBody
import retrofit2.Response
import retrofit2.http.Body
import retrofit2.http.GET
import retrofit2.http.POST
import retrofit2.http.Path
import retrofit2.http.Query

// Model mengikuti `server/src/kontrak/pembayaran/kontrak.ts` (F-036, F-037; BYR-03 sampai BYR-11). Tes data contoh
// memastikan bentuknya sama persis. Uang dalam bilangan bulat rupiah (Long), tidak pernah Double. Status dan metode
// memakai kode server (teks).

/** Hanya tiga metode ini (BYR-03); tidak ada kartu kredit, dompet digital lain, COD, atau payment gateway. */
object MetodeBayar {
    const val TRANSFER = "TRANSFER"
    const val QRIS = "QRIS"
    const val TUNAI = "TUNAI"
}

object StatusPembayaran {
    const val MENUNGGU = "MENUNGGU_VERIFIKASI"
    const val TERVERIFIKASI = "TERVERIFIKASI"
    const val DITOLAK = "DITOLAK"
}

object StatusRefund {
    const val MENUNGGU = "MENUNGGU_PERSETUJUAN"
    const val DISETUJUI = "DISETUJUI"
    const val DITOLAK = "DITOLAK"
    const val DITRANSFER = "DITRANSFER"
}

object SumberCocok {
    const val MUTASI_REKENING = "MUTASI_REKENING"
    const val TUTUP_KASIR = "TUTUP_KASIR"
}

/** Tipe foto bukti yang diterima server. */
val TIPE_BERKAS_BUKTI = setOf("image/jpeg", "image/png", "image/webp")

@Serializable
data class OrangBayar(val id: String, val nama: String)

@Serializable
data class PesananBayar(
    val id: String,
    val nomor: String,
    val judul: String,
    val pelanggan: OrangBayar,
    val status: String
)

@Serializable
data class BuktiBayar(val id: String, val tipe: String, val ukuranByte: Long, val url: String, val diunggahPada: String)

@Serializable
data class RekeningTujuan(val id: String, val label: String)

@Serializable
data class TindakanBayar(
    val kode: String,
    val label: String,
    val butuhAlasan: Boolean,
    val boleh: Boolean,
    val alasanTidakBoleh: String?
)

@Serializable
data class RingkasPembayaran(
    val id: String,
    val demo: Boolean,
    val pesanan: PesananBayar,
    val jenis: String,
    val metode: String,
    val nominalRp: Long,
    val tanggalBayar: String,
    val status: String,
    val dibalik: Boolean,
    val jumlahBukti: Int,
    val dicatatOleh: OrangBayar,
    val dicatatPada: String,
    val bolehVerifikasi: Boolean,
    val alasanTidakBolehVerifikasi: String?
)

@Serializable
data class VerifikasiBayar(val oleh: OrangBayar, val pada: String, val sumber: String?, val alasanTolak: String?)

@Serializable
data class PembalikBayar(val id: String, val alasan: String, val oleh: OrangBayar, val pada: String)

@Serializable
data class DetailPembayaran(
    val id: String,
    val demo: Boolean,
    val versiData: Int,
    val pesanan: PesananBayar,
    val jenis: String,
    val metode: String,
    val nominalRp: Long,
    val tanggalBayar: String,
    val rekeningTujuan: RekeningTujuan?,
    val namaPengirim: String?,
    val catatan: String?,
    val bukti: List<BuktiBayar>,
    val status: String,
    val dicatatOleh: OrangBayar,
    val dicatatPada: String,
    val verifikasi: VerifikasiBayar?,
    val pembalik: PembalikBayar?,
    val tindakan: List<TindakanBayar>
)

@Serializable
data class ResponsPembayaran(val pembayaran: DetailPembayaran)

@Serializable
data class RingkasanDaftar(val jumlah: Int, val totalRp: Long)

@Serializable
data class ResponsDaftarPembayaran(
    val pembayaran: List<RingkasPembayaran>,
    val kursorBerikutnya: String?,
    val ringkasan: RingkasanDaftar
)

@Serializable
data class RingkasRefund(
    val id: String,
    val demo: Boolean,
    val nominalUsulanRp: Long,
    val nominalDisetujuiRp: Long?,
    val alasan: String,
    val status: String,
    val diajukanOleh: OrangBayar,
    val diajukanPada: String
)

@Serializable
data class MetodeTersedia(val kode: String, val tersedia: Boolean, val alasanTidakTersedia: String?)

@Serializable
data class KeuanganPesanan(
    val demo: Boolean,
    val pesanan: PesananBayar,
    val totalRp: Long,
    val terverifikasiRp: Long,
    val menungguVerifikasiRp: Long,
    val direfundRp: Long,
    val sisaRp: Long,
    val kelebihanRp: Long,
    val dpSyaratRp: Long,
    val dpTerverifikasi: Boolean,
    val pembayaran: List<RingkasPembayaran>,
    val refund: List<RingkasRefund>,
    val metode: List<MetodeTersedia>,
    val rekeningTujuan: List<RekeningTujuan>,
    val bolehCatat: Boolean,
    val alasanTidakBolehCatat: String?,
    val bolehAjukanRefund: Boolean,
    val alasanTidakBolehRefund: String?,
    val batasRefundRp: Long
)

@Serializable
data class ResponsKeuanganPesanan(val keuangan: KeuanganPesanan)

@Serializable
data class TransferRefund(val oleh: OrangBayar, val pada: String, val tanggalTransfer: String, val catatan: String?)

@Serializable
data class DetailRefund(
    val refund: RingkasRefund,
    val versiData: Int,
    val pesanan: PesananBayar,
    val persetujuanId: String,
    val alasanDitolak: String?,
    val transfer: TransferRefund?,
    val bukti: List<BuktiBayar>,
    val tindakan: List<TindakanBayar>
)

@Serializable
data class ResponsRefund(val refund: DetailRefund)

@Serializable
data class PermintaanCatatPembayaran(
    val kunciIdempotensi: String,
    val metode: String,
    val nominalRp: Long,
    val tanggalBayar: String,
    val rekeningTujuanId: String?,
    val namaPengirim: String?,
    val catatan: String?,
    val jumlahBuktiDirencanakan: Int
)

@Serializable
data class PermintaanVerifikasi(
    val kunciIdempotensi: String,
    val versiData: Int,
    val hasil: String,
    val sumber: String?,
    val alasan: String?
)

@Serializable
data class PermintaanBalik(val kunciIdempotensi: String, val versiData: Int, val alasan: String)

@Serializable
data class PermintaanAjukanRefund(val kunciIdempotensi: String, val nominalUsulanRp: Long, val alasan: String)

@Serializable
data class PermintaanCatatTransferRefund(
    val kunciIdempotensi: String,
    val versiData: Int,
    val tanggalTransfer: String,
    val catatan: String?,
    val jumlahBuktiDirencanakan: Int
)

/** Repositori pembayaran. Layar hanya mengenal antarmuka ini; sumbernya dipilih `PabrikRepositori`. */
interface PembayaranRepository {
    suspend fun keuangan(pesananId: String): HasilData<ResponsKeuanganPesanan>

    /** Ketukan ganda dengan kunci idempotensi yang sama hanya tercatat sekali. */
    suspend fun catat(pesananId: String, permintaan: PermintaanCatatPembayaran): HasilData<ResponsPembayaran>

    suspend fun daftar(status: String?, metode: String?, kursor: String?): HasilData<ResponsDaftarPembayaran>

    suspend fun detail(id: String): HasilData<ResponsPembayaran>

    suspend fun verifikasi(id: String, permintaan: PermintaanVerifikasi): HasilData<ResponsPembayaran>

    suspend fun balik(id: String, permintaan: PermintaanBalik): HasilData<ResponsPembayaran>

    suspend fun ajukanRefund(pesananId: String, permintaan: PermintaanAjukanRefund): HasilData<ResponsRefund>

    suspend fun detailRefund(id: String): HasilData<ResponsRefund>

    suspend fun catatTransferRefund(id: String, permintaan: PermintaanCatatTransferRefund): HasilData<ResponsRefund>
}

/** Pengirim satu foto bukti ke server; dipanggil antrean unggah sampai berhasil (lihat [AntreanBukti]). */
fun interface PengirimBukti {
    suspend fun kirim(bukti: BuktiTertunda, isi: ByteArray): HasilData<Unit>
}

/** Endpoint pembayaran untuk Retrofit. */
interface LayananPembayaranApi {
    @GET("api/v1/pesanan/{id}/pembayaran")
    suspend fun keuangan(@Path("id") id: String): Response<ResponsKeuanganPesanan>

    @POST("api/v1/pesanan/{id}/pembayaran")
    suspend fun catat(@Path("id") id: String, @Body permintaan: PermintaanCatatPembayaran): Response<ResponsPembayaran>

    @GET("api/v1/pembayaran")
    suspend fun daftar(
        @Query("status") status: String?,
        @Query("metode") metode: String?,
        @Query("kursor") kursor: String?
    ): Response<ResponsDaftarPembayaran>

    @GET("api/v1/pembayaran/{id}")
    suspend fun detail(@Path("id") id: String): Response<ResponsPembayaran>

    @POST("api/v1/pembayaran/{id}/verifikasi")
    suspend fun verifikasi(@Path("id") id: String, @Body permintaan: PermintaanVerifikasi): Response<ResponsPembayaran>

    @POST("api/v1/pembayaran/{id}/pembalik")
    suspend fun balik(@Path("id") id: String, @Body permintaan: PermintaanBalik): Response<ResponsPembayaran>

    @POST("api/v1/pembayaran/{id}/bukti")
    suspend fun unggahBukti(@Path("id") id: String, @Body isi: okhttp3.RequestBody): Response<ResponsPembayaran>

    @POST("api/v1/pesanan/{id}/refund")
    suspend fun ajukanRefund(@Path("id") id: String, @Body permintaan: PermintaanAjukanRefund): Response<ResponsRefund>

    @GET("api/v1/refund/{id}")
    suspend fun detailRefund(@Path("id") id: String): Response<ResponsRefund>

    @POST("api/v1/refund/{id}/transfer")
    suspend fun catatTransferRefund(
        @Path("id") id: String,
        @Body permintaan: PermintaanCatatTransferRefund
    ): Response<ResponsRefund>

    @POST("api/v1/refund/{id}/bukti")
    suspend fun unggahBuktiRefund(@Path("id") id: String, @Body isi: okhttp3.RequestBody): Response<ResponsRefund>
}

/** Jawaban bila foto progres SPK salah dikirim ke pengirim pembayaran; pabrik meneruskannya ke pengirim SPK. */
internal val BUKAN_PEMBAYARAN = HasilData.Galat(400, "VALIDASI_GAGAL", "Foto progres SPK bukan bukti pembayaran.")

class ApiPembayaranRepository(private val api: LayananPembayaranApi) :
    PembayaranRepository,
    PengirimBukti {
    override suspend fun keuangan(pesananId: String) = panggilApi { api.keuangan(pesananId) }

    override suspend fun catat(pesananId: String, permintaan: PermintaanCatatPembayaran) =
        panggilApi { api.catat(pesananId, permintaan) }

    override suspend fun daftar(status: String?, metode: String?, kursor: String?) =
        panggilApi { api.daftar(status, metode, kursor) }

    override suspend fun detail(id: String) = panggilApi { api.detail(id) }

    override suspend fun verifikasi(id: String, permintaan: PermintaanVerifikasi) =
        panggilApi { api.verifikasi(id, permintaan) }

    override suspend fun balik(id: String, permintaan: PermintaanBalik) = panggilApi { api.balik(id, permintaan) }

    override suspend fun ajukanRefund(pesananId: String, permintaan: PermintaanAjukanRefund) =
        panggilApi { api.ajukanRefund(pesananId, permintaan) }

    override suspend fun detailRefund(id: String) = panggilApi { api.detailRefund(id) }

    override suspend fun catatTransferRefund(id: String, permintaan: PermintaanCatatTransferRefund) =
        panggilApi { api.catatTransferRefund(id, permintaan) }

    override suspend fun kirim(bukti: BuktiTertunda, isi: ByteArray): HasilData<Unit> {
        val badan = isi.toRequestBody(bukti.tipe.toMediaType())
        val hasil = when (bukti.jenis) {
            JenisBukti.PEMBAYARAN -> panggilApi { api.unggahBukti(bukti.targetId, badan) }
            JenisBukti.REFUND -> panggilApi { api.unggahBuktiRefund(bukti.targetId, badan) }
            JenisBukti.PROGRES_SPK -> return BUKAN_PEMBAYARAN
        }
        return when (hasil) {
            is HasilData.Berhasil -> HasilData.Berhasil(Unit)
            is HasilData.Galat -> hasil
        }
    }
}
