package id.desainajadulu.core.data.katalog

import id.desainajadulu.core.data.HasilData
import id.desainajadulu.core.data.contoh.PembacaContoh
import id.desainajadulu.core.data.panggilApi
import kotlinx.serialization.SerialName
import kotlinx.serialization.Serializable
import retrofit2.Response
import retrofit2.http.Body
import retrofit2.http.GET
import retrofit2.http.POST
import retrofit2.http.Path

// Model mengikuti `server/src/kontrak/katalog/kontrak.ts`. Tes data contoh memastikan bentuknya sama persis.

/** Jalur pesanan (`docs/model-dua-jalur.md`): Cetak untuk printshop (kode P), Proyek untuk workshop (kode W). */
@Serializable
enum class Jalur {
    @SerialName("CETAK")
    CETAK,

    @SerialName("PROYEK")
    PROYEK
}

/** Status produk MST-02. */
@Serializable
enum class StatusProduk {
    @SerialName("DRAF")
    DRAF,

    @SerialName("PERLU_VERIFIKASI")
    PERLU_VERIFIKASI,

    @SerialName("AKTIF")
    AKTIF,

    @SerialName("NONAKTIF")
    NONAKTIF
}

@Serializable
enum class SatuanEstimasi {
    @SerialName("HARI_KERJA")
    HARI_KERJA,

    @SerialName("MINGGU")
    MINGGU
}

/** Estimasi pengerjaan dalam rentang, misalnya 2–3 minggu (MST-06). */
@Serializable
data class Estimasi(val min: Int, val maks: Int, val satuan: SatuanEstimasi)

/** `PER_M2`: harga per m², total dari luas (banner). `PER_SATUAN`: harga per satuan jual. */
@Serializable
enum class MetodeHarga {
    @SerialName("PER_M2")
    PER_M2,

    @SerialName("PER_SATUAN")
    PER_SATUAN
}

/** Satu rentang jumlah daftar harga (MST-05); [jumlahMaks] `null` berarti tanpa batas atas. */
@Serializable
data class TingkatHarga(val jumlahMin: Int, val jumlahMaks: Int?, val hargaRp: Long) {
    fun mencakup(jumlah: Int): Boolean = jumlah >= jumlahMin && (jumlahMaks == null || jumlah <= jumlahMaks)
}

@Serializable
data class Harga(val metode: MetodeHarga, val tingkat: List<TingkatHarga>)

/**
 * Varian produk. [moq] dan [kelipatan] terpisah (R14); `null` berarti belum ditetapkan Owner.
 * [harga] `null` berarti belum ada harga resmi: "harga lewat penawaran" (MST-08).
 */
@Serializable
data class Varian(
    val id: String,
    val nama: String,
    val moq: Int?,
    val kelipatan: Int?,
    val catatan: String?,
    val harga: Harga?
)

@Serializable
data class Produk(
    val id: String,
    val kode: String,
    val nama: String,
    val jalur: Jalur,
    val kategori: String,
    val satuanJual: String,
    val status: StatusProduk,
    val adaHarga: Boolean,
    val estimasi: Estimasi?,
    val varian: List<Varian>
)

@Serializable
data class Ukuran(val lebarCm: Int, val tinggiCm: Int)

/** Isi permintaan kalkulator; [ukuran] wajib untuk varian `PER_M2` dan `null` untuk metode lain. */
@Serializable
data class PermintaanHitungHarga(val varianId: String, val jumlah: Int, val ukuran: Ukuran?)

/** Aturan pembulatan dari pengaturan (keputusan N4). */
@Serializable
enum class AturanPembulatan {
    @SerialName("KE_RUPIAH_TERDEKAT")
    KE_RUPIAH_TERDEKAT,

    @SerialName("KE_RUPIAH_ATAS")
    KE_RUPIAH_ATAS,

    @SerialName("KE_RATUSAN")
    KE_RATUSAN
}

/** [sementara] `true` selama keputusan N4 belum diputuskan Owner; layar menampilkannya dengan jelas. */
@Serializable
data class Pembulatan(val aturan: AturanPembulatan, val sementara: Boolean)

