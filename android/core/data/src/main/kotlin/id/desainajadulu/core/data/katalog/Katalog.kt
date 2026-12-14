package id.desainajadulu.core.data.katalog

import id.desainajadulu.core.data.HasilData
import id.desainajadulu.core.data.panggilApi
import kotlinx.serialization.Serializable
import retrofit2.Response
import retrofit2.http.GET
import retrofit2.http.Path

// Model mengikuti `server/src/kontrak/master/kontrak.ts` (MST-01 sampai MST-09). Tes data contoh
// memastikan bentuknya sama persis. Uang dalam bilangan bulat rupiah (Long), tidak pernah Double.
// Layar Android TASK-022 hanya membaca katalog; mengubah produk dan harga tetap lewat web manajemen.

/** `CETAK` (printshop) dan `PROYEK` (workshop), `docs/model-dua-jalur.md`. */
object JalurProduk {
    const val CETAK = "CETAK"
    const val PROYEK = "PROYEK"
    val SEMUA = listOf(CETAK, PROYEK)
}

/** `DRAF`, `PERLU_VERIFIKASI`, `AKTIF`, `NONAKTIF`. */
object StatusProduk {
    const val AKTIF = "AKTIF"
}

/** Keadaan harga di daftar: `BERLAKU`, `MENUNGGU` (menunggu Owner), `PENAWARAN` (belum ada harga resmi). */
object KeadaanHarga {
    const val BERLAKU = "BERLAKU"
    const val MENUNGGU = "MENUNGGU"
    const val PENAWARAN = "PENAWARAN"
}

/** Satuan jual yang dihitung dari ukuran lebar × tinggi (misalnya banner). */
const val SATUAN_PER_LUAS = "M2"

@Serializable
data class SatuanProduk(
    val kode: String,
    val simbol: String,
    val nama: String,
    val penggunaan: String,
    val catatan: String?
)

@Serializable
data class EstimasiProduk(
    val min: Int,
    val maks: Int,
    /** `HARI_KERJA` atau `MINGGU`. */
    val satuan: String
)

@Serializable
data class VarianProduk(
    val id: String,
    val nama: String,
    val spesifikasi: String?,
    /** Kosong berarti belum diatur Owner, bukan nol. */
    val moq: Int?,
    val kelipatan: Int?,
    val aktif: Boolean
)

@Serializable
data class PelakuMaster(val id: String, val nama: String, val peran: String)

@Serializable
data class KonfirmasiChecklist(val butir: String, val oleh: PelakuMaster, val pada: String)

@Serializable
data class Produk(
    val kode: String,
    val nama: String,
    val kategori: String,
    val subkategori: String?,
    val jalur: String,
    val satuanJual: String?,
    val satuanProduksi: String?,
    val satuanPembelian: String?,
    val estimasi: EstimasiProduk?,
    val bolehKasir: Boolean,
    val wajibCatatanKasir: Boolean,
    /** Pesanan kasir berisi produk ini masuk antrean dikerjakan (TASK-116, keputusan N42). */
    val perluDikerjakanKasir: Boolean,
    val status: String,
    val catatanSumber: String?,
    val varian: List<VarianProduk>,
    val konfirmasi: List<KonfirmasiChecklist>,
    val terpakaiTransaksi: Boolean,
    val diubahPada: String
)

@Serializable
data class TingkatHarga(
    val idVarian: String,
    val jumlahMin: Int,
    /** Kosong berarti "ke atas". */
    val jumlahMaks: Int?,
    val hargaRp: Long
)

@Serializable
data class PengajuanHarga(val oleh: PelakuMaster, val pada: String)

@Serializable
data class KeputusanHarga(val oleh: PelakuMaster, val pada: String, val catatan: String?)

@Serializable
data class UsulanHarga(
    val id: String,
    val kodeProduk: String,
    /** `MENUNGGU_PERSETUJUAN`, `DISETUJUI`, `DITOLAK`. */
    val status: String,
    val tingkat: List<TingkatHarga>,
    val berlakuMulai: String,
    val alasan: String,
    val diajukan: PengajuanHarga,
    val keputusan: KeputusanHarga?
)

@Serializable
data class KemajuanChecklist(val terpenuhi: Int, val total: Int)

@Serializable
data class RingkasanProduk(val produk: Produk, val checklist: KemajuanChecklist, val harga: String)

@Serializable
data class HasilChecklist(
    val butir: String,
    val label: String,
    val cara: String,
    val terpenuhi: Boolean,
    val keterangan: String
)

@Serializable
data class DetailProduk(
    val produk: Produk,
    val checklist: List<HasilChecklist>,
    /** Kosong berarti "harga lewat penawaran" (MST-08). */
    val hargaBerlaku: UsulanHarga?,
    val riwayatHarga: List<UsulanHarga>
)

@Serializable
data class ResponsDaftarProduk(val produk: List<RingkasanProduk>, val usulanMenunggu: List<UsulanHarga>)

@Serializable
data class ResponsUsulanHarga(val usulan: UsulanHarga)

interface KatalogRepository {
    suspend fun daftar(): HasilData<ResponsDaftarProduk>

    suspend fun detail(kode: String): HasilData<DetailProduk>
}

interface LayananKatalogApi {
    @GET("api/v1/master/produk")
    suspend fun daftar(): Response<ResponsDaftarProduk>

    @GET("api/v1/master/produk/{kode}")
    suspend fun detail(@Path("kode") kode: String): Response<DetailProduk>
}

class ApiKatalogRepository(private val api: LayananKatalogApi) : KatalogRepository {
    override suspend fun daftar(): HasilData<ResponsDaftarProduk> = panggilApi { api.daftar() }

    override suspend fun detail(kode: String): HasilData<DetailProduk> = panggilApi { api.detail(kode) }
}
