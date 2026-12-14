package id.desainajadulu.core.data.kasir

import id.desainajadulu.core.data.HasilData
import id.desainajadulu.core.data.contoh.PembacaContoh
import id.desainajadulu.core.data.panggilApi
import kotlinx.serialization.KSerializer
import kotlinx.serialization.SerialName
import kotlinx.serialization.Serializable
import retrofit2.Response
import retrofit2.http.Body
import retrofit2.http.GET
import retrofit2.http.POST
import retrofit2.http.Path
import retrofit2.http.Query

// Model mengikuti `server/src/kontrak/kasir-void/kontrak.ts` (TASK-117, keputusan Owner N21).
// Void tidak menghapus apa pun: yang disetujui mencatat pembayaran pembalik dan menandai transaksi dibatalkan.

/** Salinan ringkas transaksi yang dimintakan void. */
@Serializable
data class TransaksiVoid(
    val id: String,
    val nomor: String,
    val totalRp: Long,
    val metode: String,
    val dibuatPada: String
)

@Serializable
data class KeputusanVoid(val oleh: OrangKasir, val pada: String, val catatan: String?)

/**
 * Pengajuan void. [status]: `MENUNGGU`, `DISETUJUI`, `DITOLAK`, atau `KEDALUWARSA` (kasir ditutup sebelum
 * diputuskan). [peranPenyetuju]: `MANAGER` atau `OWNER`; Owner selalu boleh. [bolehDiputuskan] dihitung server untuk
 * pengguna yang meminta.
 */
@Serializable
data class PengajuanVoid(
    val id: String,
    val transaksi: TransaksiVoid,
    val sesiId: String,
    val alasan: String,
    val status: String,
    val diajukanOleh: OrangKasir,
    val diajukanPada: String,
    val peranPenyetuju: String,
    val keputusan: KeputusanVoid?,
    /** Tunai yang diambil dari laci; hanya untuk void tunai yang disetujui. */
    val uangDikembalikanRp: Long?,
    val bolehDiputuskan: Boolean
)

/** Satu transaksi di daftar transaksi sesi kasir. */
@Serializable
data class TransaksiSesi(
    val id: String,
    val nomor: String,
    val dibuatPada: String,
    /** `null` = "Pelanggan umum". */
    val pelanggan: String?,
    val ringkasanBarang: String,
    val totalRp: Long,
    val metode: String,
    val dibatalkan: Boolean,
    /** Pengajuan void terakhir; `null` bila belum pernah diajukan. */
    @SerialName("void") val pengajuanVoid: PengajuanVoid?,
    val bolehDiajukanVoid: Boolean
)

@Serializable
data class ResponsTransaksiSesi(val transaksi: List<TransaksiSesi>)

@Serializable
data class ResponsPengajuanVoid(@SerialName("void") val pengajuan: PengajuanVoid)

@Serializable
data class ResponsDaftarVoid(@SerialName("void") val pengajuan: List<PengajuanVoid>)

@Serializable
data class PermintaanAjukanVoid(val kunciIdempotensi: String, val alasan: String)

/** [keputusan]: `SETUJUI` atau `TOLAK`; [catatan] wajib untuk `TOLAK`. */
@Serializable
data class PermintaanKeputusanVoid(val kunciIdempotensi: String, val keputusan: String, val catatan: String?)

/** Repositori void kasir; sumbernya dipilih `PabrikRepositori`. */
interface VoidKasirRepository {
    /** `true` bila jawaban dari server sungguhan; `false` untuk data contoh yang diubah di HP saja. */
    val sumberResmi: Boolean get() = false

    suspend fun transaksiSesi(sesiId: String): HasilData<ResponsTransaksiSesi>

    suspend fun ajukan(transaksiId: String, permintaan: PermintaanAjukanVoid): HasilData<ResponsPengajuanVoid>

    /** [status] `MENUNGGU` untuk antrean persetujuan; `null` untuk semua. */
    suspend fun daftar(status: String? = null): HasilData<ResponsDaftarVoid>

    suspend fun putuskan(id: String, permintaan: PermintaanKeputusanVoid): HasilData<ResponsPengajuanVoid>
}

/** Repositori palsu dari data contoh kontrak. [skenario] mengunci jawaban per endpoint untuk tes dan tinjauan. */
class FakeVoidKasirRepository(
    private val pembaca: PembacaContoh = PembacaContoh(),
    private val skenario: Map<String, String> = emptyMap()
) : VoidKasirRepository {
    override suspend fun transaksiSesi(sesiId: String): HasilData<ResponsTransaksiSesi> =
        jawab("transaksiSesiKasir", ResponsTransaksiSesi.serializer())

    override suspend fun ajukan(
        transaksiId: String,
        permintaan: PermintaanAjukanVoid
    ): HasilData<ResponsPengajuanVoid> = jawab("ajukanVoidKasir", ResponsPengajuanVoid.serializer())

    override suspend fun daftar(status: String?): HasilData<ResponsDaftarVoid> =
        jawab("daftarVoidKasir", ResponsDaftarVoid.serializer())

    override suspend fun putuskan(id: String, permintaan: PermintaanKeputusanVoid): HasilData<ResponsPengajuanVoid> =
        jawab(
            "putuskanVoidKasir",
            ResponsPengajuanVoid.serializer(),
            if (permintaan.keputusan == "TOLAK") "tolak" else null
        )

    private fun <T> jawab(endpoint: String, serializer: KSerializer<T>, bawaan: String? = null): HasilData<T> =
        pembaca.jawab(MODUL, endpoint, skenario[endpoint] ?: bawaan, serializer)

    private companion object {
        const val MODUL = "kasir-void"
    }
}

/** Endpoint void kasir untuk Retrofit. */
interface LayananVoidKasirApi {
    @GET("api/v1/kasir/sesi/{id}/transaksi")
    suspend fun transaksiSesi(@Path("id") sesiId: String): Response<ResponsTransaksiSesi>

    @POST("api/v1/kasir/transaksi/{id}/void")
    suspend fun ajukan(
        @Path("id") transaksiId: String,
        @Body permintaan: PermintaanAjukanVoid
    ): Response<ResponsPengajuanVoid>

    @GET("api/v1/kasir/void")
    suspend fun daftar(@Query("status") status: String?): Response<ResponsDaftarVoid>

    @POST("api/v1/kasir/void/{id}/keputusan")
    suspend fun putuskan(
        @Path("id") id: String,
        @Body permintaan: PermintaanKeputusanVoid
    ): Response<ResponsPengajuanVoid>
}

class ApiVoidKasirRepository(private val api: LayananVoidKasirApi) : VoidKasirRepository {
    override val sumberResmi: Boolean = true

    override suspend fun transaksiSesi(sesiId: String): HasilData<ResponsTransaksiSesi> =
        panggilApi { api.transaksiSesi(sesiId) }

    override suspend fun ajukan(
        transaksiId: String,
        permintaan: PermintaanAjukanVoid
    ): HasilData<ResponsPengajuanVoid> = panggilApi { api.ajukan(transaksiId, permintaan) }

    override suspend fun daftar(status: String?): HasilData<ResponsDaftarVoid> = panggilApi { api.daftar(status) }

    override suspend fun putuskan(id: String, permintaan: PermintaanKeputusanVoid): HasilData<ResponsPengajuanVoid> =
        panggilApi { api.putuskan(id, permintaan) }
}
