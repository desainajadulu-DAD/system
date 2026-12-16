package id.desainajadulu.core.data.penawaran

import id.desainajadulu.core.data.HasilData
import id.desainajadulu.core.data.panggilApi
import kotlinx.serialization.Serializable
import retrofit2.Response
import retrofit2.http.Body
import retrofit2.http.GET
import retrofit2.http.POST
import retrofit2.http.PUT
import retrofit2.http.Path

// Model mengikuti `server/src/kontrak/penawaran/kontrak.ts` (F-030, F-031; PSN-10, PNW-01 sampai PNW-05).
// Tes data contoh memastikan bentuknya sama persis. Uang dalam bilangan bulat rupiah (Long), persen dalam
// basis poin (5000 = 50%), tidak pernah Double.

object JalurPenawaran {
    const val CETAK = "CETAK"
    const val PROYEK = "PROYEK"
    val SEMUA = listOf(CETAK, PROYEK)
}

object StatusPenawaran {
    const val DRAF = "DRAF"
    const val MENUNGGU_PERSETUJUAN_INTERNAL = "MENUNGGU_PERSETUJUAN_INTERNAL"
    const val TERKIRIM = "TERKIRIM"
    const val DISETUJUI = "DISETUJUI"
    const val DITOLAK = "DITOLAK"
    const val KEDALUWARSA = "KEDALUWARSA"

    /** Status yang masih boleh diubah; selebihnya terkunci (PNW-04). */
    val BISA_DIUBAH = setOf(DRAF, MENUNGGU_PERSETUJUAN_INTERNAL)
}

object JenisDiskon {
    const val NOMINAL = "NOMINAL"
    const val PERSEN = "PERSEN"
}

object SumberHarga {
    const val KATALOG = "KATALOG"
    const val MANUAL = "MANUAL"
}

/** 100% dalam basis poin. */
const val SERATUS_PERSEN_BP = 10_000

@Serializable
data class UkuranCm(val lebarCm: Int, val tinggiCm: Int)

@Serializable
data class RingkasPelangganPenawaran(val id: String, val nama: String, val namaUsaha: String?)

// ---------------------------------------------------------------------------------------------
// Inquiry
// ---------------------------------------------------------------------------------------------

@Serializable
data class SurveiLokasi(val alamat: String, val tautanMaps: String?, val jadwal: String, val catatan: String?)

@Serializable
data class PetugasSurvei(val id: String, val nama: String)

/** Survei lokasi pada rincian inquiry: isian staf ditambah status dan petugas (TASK-030). */
@Serializable
data class SurveiInquiry(
    val alamat: String,
    val tautanMaps: String?,
    val jadwal: String,
    val catatan: String?,
    val status: String,
    val petugas: PetugasSurvei?
)

@Serializable
data class IsianItemInquiry(
    val jalur: String,
    val kodeProduk: String?,
    val idVarian: String?,
    val deskripsi: String,
    val ukuran: UkuranCm?,
    val jumlah: Int,
    val satuan: String,
    val catatan: String?
)

@Serializable
data class PermintaanBuatInquiry(
    val kunciIdempotensi: String,
    val pelangganId: String,
    /** Kode kanal sama dengan sumber pelanggan (keputusan N32). */
    val kanal: String,
    val jalur: List<String>,
    val kebutuhan: String,
    val survei: SurveiLokasi?,
    /** `YYYY-MM-DD`. */
    val tenggat: String?,
    val item: List<IsianItemInquiry>
)

@Serializable
data class ItemInquiry(
    val id: String,
    val jalur: String,
    val kodeProduk: String?,
    val idVarian: String?,
    val deskripsi: String,
    val ukuran: UkuranCm?,
    val jumlah: Int,
    val satuan: String,
    val catatan: String?
)

@Serializable
data class Inquiry(
    val id: String,
    val nomor: String,
    val status: String,
    val pelanggan: RingkasPelangganPenawaran,
    val kanal: String,
    val jalur: List<String>,
    val kebutuhan: String,
    val survei: SurveiInquiry?,
    val tenggat: String?,
    val item: List<ItemInquiry>,
    val penawaranId: String?,
    val dibuatPada: String,
    val versi: Int
)

@Serializable
data class ResponsInquiry(val inquiry: Inquiry)

// ---------------------------------------------------------------------------------------------
// Penawaran
// ---------------------------------------------------------------------------------------------

@Serializable
data class IsianBarisPenawaran(
    val itemInquiryId: String?,
    val jalur: String,
    val kodeProduk: String?,
    val idVarian: String?,
    val deskripsi: String,
    val spesifikasi: String?,
    val ukuran: UkuranCm?,
    val jumlah: Int,
    val satuan: String,
    val hargaSatuanRp: Long,
    val sumberHarga: String
)