/** Hasil kalkulator dari server. Uang dalam rupiah bulat; luas satu satuan dalam cm². */
@Serializable
data class Hitungan(
    val produkId: String,
    val varianId: String,
    val metode: MetodeHarga,
    val jumlah: Int,
    val satuan: String,
    val ukuran: Ukuran?,
    val luasCm2: Long?,
    val hargaSatuanRp: Long,
    val totalRp: Long,
    val pembulatan: Pembulatan
)

@Serializable
data class ResponsDaftarProduk(val produk: List<Produk>)

@Serializable
data class ResponsDetailProduk(val produk: Produk)

@Serializable
data class ResponsHitungHarga(val hitungan: Hitungan)

/** Katalog produk dua jalur dan kalkulator harga (F-018, F-020). */
interface KatalogRepository {
    suspend fun daftarProduk(): HasilData<ResponsDaftarProduk>

    suspend fun detailProduk(id: String): HasilData<ResponsDetailProduk>

    suspend fun hitungHarga(permintaan: PermintaanHitungHarga): HasilData<ResponsHitungHarga>
}

/**
 * Repositori palsu dari data contoh kontrak.
 *
 * Detail dicari di daftar produk contoh, dan kalkulator dihitung [KalkulatorHargaContoh] dari harga di daftar itu
 * agar layar bisa dicoba dengan ukuran dan jumlah apa pun. Tes memastikan hasilnya sama persis dengan contoh
 * server untuk tabel contoh TASK-021. Skenario mengunci jawaban tertentu untuk tes dan tinjauan layar.
 */
class FakeKatalogRepository(
    private val pembaca: PembacaContoh = PembacaContoh(),
    private val skenarioDaftar: String? = null,
    private val skenarioHitung: String? = null
) : KatalogRepository {
    private fun produkContoh(): HasilData<ResponsDaftarProduk> =
        pembaca.jawab(MODUL, "daftarProduk", skenarioDaftar, ResponsDaftarProduk.serializer())

    override suspend fun daftarProduk(): HasilData<ResponsDaftarProduk> = produkContoh()

    override suspend fun detailProduk(id: String): HasilData<ResponsDetailProduk> = when (val daftar = produkContoh()) {
        is HasilData.Galat -> daftar
        is HasilData.Berhasil -> {
            val produk = daftar.data.produk.firstOrNull { it.id == id }
            if (produk == null) {
                pembaca.jawab(MODUL, "detailProduk", "tidak-ditemukan", ResponsDetailProduk.serializer())
            } else {
                HasilData.Berhasil(ResponsDetailProduk(produk))
            }
        }
    }

    override suspend fun hitungHarga(permintaan: PermintaanHitungHarga): HasilData<ResponsHitungHarga> {
        if (skenarioHitung != null) {
            return pembaca.jawab(MODUL, "hitungHarga", skenarioHitung, ResponsHitungHarga.serializer())
        }
        return when (val daftar = produkContoh()) {
            is HasilData.Galat -> daftar
            is HasilData.Berhasil -> KalkulatorHargaContoh.hitung(daftar.data.produk, permintaan)
        }
    }

    private companion object {
        const val MODUL = "katalog"
    }
}

/** Endpoint katalog untuk Retrofit. */
interface LayananKatalogApi {
    @GET("api/v1/katalog/produk")
    suspend fun daftarProduk(): Response<ResponsDaftarProduk>

    @GET("api/v1/katalog/produk/{id}")
    suspend fun detailProduk(@Path("id") id: String): Response<ResponsDetailProduk>

    @POST("api/v1/katalog/hitung-harga")
    suspend fun hitungHarga(@Body permintaan: PermintaanHitungHarga): Response<ResponsHitungHarga>
}

/** Repositori dari server sungguhan (disambungkan di tahap backend TASK-021). */
class ApiKatalogRepository(private val api: LayananKatalogApi) : KatalogRepository {
    override suspend fun daftarProduk(): HasilData<ResponsDaftarProduk> = panggilApi { api.daftarProduk() }

    override suspend fun detailProduk(id: String): HasilData<ResponsDetailProduk> = panggilApi { api.detailProduk(id) }

    override suspend fun hitungHarga(permintaan: PermintaanHitungHarga): HasilData<ResponsHitungHarga> =
        panggilApi { api.hitungHarga(permintaan) }
}
