package id.desainajadulu.core.data.kasir

import id.desainajadulu.core.data.HasilData
import id.desainajadulu.core.data.contoh.PembacaContoh
import id.desainajadulu.core.data.panggilApi
import kotlinx.serialization.KSerializer
import kotlinx.serialization.Serializable
import retrofit2.Response
import retrofit2.http.Body
import retrofit2.http.GET
import retrofit2.http.POST
import retrofit2.http.Path
import retrofit2.http.Query

// Model mengikuti `server/src/kontrak/kasir-pelunasan/kontrak.ts` (TASK-118, keputusan N39 dan N60).
// Semua angka dihitung server; aplikasi hanya menampilkan dan mengirim pembayaran ke sesi kasir yang dibuka.

/** Pesanan proyek di hasil cari. [pelanggan] `null` = "Pelanggan umum". [status] memakai kode status PRD 5.2. */
@Serializable
data class PesananPelunasan(
    val id: String,
    val nomor: String,
    val pelanggan: String?,
    val status: String,
    val totalRp: Long,
    /** Total dikurangi pembayaran terverifikasi dan yang menunggu verifikasi. */
    val sisaRp: Long
)

/** Invoice terbit yang masih punya sisa. [jenis]: `DP`, `TERMIN`, atau `PELUNASAN`. */
@Serializable
data class InvoicePelunasan(
    val id: String,
    val nomor: String,
    val jenis: String,
    val urutan: Int,
    val nominalRp: Long,
    val terbayarRp: Long,
    val sisaRp: Long
)

@Serializable
data class RingkasanPelunasan(
    val totalRp: Long,
    val terverifikasiRp: Long,
    val menungguRp: Long,
    val sisaRp: Long,
    val kelebihanRp: Long
)

/** Pembayaran tercatat. [diKasir] `true` bila diterima di kasir. */
@Serializable
data class PembayaranPelunasan(
    val id: String,
    val metode: String,
    val nominalRp: Long,
    val status: String,
    val diKasir: Boolean,
    val dicatatPada: String
)

/** Serah terima; terkunci (dengan [alasan]) selama sisa tagihan belum nol. */
@Serializable
data class SerahTerimaPelunasan(val boleh: Boolean, val alasan: String?)

@Serializable
data class TagihanPelunasan(
    val pesanan: PesananPelunasan,
    val invoice: List<InvoicePelunasan>,
    val ringkasan: RingkasanPelunasan,
    val pembayaran: List<PembayaranPelunasan>,
    /** Pelanggan terdaftar: kelebihan bayar bisa menjadi saldo pelanggan. */
    val bolehKelebihan: Boolean,
    val bolehBayar: Boolean,
    val alasanTidakBolehBayar: String?,
    val serahTerima: SerahTerimaPelunasan
)

@Serializable
data class ResponsCariPelunasan(val pesanan: List<PesananPelunasan>)

@Serializable
data class ResponsTagihanPelunasan(val tagihan: TagihanPelunasan)

/** [diterimaRp] wajib untuk `TUNAI` dan `null` untuk `QRIS` atau `TRANSFER`. */
@Serializable
data class PermintaanBayarPelunasan(
    val kunciIdempotensi: String,
    val sesiId: String,
    val metode: String,
    val nominalRp: Long,
    val diterimaRp: Long?
)

@Serializable
data class HasilBayarPelunasan(
    val id: String,
    val metode: String,
    val nominalRp: Long,
    val diterimaRp: Long?,
    val kembalianRp: Long?,
    val status: String,
    /** Bagian nominal di atas sisa tagihan; menjadi saldo pelanggan setelah terverifikasi. */
    val kelebihanRp: Long
)

@Serializable
data class ResponsBayarPelunasan(val tagihan: TagihanPelunasan, val pembayaran: HasilBayarPelunasan)

/** Repositori pelunasan kasir; sumbernya dipilih `PabrikRepositori`. */
interface PelunasanKasirRepository {
    /** `true` bila jawaban dari server sungguhan; `false` untuk data contoh. */
    val sumberResmi: Boolean get() = false

    suspend fun cari(kata: String): HasilData<ResponsCariPelunasan>

    suspend fun tagihan(pesananId: String): HasilData<ResponsTagihanPelunasan>

    suspend fun bayar(pesananId: String, permintaan: PermintaanBayarPelunasan): HasilData<ResponsBayarPelunasan>
}

/** Repositori palsu dari data contoh kontrak. [skenario] mengunci jawaban per endpoint untuk tes dan tinjauan. */
class FakePelunasanKasirRepository(
    private val pembaca: PembacaContoh = PembacaContoh(),
    private val skenario: Map<String, String> = emptyMap()
) : PelunasanKasirRepository {
    override suspend fun cari(kata: String): HasilData<ResponsCariPelunasan> =
        jawab("cariPelunasanKasir", ResponsCariPelunasan.serializer())

    override suspend fun tagihan(pesananId: String): HasilData<ResponsTagihanPelunasan> =
        jawab("tagihanPelunasanKasir", ResponsTagihanPelunasan.serializer())

    override suspend fun bayar(
        pesananId: String,
        permintaan: PermintaanBayarPelunasan
    ): HasilData<ResponsBayarPelunasan> = jawab(
        "bayarPelunasanKasir",
        ResponsBayarPelunasan.serializer(),
        if (permintaan.metode == "TUNAI") null else "qris"
    )

    private fun <T> jawab(endpoint: String, serializer: KSerializer<T>, bawaan: String? = null): HasilData<T> =
        pembaca.jawab(MODUL, endpoint, skenario[endpoint] ?: bawaan, serializer)

    private companion object {
        const val MODUL = "kasir-pelunasan"
    }
}

/** Endpoint pelunasan kasir untuk Retrofit. */
interface LayananPelunasanKasirApi {
    @GET("api/v1/kasir/pelunasan")
    suspend fun cari(@Query("q") kata: String): Response<ResponsCariPelunasan>

    @GET("api/v1/kasir/pelunasan/{id}")
    suspend fun tagihan(@Path("id") pesananId: String): Response<ResponsTagihanPelunasan>

    @POST("api/v1/kasir/pelunasan/{id}/bayar")
    suspend fun bayar(
        @Path("id") pesananId: String,
        @Body permintaan: PermintaanBayarPelunasan
    ): Response<ResponsBayarPelunasan>
}

class ApiPelunasanKasirRepository(private val api: LayananPelunasanKasirApi) : PelunasanKasirRepository {
    override val sumberResmi: Boolean = true

    override suspend fun cari(kata: String): HasilData<ResponsCariPelunasan> = panggilApi { api.cari(kata) }

    override suspend fun tagihan(pesananId: String): HasilData<ResponsTagihanPelunasan> =
        panggilApi { api.tagihan(pesananId) }

    override suspend fun bayar(
        pesananId: String,
        permintaan: PermintaanBayarPelunasan
    ): HasilData<ResponsBayarPelunasan> = panggilApi { api.bayar(pesananId, permintaan) }
}