@Serializable
data class BiayaTambahan(val deskripsi: String, val nominalRp: Long)

@Serializable
data class IsianDiskon(val jenis: String, val nilaiBp: Int?, val nominalRp: Long?, val alasan: String)

@Serializable
data class IsianTermin(val nama: String, val persenBp: Int, val syarat: String?, val wajibFotoBukti: Boolean)

@Serializable
data class KetentuanPenawaran(
    val estimasiPengerjaan: String?,
    val jatahRevisi: Int?,
    val pengecualian: String?,
    val garansi: String?,
    val ketentuanPembatalan: String?
)

@Serializable
data class IsiPenawaran(
    val baris: List<IsianBarisPenawaran>,
    val biayaTambahan: List<BiayaTambahan>,
    val diskon: IsianDiskon?,
    val termin: List<IsianTermin>,
    /** `YYYY-MM-DD`; kosong berarti penawaran belum bisa dikirim (lama standar menunggu N2). */
    val berlakuSampai: String?,
    val ketentuan: KetentuanPenawaran,
    val catatan: String?
)

@Serializable
data class PermintaanBuatPenawaran(val kunciIdempotensi: String, val inquiryId: String, val isi: IsiPenawaran)

@Serializable
data class PermintaanUbahPenawaran(val versiData: Int, val isi: IsiPenawaran)

@Serializable
data class PermintaanTanpaIsi(val kunciIdempotensi: String)

/** Isi `POST /api/v1/penawaran/{id}/tautan-baru`: alasan mencabut tautan lama (5–300 huruf, TASK-033). */
@Serializable
data class PermintaanTautanBaru(val kunciIdempotensi: String, val alasan: String)

@Serializable
data class BarisPenawaran(
    val id: String,
    val itemInquiryId: String?,
    val jalur: String,
    val kodeProduk: String?,
    val idVarian: String?,
    val deskripsi: String,
    val spesifikasi: String?,
    val ukuran: UkuranCm?,
    val jumlah: Int,
    val satuan: String,
    val hargaSatuanRp: Long,
    val subtotalRp: Long,
    val sumberHarga: String
)

@Serializable
data class DiskonPenawaran(val jenis: String, val nilaiBp: Int?, val nominalRp: Long, val alasan: String)

@Serializable
data class PersetujuanPenawaran(
    val id: String,
    val nomor: String,
    /** `DISKON` atau `PERUBAHAN_HARGA`. */
    val jenis: String,
    /** `MENUNGGU`, `DISETUJUI`, atau `DITOLAK`. */
    val status: String,
    /** `MANAGER` atau `OWNER` saat menunggu; `null` bila sudah diputuskan. */
    val menungguPeran: String?,
    val alasanDitolak: String?
)

@Serializable
data class TerminPenawaran(
    val urutan: Int,
    val nama: String,
    val persenBp: Int,
    val nominalRp: Long,
    val syarat: String?,
    val wajibFotoBukti: Boolean
)

@Serializable
data class TautanPenawaran(val url: String, val dibuatPada: String)

@Serializable
data class RujukanInquiry(val id: String, val nomor: String)

@Serializable
data class Penawaran(
    /** Id versi: dipakai untuk membuka, mengubah, mengirim, dan membuat versi baru. */
    val id: String,
    /** Id penawaran (bukan id versi), sama untuk semua versi: dipakai saat membuat pesanan dan invoice. */
    val penawaranId: String,
    val nomor: String,
    val versi: Int,
    val versiData: Int,
    val status: String,
    val inquiry: RujukanInquiry,
    val pelanggan: RingkasPelangganPenawaran,
    val baris: List<BarisPenawaran>,
    val biayaTambahan: List<BiayaTambahan>,
    val subtotalRp: Long,
    val diskon: DiskonPenawaran?,
    val totalRp: Long,
    val termin: List<TerminPenawaran>,
    val berlakuSampai: String?,
    val ketentuan: KetentuanPenawaran,
    val catatan: String?,
    val persetujuan: List<PersetujuanPenawaran>,
    val tautan: TautanPenawaran?,
    val bolehDikirim: Boolean,
    /** Alasan dari server, ditampilkan apa adanya di bawah tombol kirim. */
    val alasanTidakBisaDikirim: String?,
    val dibuatPada: String,
    val diubahPada: String
) {
    val bisaDiubah: Boolean get() = status in StatusPenawaran.BISA_DIUBAH
}

@Serializable
data class ResponsPenawaran(val penawaran: Penawaran)

