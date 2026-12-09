package id.desainajadulu.fitur.katalog

import androidx.lifecycle.SavedStateHandle
import id.desainajadulu.core.data.katalog.FakeKatalogRepository
import id.desainajadulu.core.data.katalog.Jalur
import id.desainajadulu.core.data.katalog.Produk
import kotlinx.coroutines.CompletableDeferred
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.test.StandardTestDispatcher
import kotlinx.coroutines.test.TestScope
import kotlinx.coroutines.test.advanceUntilIdle
import kotlinx.coroutines.test.resetMain
import kotlinx.coroutines.test.runTest
import kotlinx.coroutines.test.setMain
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test

@OptIn(ExperimentalCoroutinesApi::class)
class DaftarProdukViewModelTest {
    private val pengatur = StandardTestDispatcher()

    @Before
    fun siapkan() = Dispatchers.setMain(pengatur)

    @After
    fun bereskan() = Dispatchers.resetMain()

    private fun TestScope.model(
        repositori: RepositoriKatalogUji = RepositoriKatalogUji(),
        penyimpan: SavedStateHandle = SavedStateHandle()
    ): DaftarProdukViewModel {
        val model = DaftarProdukViewModel(repositori, penyimpan)
        advanceUntilIdle()
        return model
    }

    private fun DaftarProdukViewModel.produk(): List<Produk> = (keadaan.value as KeadaanData.Berhasil).data

    @Test
    fun `memuat lalu berhasil berisi 18 produk contoh`() = runTest(pengatur) {
        val repositori = RepositoriKatalogUji().apply { penahan = CompletableDeferred() }
        val model = DaftarProdukViewModel(repositori, SavedStateHandle())
        advanceUntilIdle()
        assertEquals(KeadaanData.Memuat, model.keadaan.value)

        repositori.penahan?.complete(Unit)
        advanceUntilIdle()
        assertEquals(18, model.produk().size)
    }

    @Test
    fun `galat dari server diteruskan dengan kode dan pesannya`() = runTest(pengatur) {
        val model = model(RepositoriKatalogUji(FakeKatalogRepository(skenarioDaftar = "akses-ditolak")))
        val galat = model.keadaan.value as KeadaanData.Galat
        assertEquals("AKSES_DITOLAK", galat.kode)
        assertEquals("Peran Anda tidak boleh membuka atau mengubah data ini.", galat.pesan)
    }

    @Test
    fun `muat ulang setelah galat memanggil server lagi`() = runTest(pengatur) {
        val repositori = RepositoriKatalogUji()
        val model = model(repositori)
        model.muatUlang()
        advanceUntilIdle()
        assertEquals(2, repositori.jumlahPanggilDaftar)
    }

    @Test
    fun `katalog kosong tetap berhasil dengan daftar kosong`() = runTest(pengatur) {
        val model = model(RepositoriKatalogUji(daftarKosong = true))
        assertEquals(KeadaanData.Berhasil(emptyList<Produk>()), model.keadaan.value)
    }

    @Test
    fun `saringan jalur dan kategori`() = runTest(pengatur) {
        val model = model()
        val semua = model.produk()

        model.pilihJalur(Jalur.PROYEK)
        val proyek = saringProduk(semua, model.jalur.value, model.kategori.value)
        assertEquals(listOf("W01", "W02", "W03", "W04", "W05", "W06"), proyek.map { it.kode })

        model.pilihJalur(Jalur.CETAK)
        model.pilihKategori("Media Promosi")
        val promosi = saringProduk(semua, model.jalur.value, model.kategori.value)
        assertEquals(listOf("P09", "P12"), promosi.map { it.kode })
    }

    @Test
    fun `pindah jalur menghapus kategori yang tidak ada di jalur itu`() = runTest(pengatur) {
        val model = model()
        model.pilihKategori("Kemasan")
        model.pilihJalur(Jalur.PROYEK)
        assertEquals(null, model.kategori.value)

        model.pilihKategori("Furniture")
        model.pilihJalur(null)
        assertEquals("Furniture", model.kategori.value)
    }

    @Test
    fun `kategori mengikuti jalur yang dipilih dan urutan katalog`() = runTest(pengatur) {
        val semua = model().produk()
        assertEquals(
            listOf("Desain", "Produk Fabrikasi", "Furniture", "Signage", "Jasa Konstruksi Interior"),
            daftarKategori(semua, Jalur.PROYEK)
        )
        assertTrue(daftarKategori(semua, null).containsAll(daftarKategori(semua, Jalur.CETAK)))
    }

    @Test
    fun `saringan dan posisi gulir pulih dari penyimpan keadaan`() = runTest(pengatur) {
        val penyimpan = SavedStateHandle()
        model(penyimpan = penyimpan).apply {
            pilihJalur(Jalur.CETAK)
            pilihKategori("Kemasan")
            simpanPosisiGulir(3, 12)
        }

        val pulih = model(penyimpan = penyimpan)
        assertEquals(Jalur.CETAK, pulih.jalur.value)
        assertEquals("Kemasan", pulih.kategori.value)
        assertEquals(3 to 12, pulih.posisiGulir)
    }

    @Test
    fun `hapus saringan mengembalikan semua produk`() = runTest(pengatur) {
        val model = model()
        model.pilihJalur(Jalur.PROYEK)
        model.pilihKategori("Signage")
        model.hapusSaringan()
        assertEquals(null, model.jalur.value)
        assertEquals(null, model.kategori.value)
    }

    @Test
    fun `segarkan menyalakan penanda lalu mematikannya tanpa mengosongkan daftar`() = runTest(pengatur) {
        val repositori = RepositoriKatalogUji()
        val model = model(repositori)
        repositori.penahan = CompletableDeferred()
        model.segarkan()
        advanceUntilIdle()
        assertTrue(model.menyegarkan.value)
        assertEquals(18, model.produk().size)

        repositori.penahan?.complete(Unit)
        advanceUntilIdle()
        assertEquals(false, model.menyegarkan.value)
    }
}
