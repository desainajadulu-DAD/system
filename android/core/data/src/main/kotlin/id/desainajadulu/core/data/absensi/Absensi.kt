package id.desainajadulu.core.data.absensi

import id.desainajadulu.core.data.HasilData
import id.desainajadulu.core.data.panggilApi
import kotlinx.serialization.Serializable
import retrofit2.Response
import retrofit2.http.Body
import retrofit2.http.GET
import retrofit2.http.POST
import retrofit2.http.Query

// Model mengikuti `server/src/kontrak/absensi/kontrak.ts` (F-073; ABS-01 sampai ABS-04). Tes data contoh memastikan
// bentuknya sama persis. Karyawan tidak menerima swafoto, koordinat, titik kerja, atau radius (ABS-03, N3).

object JenisAbsen {
    const val MASUK = "MASUK"
    const val PULANG = "PULANG"
}

object JenisLokasiAbsen {
    const val TOKO = "TOKO"
    const val WORKSHOP = "WORKSHOP"
    const val PROYEK = "PROYEK"
}

object StatusHariAbsen {
    const val BELUM_ABSEN = "BELUM_ABSEN"
    const val BELUM_PULANG = "BELUM_PULANG"
    const val TEPAT_WAKTU = "TEPAT_WAKTU"
    const val TERLAMBAT = "TERLAMBAT"
    const val LIBUR = "LIBUR"
    const val IZIN = "IZIN"
    const val SAKIT = "SAKIT"
    const val CUTI = "CUTI"
    const val ALPA = "ALPA"
}

object KodeTindakanAbsen {
    const val ABSEN_MASUK = "ABSEN_MASUK"
    const val ABSEN_PULANG = "ABSEN_PULANG"
}

/** Batas teknis swafoto JPEG dalam base64, sama dengan kontrak. */
const val PANJANG_MAKS_SWAFOTO = 1_500_000

/** Panjang minimal swafoto base64; lebih pendek berarti foto rusak atau kosong. */
const val PANJANG_MIN_SWAFOTO = 100

/** Akurasi GPS terburuk yang diterima kontrak; di atasnya HP meminta pengambilan ulang. Bukan radius kerja. */
const val AKURASI_MAKS_METER = 200.0

@Serializable
data class KaryawanAbsen(val id: String, val nama: String)

@Serializable
data class JamKerja(val masuk: String, val pulang: String)

@Serializable
data class PemberitahuanPrivasi(
    val versi: String,
    val disetujui: Boolean,
    val disetujuiPada: String?,
    val butir: List<String>,
    val siapaMelihat: String,
    val disimpanUntuk: String
)

@Serializable
data class LokasiAbsen(val jenis: String, val nama: String, val spkNomor: String?)

@Serializable
data class CatatanAbsen(val waktu: String, val lokasi: LokasiAbsen, val terlambatMenit: Int?)

@Serializable
data class LokasiKerja(val id: String, val nama: String, val jenis: String)

@Serializable
data class SpkProyekAbsen(val id: String, val nomor: String, val judul: String)

@Serializable
data class TindakanAbsen(val kode: String, val label: String, val boleh: Boolean, val alasanTidakBoleh: String?)

@Serializable
data class HariIniAbsensi(
    val tanggal: String,
    val karyawan: KaryawanAbsen,
    val jamKerja: JamKerja?,
    val privasi: PemberitahuanPrivasi,
    val masuk: CatatanAbsen?,
    val pulang: CatatanAbsen?,
    val lokasiKerja: List<LokasiKerja>,
    val spkProyek: List<SpkProyekAbsen>,
    val tindakan: List<TindakanAbsen>
) {
    fun tindakan(kode: String): TindakanAbsen? = tindakan.firstOrNull { it.kode == kode }

    val libur: Boolean get() = jamKerja == null

    /** Jenis absen berikutnya yang boleh: masuk dulu, lalu pulang; null bila tidak ada. */
    val absenBerikutnya: String?
        get() = when {
            tindakan(KodeTindakanAbsen.ABSEN_MASUK)?.boleh == true -> JenisAbsen.MASUK
            tindakan(KodeTindakanAbsen.ABSEN_PULANG)?.boleh == true -> JenisAbsen.PULANG
            else -> null
        }
}

@Serializable
data class ResponsAbsensi(val absensi: HariIniAbsensi)

@Serializable
data class PermintaanPrivasiAbsensi(val kunciIdempotensi: String, val versi: String)

@Serializable
data class LokasiPerangkat(val lintang: Double, val bujur: Double, val akurasiMeter: Double)

@Serializable
data class PermintaanAbsen(
    val kunciIdempotensi: String,
    val jenis: String,
    val lokasi: LokasiPerangkat,
    val spkId: String?,
    val swafotoJpeg: String
)

@Serializable
data class RingkasanAbsensi(
    val hadir: Int,
    val terlambat: Int,
    val izin: Int,
    val sakit: Int,
    val cuti: Int,
    val alpa: Int
)

@Serializable
data class HariRiwayatAbsen(
    val tanggal: String,
    val status: String,
    val masuk: String?,
    val pulang: String?,
    val lokasi: LokasiAbsen?,
    val terlambatMenit: Int?
)

@Serializable
data class ResponsRiwayatAbsensi(val bulan: String, val ringkasan: RingkasanAbsensi, val hari: List<HariRiwayatAbsen>)

interface AbsensiRepository {
    suspend fun hariIni(): HasilData<ResponsAbsensi>

    suspend fun setujuiPrivasi(permintaan: PermintaanPrivasiAbsensi): HasilData<ResponsAbsensi>

    suspend fun absen(permintaan: PermintaanAbsen): HasilData<ResponsAbsensi>

    /** [bulan] `YYYY-MM`; null berarti bulan berjalan. */
    suspend fun riwayat(bulan: String?): HasilData<ResponsRiwayatAbsensi>
}

/** Endpoint absensi untuk Retrofit. */
interface LayananAbsensiApi {
    @GET("api/v1/absensi/hari-ini")
    suspend fun hariIni(): Response<ResponsAbsensi>

    @POST("api/v1/absensi/privasi")
    suspend fun setujuiPrivasi(@Body permintaan: PermintaanPrivasiAbsensi): Response<ResponsAbsensi>

    @POST("api/v1/absensi")
    suspend fun absen(@Body permintaan: PermintaanAbsen): Response<ResponsAbsensi>

    @GET("api/v1/absensi/riwayat")
    suspend fun riwayat(@Query("bulan") bulan: String?): Response<ResponsRiwayatAbsensi>
}

class ApiAbsensiRepository(private val api: LayananAbsensiApi) : AbsensiRepository {
    override suspend fun hariIni() = panggilApi { api.hariIni() }

    override suspend fun setujuiPrivasi(permintaan: PermintaanPrivasiAbsensi) = panggilApi {
        api.setujuiPrivasi(permintaan)
    }

    override suspend fun absen(permintaan: PermintaanAbsen) = panggilApi { api.absen(permintaan) }

    override suspend fun riwayat(bulan: String?) = panggilApi { api.riwayat(bulan) }
}