/** Isi penawaran untuk disalin ke versi baru atau dimuat ulang ke formulir. */
fun isiDariPenawaran(p: Penawaran) = IsiPenawaran(
    baris = p.baris.map {
        IsianBarisPenawaran(
            it.itemInquiryId, it.jalur, it.kodeProduk, it.idVarian, it.deskripsi, it.spesifikasi, it.ukuran,
            it.jumlah, it.satuan, it.hargaSatuanRp, it.sumberHarga
        )
    },
    biayaTambahan = p.biayaTambahan,
    diskon = p.diskon?.let {
        IsianDiskon(it.jenis, it.nilaiBp, if (it.jenis == JenisDiskon.NOMINAL) it.nominalRp else null, it.alasan)
    },
    termin = p.termin.map { IsianTermin(it.nama, it.persenBp, it.syarat, it.wajibFotoBukti) },
    berlakuSampai = p.berlakuSampai,
    ketentuan = p.ketentuan,
    catatan = p.catatan
)

/** Repositori inquiry dan penawaran. Layar hanya mengenal antarmuka ini; sumbernya dipilih `PabrikRepositori`. */
interface PenawaranRepository {
    suspend fun buatInquiry(permintaan: PermintaanBuatInquiry): HasilData<ResponsInquiry>

    suspend fun detailInquiry(id: String): HasilData<ResponsInquiry>

    suspend fun buatPenawaran(permintaan: PermintaanBuatPenawaran): HasilData<ResponsPenawaran>

    suspend fun detail(id: String): HasilData<ResponsPenawaran>

    suspend fun ubah(id: String, permintaan: PermintaanUbahPenawaran): HasilData<ResponsPenawaran>

    /** Mengunci penawaran dan membuat tautan pelanggan (salin tautan; WhatsApp satu ketuk di TASK-059). */
    suspend fun kirim(id: String, permintaan: PermintaanTanpaIsi): HasilData<ResponsPenawaran>

    suspend fun versiBaru(id: String, permintaan: PermintaanTanpaIsi): HasilData<ResponsPenawaran>

    /** Cabut tautan pelanggan aktif lalu buat yang baru (TASK-033). */
    suspend fun tautanBaru(id: String, permintaan: PermintaanTautanBaru): HasilData<ResponsPenawaran>
}

/** Endpoint penawaran untuk Retrofit. */
interface LayananPenawaranApi {
    @POST("api/v1/inquiry")
    suspend fun buatInquiry(@Body permintaan: PermintaanBuatInquiry): Response<ResponsInquiry>

    @GET("api/v1/inquiry/{id}")
    suspend fun detailInquiry(@Path("id") id: String): Response<ResponsInquiry>

    @POST("api/v1/penawaran")
    suspend fun buatPenawaran(@Body permintaan: PermintaanBuatPenawaran): Response<ResponsPenawaran>

    @GET("api/v1/penawaran/{id}")
    suspend fun detail(@Path("id") id: String): Response<ResponsPenawaran>

    @PUT("api/v1/penawaran/{id}")
    suspend fun ubah(@Path("id") id: String, @Body permintaan: PermintaanUbahPenawaran): Response<ResponsPenawaran>

    @POST("api/v1/penawaran/{id}/kirim")
    suspend fun kirim(@Path("id") id: String, @Body permintaan: PermintaanTanpaIsi): Response<ResponsPenawaran>

    @POST("api/v1/penawaran/{id}/versi-baru")
    suspend fun versiBaru(@Path("id") id: String, @Body permintaan: PermintaanTanpaIsi): Response<ResponsPenawaran>

    @POST("api/v1/penawaran/{id}/tautan-baru")
    suspend fun tautanBaru(@Path("id") id: String, @Body permintaan: PermintaanTautanBaru): Response<ResponsPenawaran>
}

class ApiPenawaranRepository(private val api: LayananPenawaranApi) : PenawaranRepository {
    override suspend fun buatInquiry(permintaan: PermintaanBuatInquiry) = panggilApi { api.buatInquiry(permintaan) }

    override suspend fun detailInquiry(id: String) = panggilApi { api.detailInquiry(id) }

    override suspend fun buatPenawaran(permintaan: PermintaanBuatPenawaran) =
        panggilApi { api.buatPenawaran(permintaan) }

    override suspend fun detail(id: String) = panggilApi { api.detail(id) }

    override suspend fun ubah(id: String, permintaan: PermintaanUbahPenawaran) = panggilApi { api.ubah(id, permintaan) }

    override suspend fun kirim(id: String, permintaan: PermintaanTanpaIsi) = panggilApi { api.kirim(id, permintaan) }

    override suspend fun versiBaru(id: String, permintaan: PermintaanTanpaIsi) =
        panggilApi { api.versiBaru(id, permintaan) }

    override suspend fun tautanBaru(id: String, permintaan: PermintaanTautanBaru) =
        panggilApi { api.tautanBaru(id, permintaan) }
}
