package id.desainajadulu.core.data.pelanggan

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

// Model mengikuti `server/src/kontrak/pelanggan/kontrak.ts` (PLG-01, PLG-02, PLG-04). Tes data contoh
// memastikan bentuknya sama persis. Uang dalam bilangan bulat rupiah (Long), tidak pernah Double.

/** `PERORANGAN`, `UMKM`, `KORPORAT`. */
object JenisPelanggan {
    val SEMUA = listOf("PERORANGAN", "UMKM", "KORPORAT")
}

/** Kode kanal asal pelanggan (keputusan N32). */
object SumberPelanggan {
    val SEMUA = listOf(
        "DATANG_LANGSUNG",
        "WA",
        "GMAPS",
        "IG",
        "TT",
        "FB",
        "YT",
        "SITUS",
        "TOKOPEDIA",
        "REKOMENDASI",
        "LAINNYA"
    )
}

/** Batas jumlah alamat per pelanggan, sama dengan kontrak (`MAKS_ALAMAT`). */
const val MAKS_ALAMAT_PELANGGAN = 5

@Serializable
data class RingkasanPelanggan(
    val id: String,
    val nama: String,
    val namaUsaha: String?,
    /** Selalu `628…` dari server. */
    val whatsapp: String,
    val jenis: String,
    val sumber: String,
    val jumlahPesanan: Int,
    val saldoRp: Long,
    val terakhirTransaksi: String?,
    val segmenPos: String? = null,
    val tarifPos: List<TarifPos> = emptyList()
)

/** Koordinat lokasi (derajat), bukan uang: boleh pecahan. */
@Serializable
data class TitikLokasi(val lintang: Double, val bujur: Double)

@Serializable
data class AlamatPelanggan(
    val id: String,
    /** `KIRIM` atau `PASANG`. */
    val label: String,
    val alamat: String,
    val tautanMaps: String?,
    val titik: TitikLokasi?
)

@Serializable
data class StatusIzin(val aktif: Boolean, val diubahPada: String?, val sumber: String?)

/** Izin terpisah: promosi WhatsApp dan pemakaian foto sebagai portofolio. */
@Serializable
data class IzinPelanggan(val promosiWhatsapp: StatusIzin, val portofolio: StatusIzin)

@Serializable
data class RiwayatPelanggan(
    /** `PENAWARAN`, `PESANAN`, `PEMBAYARAN`, atau `KOMPLAIN`. */
    val jenis: String,
    val nomor: String,
    val waktu: String,
    val ringkasan: String,
    val nilaiRp: Long?,
    val status: String
)

@Serializable
data class DetailPelanggan(
    val id: String,
    val nama: String,
    val namaUsaha: String?,
    val whatsapp: String,
    val jenis: String,
    val sumber: String,
    val jumlahPesanan: Int,
    val saldoRp: Long,
    val terakhirTransaksi: String?,
    val dibuat: String,
    val diubah: String,
    val alamat: List<AlamatPelanggan>,
    val izin: IzinPelanggan,
    val riwayat: List<RiwayatPelanggan>
)

@Serializable
data class ResponsDaftarPelanggan(val pelanggan: List<RingkasanPelanggan>)

@Serializable
data class ResponsDetailPelanggan(val pelanggan: DetailPelanggan)

@Serializable
data class PelangganTerdaftar(val id: String, val nama: String)

@Serializable
data class ResponsCekWhatsapp(val terdaftar: PelangganTerdaftar?)

/** Alamat yang diisi staf. Titik lokasi dihitung server dari [tautanMaps], bukan dikirim HP. */
@Serializable
data class IsianAlamat(val label: String, val alamat: String, val tautanMaps: String?)

@Serializable
data class IsianIzin(val promosiWhatsapp: Boolean, val portofolio: Boolean)

@Serializable
data class PermintaanBuatPelanggan(
    val kunciIdempotensi: String,
    val nama: String,
    val namaUsaha: String?,
    /** `08…` atau `628…`; server menyimpannya sebagai `628…`. */
    val whatsapp: String,
    val jenis: String,
    val sumber: String,
    val alamat: List<IsianAlamat>,
    val izin: IsianIzin
)

@Serializable
data class PermintaanUbahPelanggan(
    val nama: String,
    val namaUsaha: String?,
    val whatsapp: String,
    val jenis: String,
    val sumber: String,
    val alamat: List<IsianAlamat>,
    val izin: IsianIzin
)

/** Repositori pelanggan. Layar hanya mengenal antarmuka ini; sumbernya dipilih `PabrikRepositori`. */
interface PelangganRepository {
    suspend fun daftar(cari: String?, jenis: String?): HasilData<ResponsDaftarPelanggan>

    /** PLG-02: cek nomor WhatsApp sebelum menyimpan agar pelanggan tidak tercatat dua kali. */
    suspend fun cekWhatsapp(nomor: String): HasilData<ResponsCekWhatsapp>

    suspend fun detail(id: String): HasilData<ResponsDetailPelanggan>

    suspend fun buat(permintaan: PermintaanBuatPelanggan): HasilData<ResponsDetailPelanggan>

    suspend fun ubah(id: String, permintaan: PermintaanUbahPelanggan): HasilData<ResponsDetailPelanggan>
}

/** Endpoint pelanggan untuk Retrofit. */
interface LayananPelangganApi {
    @GET("api/v1/pelanggan")
    suspend fun daftar(@Query("cari") cari: String?, @Query("jenis") jenis: String?): Response<ResponsDaftarPelanggan>

    @GET("api/v1/pelanggan/cek-whatsapp")
    suspend fun cekWhatsapp(@Query("nomor") nomor: String): Response<ResponsCekWhatsapp>

    @GET("api/v1/pelanggan/{id}")
    suspend fun detail(@Path("id") id: String): Response<ResponsDetailPelanggan>

    @POST("api/v1/pelanggan")
    suspend fun buat(@Body permintaan: PermintaanBuatPelanggan): Response<ResponsDetailPelanggan>

    @PUT("api/v1/pelanggan/{id}")
    suspend fun ubah(
        @Path("id") id: String,
        @Body permintaan: PermintaanUbahPelanggan
    ): Response<ResponsDetailPelanggan>
}

class ApiPelangganRepository(private val api: LayananPelangganApi) : PelangganRepository {
    override suspend fun daftar(cari: String?, jenis: String?): HasilData<ResponsDaftarPelanggan> =
        panggilApi { api.daftar(cari?.trim()?.takeIf { it.isNotEmpty() }, jenis) }

    override suspend fun cekWhatsapp(nomor: String): HasilData<ResponsCekWhatsapp> =
        panggilApi { api.cekWhatsapp(nomor) }

    override suspend fun detail(id: String): HasilData<ResponsDetailPelanggan> = panggilApi { api.detail(id) }

    override suspend fun buat(permintaan: PermintaanBuatPelanggan): HasilData<ResponsDetailPelanggan> =
        panggilApi { api.buat(permintaan) }

    override suspend fun ubah(id: String, permintaan: PermintaanUbahPelanggan): HasilData<ResponsDetailPelanggan> =
        panggilApi { api.ubah(id, permintaan) }
}

@Serializable
data class TarifPos(val varian: String, val minimum: Int, val harga: Long)
