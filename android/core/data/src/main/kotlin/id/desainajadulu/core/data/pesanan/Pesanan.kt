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

// Model mengikuti `server/src/kontrak/pesanan/kontrak.ts` (F-034; PSN-02 sampai PSN-05, PSN-09). Tes data contoh
// memastikan bentuknya sama persis. Uang dalam bilangan bulat rupiah (Long), tidak pernah Double. Status memakai
// kode server (teks) agar status baru dari server tidak membuat aplikasi gagal membaca data.

object JalurPesanan {
    const val CETAK = "CETAK"
    const val PROYEK = "PROYEK"
    const val GABUNGAN = "GABUNGAN"
}

object SaringanTenggat {
    const val HARI_INI = "HARI_INI"
    const val TUJUH_HARI = "TUJUH_HARI"
}

/** Status yang tidak termasuk "Semua aktif" di daftar pesanan. */
val STATUS_TUTUP = setOf("SELESAI", "DIBATALKAN")

/**
 * Status asal yang sah untuk setiap tindakan (PRD 5.2), salinan `TINDAKAN_SAH` di kontrak server. Dipakai repositori
 * palsu untuk meniru mesin status; server tetap pemeriksa akhir.
 */
val TINDAKAN_SAH: Map<String, Set<String>> = mapOf(
    "MULAI_DESAIN" to setOf("MENUNGGU_DP"),
    "MULAI_PRODUKSI" to setOf("MENUNGGU_DP", "MENUNGGU_PERSETUJUAN_DESAIN"),
    "KIRIM_DRAF_DESAIN" to setOf("PROSES_DESAIN"),
    "MINTA_REVISI_DESAIN" to setOf("MENUNGGU_PERSETUJUAN_DESAIN"),
    "SELESAI_PRODUKSI" to setOf("PRODUKSI"),
    "PERLU_PERBAIKAN" to setOf("QC"),
    "SELESAI_PERBAIKAN" to setOf("PERBAIKAN"),
    "LULUS_QC" to setOf("QC"),
    "TUTUP_PESANAN" to setOf("SIAP_DISERAHKAN"),
    "AJUKAN_PEMBATALAN" to setOf("PENAWARAN_TERKIRIM", "MENUNGGU_DP", "PROSES_DESAIN", "PRODUKSI")
)

@Serializable
data class OrangPesanan(val id: String, val nama: String)

@Serializable
data class PenanggungJawab(val id: String, val nama: String, val peran: String)

@Serializable
data class RingkasBayar(val totalRp: Long, val sisaRp: Long, val dpTerverifikasi: Boolean)

@Serializable
data class StatusPekerjaanRingkas(val jalur: String, val status: String)

@Serializable
data class RingkasPesanan(
    val id: String,
    val nomor: String,
    val demo: Boolean,
    val jalur: String,
    val judul: String,
    val pelanggan: OrangPesanan,
    val status: String,
    val pekerjaan: List<StatusPekerjaanRingkas>,
    val tenggat: String?,
    val terlambat: Boolean,
    val penanggungJawab: PenanggungJawab?,
    /** `null` bila peran tidak boleh melihat pembayaran. */
    val pembayaran: RingkasBayar?,
    val diubahPada: String
)

@Serializable
data class ResponsDaftarPesanan(
    val pesanan: List<RingkasPesanan>,
    val kursorBerikutnya: String?,
    val pilihanPenanggungJawab: List<PenanggungJawab>
)

/** Saringan daftar pesanan (PSN-09). Nilai `null` berarti saringan itu tidak dipakai. */
data class KueriDaftarPesanan(
    val status: String? = null,
    val jalur: String? = null,
    val penanggungJawab: String? = null,
    val tenggat: String? = null,
    val terlambat: Boolean = false,
    val cari: String? = null,
    val kursor: String? = null
)

@Serializable
data class ItemPekerjaan(
    val id: String,
    val nama: String,
    val spesifikasi: String?,
    val jumlah: String,
    /** `null` bila peran tidak boleh melihat harga. */
    val subtotalRp: Long?
)

@Serializable
data class Pekerjaan(
    val id: String,
    val jalur: String,
    val status: String,
    val penanggungJawab: PenanggungJawab?,
    val item: List<ItemPekerjaan>
)

@Serializable
data class RiwayatStatus(
    val status: String,
    val jalur: String?,
    val pada: String,
    val oleh: OrangPesanan?,
    val catatan: String?
)

@Serializable
data class PembayaranPesanan(
    val id: String,
    val jenis: String,
    val nominalRp: Long,
    val metode: String,
    val status: String,
    val dicatatPada: String
)

