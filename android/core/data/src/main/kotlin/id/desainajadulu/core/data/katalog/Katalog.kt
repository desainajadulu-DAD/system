package id.desainajadulu.core.data.katalog

import id.desainajadulu.core.data.HasilData
import id.desainajadulu.core.data.contoh.PembacaContoh
import id.desainajadulu.core.data.panggilApi
import kotlinx.serialization.KSerializer
import kotlinx.serialization.Serializable
import retrofit2.Response
import retrofit2.http.Body
import retrofit2.http.GET
import retrofit2.http.POST

// Model mengikuti `server/src/kontrak/katalog/kontrak.ts`. Tes data contoh memastikan bentuknya sama persis.
// Semua uang dalam bilangan bulat rupiah (Long), tidak pernah Double.

@Serializable
data class TingkatHargaKatalog(val minJumlah: Int, val maxJumlah: Int?, val hargaSatuanRp: Long)

@Serializable
data class VarianProdukKatalog(
    val id: String,
    val nama: String,
    val catatan: String?,
    val punyaHargaResmi: Boolean,
    val hargaSatuanRp: Long?,
    val tingkatHarga: List<TingkatHargaKatalog>
)

@Serializable
data class ProdukKatalog(
    val id: String,
    val kode: String,
    val nama: String,
    val kategori: String,
    val subkategori: String,
    val jalur: String,
    val satuanJual: String,
    val satuanProduksi: String,
    val caraHitung: String,
    val moq: Int,
    val kelipatanOrder: Int,
    val estimasiPengerjaan: String,
    val status: String,
    val bolehKasir: Boolean,
    val punyaHargaResmi: Boolean,
    val keteranganSatuan: String?,
    val varian: List<VarianProdukKatalog>
)

@Serializable
data class ResponsDaftarProdukKatalog(val produk: List<ProdukKatalog>)

@Serializable
data class PermintaanHitungHarga(
    val kodeProduk: String,
    val varianId: String,
    val jumlah: Int,
    val panjangCm: Int?,
    val lebarCm: Int?
)

@Serializable
data class HasilHitungHarga(
    val kodeProduk: String,
    val namaProduk: String,
    val namaVarian: String,
    val satuanJual: String,
    val caraHitung: String,
    val jumlah: Int,
    val panjangCm: Int?,
    val lebarCm: Int?,
    val luasM2PerUnit: String?,
    val hargaSatuanRp: Long,
    val totalRp: Long,
    val aturanPembulatan: String
)

/** Repositori katalog dan kalkulator harga. Layar hanya mengenal antarmuka ini. */
interface KatalogRepository {
    suspend fun daftarProduk(): HasilData<ResponsDaftarProdukKatalog>

    suspend fun hitungHarga(permintaan: PermintaanHitungHarga): HasilData<HasilHitungHarga>
}

/** Repositori palsu dari data contoh kontrak. */
class FakeKatalogRepository(
    private val pembaca: PembacaContoh = PembacaContoh(),
    private val skenario: Map<String, String> = emptyMap()
) : KatalogRepository {
    override suspend fun daftarProduk(): HasilData<ResponsDaftarProdukKatalog> =
        jawab("katalog.daftarProduk", ResponsDaftarProdukKatalog.serializer())

    override suspend fun hitungHarga(permintaan: PermintaanHitungHarga): HasilData<HasilHitungHarga> =
        jawab("katalog.hitungHarga", HasilHitungHarga.serializer())

    private fun <T> jawab(endpoint: String, serializer: KSerializer<T>): HasilData<T> =
        pembaca.jawab(MODUL, endpoint, skenario[endpoint], serializer)

    private companion object {
        const val MODUL = "katalog"
    }
}

/** Endpoint katalog untuk Retrofit. */
interface LayananKatalogApi {
    @GET("api/v1/katalog/produk")
    suspend fun daftarProduk(): Response<ResponsDaftarProdukKatalog>

    @POST("api/v1/katalog/hitung")
    suspend fun hitungHarga(@Body permintaan: PermintaanHitungHarga): Response<HasilHitungHarga>
}

class ApiKatalogRepository(private val api: LayananKatalogApi) : KatalogRepository {
    override suspend fun daftarProduk(): HasilData<ResponsDaftarProdukKatalog> = panggilApi { api.daftarProduk() }

    override suspend fun hitungHarga(permintaan: PermintaanHitungHarga): HasilData<HasilHitungHarga> =
        panggilApi { api.hitungHarga(permintaan) }
}
