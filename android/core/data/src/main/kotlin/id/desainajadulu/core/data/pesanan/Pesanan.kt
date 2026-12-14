package id.desainajadulu.core.data.pesanan

import id.desainajadulu.core.data.HasilData
import id.desainajadulu.core.data.panggilApi
import kotlinx.serialization.Serializable
import retrofit2.Response
import retrofit2.http.Body
import retrofit2.http.GET
import retrofit2.http.POST
import retrofit2.http.PUT
import retrofit2.http.Path
import retrofit2.http.Query

// Model mengikuti `server/src/kontrak/pesanan/kontrak.ts` (F-034; PSN-02, PSN-03, PSN-05, PSN-09). Tes data
// contoh memastikan bentuknya sama persis. Uang dalam bilangan bulat rupiah (Long), tidak pernah Double.

/** Jalur pesanan: `CETAK`, `PROYEK`, atau `GABUNGAN` (pekerjaan hanya `CETAK` atau `PROYEK`). */
object JalurPesanan {
    const val CETAK = "CETAK"
    const val PROYEK = "PROYEK"
    const val GABUNGAN = "GABUNGAN"
    val SEMUA = listOf(CETAK, PROYEK, GABUNGAN)
}

/** Saringan tenggat PSN-09, dihitung server dari tanggal hari ini (WIB). */
object SaringanTenggat {
    const val HARI_INI = "HARI_INI"
    const val MINGGU_INI = "MINGGU_INI"
    val SEMUA = listOf(HARI_INI, MINGGU_INI)
}

/** Kode tindakan di detail pesanan; server hanya mengirim tindakan yang boleh untuk peran pemanggil. */
object KodeTindakanPesanan {
    const val UBAH_STATUS = "UBAH_STATUS"
    const val UBAH_CATATAN = "UBAH_CATATAN"
}

@Serializable
data class OrangPesanan(val id: String, val nama: String)

/** Satu baris daftar pesanan. [totalRp] `null` untuk peran tanpa hak lihat pembayaran. */
@Serializable
data class RingkasanPesanan(
    val id: String,
    val nomor: String,
    val pelanggan: String,
    val status: String,
    val jalur: String,
    val tenggat: String?,
    val terlambat: Boolean,
    val hariTerlambat: Int,
    val penanggungJawab: OrangPesanan?,
    val totalRp: Long?,
    val versi: Int
)

@Serializable
data class RiwayatStatusPesanan(val status: String, val pada: String, val oleh: String?)

@Serializable
data class ItemPekerjaan(val id: String, val nama: String, val jumlah: String)

/** Pekerjaan satu jalur; pesanan gabungan punya dua (PSN-03). */
@Serializable
data class PekerjaanPesanan(val jalur: String, val status: String, val item: List<ItemPekerjaan>)

@Serializable
data class PembayaranPesanan(
    val totalRp: Long,
    val terverifikasiRp: Long,
    val sisaRp: Long,
    val menungguVerifikasi: Int
)

@Serializable
data class TindakanPesanan(val kode: String, val label: String, val statusTujuan: String?)

@Serializable
data class DetailPesanan(
    val id: String,
    val nomor: String,
    val pelanggan: String,
    val status: String,
    val jalur: String,
    val tenggat: String?,
    val terlambat: Boolean,
    val hariTerlambat: Int,
    val penanggungJawab: OrangPesanan?,
    val totalRp: Long?,
    val versi: Int,
    val dibuatPada: String,
    val riwayat: List<RiwayatStatusPesanan>,
    val pekerjaan: List<PekerjaanPesanan>,
    val pembayaran: PembayaranPesanan?,
    val catatan: String?,
    val tindakan: List<TindakanPesanan>
)

fun DetailPesanan.ringkas() = RingkasanPesanan(
    id, nomor, pelanggan, status, jalur, tenggat, terlambat, hariTerlambat, penanggungJawab, totalRp, versi
)

@Serializable
data class ResponsDaftarPesanan(
    val pesanan: List<RingkasanPesanan>,
    val penanggungJawab: List<OrangPesanan>,
    val diperbaruiPada: String
)

@Serializable
data class ResponsPesanan(val pesanan: DetailPesanan)

@Serializable
data class PermintaanUbahStatusPesanan(val kunciIdempotensi: String, val statusTujuan: String, val versi: Int)

@Serializable
data class PermintaanUbahCatatanPesanan(val catatan: String, val versi: Int)

/** Saringan daftar PSN-09; `null` berarti tidak disaring. */
data class SaringanPesanan(
    val status: String? = null,
    val jalur: String? = null,
    val penanggungJawabId: String? = null,
    val tenggat: String? = null,
    val hanyaTerlambat: Boolean = false,
    val cari: String = ""
) {
    val aktif: Boolean
        get() = status != null || jalur != null || penanggungJawabId != null || tenggat != null || hanyaTerlambat
}

interface PesananRepository {
    suspend fun daftar(saringan: SaringanPesanan): HasilData<ResponsDaftarPesanan>

    suspend fun detail(id: String): HasilData<ResponsPesanan>

    suspend fun ubahStatus(id: String, permintaan: PermintaanUbahStatusPesanan): HasilData<ResponsPesanan>

    suspend fun ubahCatatan(id: String, permintaan: PermintaanUbahCatatanPesanan): HasilData<ResponsPesanan>
}

interface LayananPesananApi {
    // Enam parameter kueri sesuai saringan PSN-09 di kontrak.
    @Suppress("LongParameterList")
    @GET("api/v1/pesanan")
    suspend fun daftar(
        @Query("status") status: String?,
        @Query("jalur") jalur: String?,
        @Query("penanggungJawabId") penanggungJawabId: String?,
        @Query("tenggat") tenggat: String?,
        @Query("terlambat") terlambat: String?,
        @Query("cari") cari: String?
    ): Response<ResponsDaftarPesanan>

    @GET("api/v1/pesanan/{id}")
    suspend fun detail(@Path("id") id: String): Response<ResponsPesanan>

    @POST("api/v1/pesanan/{id}/status")
    suspend fun ubahStatus(
        @Path("id") id: String,
        @Body permintaan: PermintaanUbahStatusPesanan
    ): Response<ResponsPesanan>

    @PUT("api/v1/pesanan/{id}/catatan")
    suspend fun ubahCatatan(
        @Path("id") id: String,
        @Body permintaan: PermintaanUbahCatatanPesanan
    ): Response<ResponsPesanan>
}

class ApiPesananRepository(private val api: LayananPesananApi) : PesananRepository {
    override suspend fun daftar(saringan: SaringanPesanan) = panggilApi {
        api.daftar(
            status = saringan.status,
            jalur = saringan.jalur,
            penanggungJawabId = saringan.penanggungJawabId,
            tenggat = saringan.tenggat,
            terlambat = if (saringan.hanyaTerlambat) "ya" else null,
            cari = saringan.cari.trim().ifEmpty { null }
        )
    }

    override suspend fun detail(id: String) = panggilApi { api.detail(id) }

    override suspend fun ubahStatus(id: String, permintaan: PermintaanUbahStatusPesanan) =
        panggilApi { api.ubahStatus(id, permintaan) }

    override suspend fun ubahCatatan(id: String, permintaan: PermintaanUbahCatatanPesanan) =
        panggilApi { api.ubahCatatan(id, permintaan) }
}