@Serializable
data class RincianBayar(
    /** Jumlah harga baris + biaya tambahan - diskon (salinan versi penawaran). */
    val totalRp: Long,
    val biayaTambahanRp: Long,
    val diskonRp: Long,
    val terverifikasiRp: Long,
    val menungguVerifikasiRp: Long,
    val sisaRp: Long,
    val dpSyaratRp: Long,
    val dpTerverifikasi: Boolean,
    val riwayat: List<PembayaranPesanan>
)

@Serializable
data class TindakanPesanan(
    val kode: String,
    val label: String,
    val pekerjaanId: String?,
    val butuhAlasan: Boolean,
    val boleh: Boolean,
    val alasanTidakBoleh: String?
)

@Serializable
data class RujukanPenawaran(val id: String, val nomor: String, val versi: Int)

@Serializable
data class DetailPesanan(
    val id: String,
    val nomor: String,
    val demo: Boolean,
    val versiData: Int,
    val jalur: String,
    val judul: String,
    val asal: String,
    val penawaran: RujukanPenawaran?,
    val pelanggan: OrangPesanan,
    val status: String,
    val tenggat: String?,
    val terlambat: Boolean,
    val penanggungJawab: PenanggungJawab?,
    val pekerjaan: List<Pekerjaan>,
    val riwayat: List<RiwayatStatus>,
    val pembayaran: RincianBayar?,
    val tindakan: List<TindakanPesanan>,
    val catatan: String?,
    val bolehUbahCatatan: Boolean,
    val dibuatPada: String,
    val diubahPada: String
)

@Serializable
data class ResponsPesanan(val pesanan: DetailPesanan)

@Serializable
data class PermintaanTindakanPesanan(
    val kunciIdempotensi: String,
    val versiData: Int,
    val kode: String,
    val pekerjaanId: String?,
    val alasan: String?
)

@Serializable
data class PermintaanUbahCatatan(val kunciIdempotensi: String, val versiData: Int, val catatan: String?)

/** Repositori pesanan. Layar hanya mengenal antarmuka ini; sumbernya dipilih `PabrikRepositori`. */
interface PesananRepository {
    suspend fun daftar(kueri: KueriDaftarPesanan): HasilData<ResponsDaftarPesanan>

    suspend fun detail(id: String): HasilData<ResponsPesanan>

    /** Memindahkan status lewat transisi sah; ketukan ganda dengan kunci yang sama tidak dijalankan dua kali. */
    suspend fun tindakan(id: String, permintaan: PermintaanTindakanPesanan): HasilData<ResponsPesanan>

    suspend fun ubahCatatan(id: String, permintaan: PermintaanUbahCatatan): HasilData<ResponsPesanan>
}

/** Endpoint pesanan untuk Retrofit. */
interface LayananPesananApi {
    @Suppress("LongParameterList") // Satu parameter per saringan kontrak.
    @GET("api/v1/pesanan")
    suspend fun daftar(
        @Query("status") status: String?,
        @Query("jalur") jalur: String?,
        @Query("penanggungJawab") penanggungJawab: String?,
        @Query("tenggat") tenggat: String?,
        @Query("terlambat") terlambat: String?,
        @Query("cari") cari: String?,
        @Query("kursor") kursor: String?
    ): Response<ResponsDaftarPesanan>

    @GET("api/v1/pesanan/{id}")
    suspend fun detail(@Path("id") id: String): Response<ResponsPesanan>

    @POST("api/v1/pesanan/{id}/tindakan")
    suspend fun tindakan(@Path("id") id: String, @Body permintaan: PermintaanTindakanPesanan): Response<ResponsPesanan>

    @PUT("api/v1/pesanan/{id}/catatan")
    suspend fun ubahCatatan(@Path("id") id: String, @Body permintaan: PermintaanUbahCatatan): Response<ResponsPesanan>
}

class ApiPesananRepository(private val api: LayananPesananApi) : PesananRepository {
    override suspend fun daftar(kueri: KueriDaftarPesanan) = panggilApi {
        api.daftar(
            kueri.status,
            kueri.jalur,
            kueri.penanggungJawab,
            kueri.tenggat,
            if (kueri.terlambat) "ya" else null,
            kueri.cari?.trim()?.ifEmpty { null },
            kueri.kursor
        )
    }

    override suspend fun detail(id: String) = panggilApi { api.detail(id) }

    override suspend fun tindakan(id: String, permintaan: PermintaanTindakanPesanan) =
        panggilApi { api.tindakan(id, permintaan) }

    override suspend fun ubahCatatan(id: String, permintaan: PermintaanUbahCatatan) =
        panggilApi { api.ubahCatatan(id, permintaan) }
}
