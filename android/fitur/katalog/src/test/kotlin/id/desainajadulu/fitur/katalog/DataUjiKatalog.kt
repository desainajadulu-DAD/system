package id.desainajadulu.fitur.katalog

import id.desainajadulu.core.data.HasilData
import id.desainajadulu.core.data.contoh.PembacaContoh
import id.desainajadulu.core.data.katalog.FakeKatalogRepository
import id.desainajadulu.core.data.katalog.Hitungan
import id.desainajadulu.core.data.katalog.KatalogRepository
import id.desainajadulu.core.data.katalog.PermintaanHitungHarga
import id.desainajadulu.core.data.katalog.ResponsDaftarProduk
import id.desainajadulu.core.data.katalog.ResponsDetailProduk
import id.desainajadulu.core.data.katalog.ResponsHitungHarga
import kotlinx.coroutines.CompletableDeferred

/** Data contoh kontrak katalog untuk tes layar dan ViewModel. */
object DataUjiKatalog {
    private val pembaca = PembacaContoh()

    fun permintaan(nama: String): PermintaanHitungHarga =
        pembaca.bacaPermintaan("katalog", "hitungHarga", nama, PermintaanHitungHarga.serializer())

    /** Jawaban server di data contoh untuk skenario [nama] (misalnya `banner`). */
    fun jawabanServer(nama: String): HasilData<ResponsHitungHarga> =
        pembaca.jawab("katalog", "hitungHarga", nama, ResponsHitungHarga.serializer())

    fun hitunganServer(nama: String): Hitungan = (jawabanServer(nama) as HasilData.Berhasil).data.hitungan
}

/**
 * Repositori uji: meneruskan ke data contoh, menghitung panggilan, dan bisa ditahan agar keadaan memuat terlihat.
 * [daftarKosong] meniru katalog yang belum berisi produk.
 */
class RepositoriKatalogUji(
    private val asal: KatalogRepository = FakeKatalogRepository(),
    private val daftarKosong: Boolean = false
) : KatalogRepository {
    var penahan: CompletableDeferred<Unit>? = null
    var jumlahPanggilDaftar = 0
        private set
    var jumlahPanggilHitung = 0
        private set

    override suspend fun daftarProduk(): HasilData<ResponsDaftarProduk> {
        jumlahPanggilDaftar++
        penahan?.await()
        return if (daftarKosong) HasilData.Berhasil(ResponsDaftarProduk(emptyList())) else asal.daftarProduk()
    }

    override suspend fun detailProduk(id: String): HasilData<ResponsDetailProduk> {
        penahan?.await()
        return asal.detailProduk(id)
    }

    override suspend fun hitungHarga(permintaan: PermintaanHitungHarga): HasilData<ResponsHitungHarga> {
        jumlahPanggilHitung++
        penahan?.await()
        return asal.hitungHarga(permintaan)
    }
}
