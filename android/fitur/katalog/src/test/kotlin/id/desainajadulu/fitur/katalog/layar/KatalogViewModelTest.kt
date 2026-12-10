package id.desainajadulu.fitur.katalog.layar

import id.desainajadulu.core.data.HasilData
import id.desainajadulu.core.data.katalog.FakeKatalogRepository
import id.desainajadulu.core.data.katalog.HasilHitungHarga
import id.desainajadulu.core.data.katalog.KatalogRepository
import id.desainajadulu.core.data.katalog.PermintaanHitungHarga
import id.desainajadulu.core.data.katalog.ResponsDaftarProdukKatalog
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.test.StandardTestDispatcher
import kotlinx.coroutines.test.advanceUntilIdle
import kotlinx.coroutines.test.resetMain
import kotlinx.coroutines.test.runTest
import kotlinx.coroutines.test.setMain
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test

@OptIn(ExperimentalCoroutinesApi::class)
class KatalogViewModelTest {
    private val dispatcher = StandardTestDispatcher()

    @Before
    fun siapkan() {
        Dispatchers.setMain(dispatcher)
    }

    @After
    fun bersihkan() {
        Dispatchers.resetMain()
    }

    @Test
    fun `awal memuat lalu menampilkan daftar produk contoh`() = runTest {
        val vm = KatalogViewModel(FakeKatalogRepository())
        assertTrue(vm.keadaan.value.sedangMemuat)
        advanceUntilIdle()
        val k = vm.keadaan.value
        assertEquals(false, k.sedangMemuat)
        assertEquals(5, k.semuaProduk.size)
        assertNull(k.galatMuat)
    }

    @Test
    fun `keadaan kosong saat repositori mengembalikan daftar kosong`() = runTest {
        val repoKosong = object : KatalogRepository {
            override suspend fun daftarProduk(): HasilData<ResponsDaftarProdukKatalog> =
                HasilData.Berhasil(ResponsDaftarProdukKatalog(emptyList()))

            override suspend fun hitungHarga(permintaan: PermintaanHitungHarga): HasilData<HasilHitungHarga> =
                HasilData.Galat(404, "TIDAK_DITEMUKAN", "Tidak ada")
        }
        val vm = KatalogViewModel(repoKosong)
        advanceUntilIdle()
        assertTrue(vm.keadaan.value.produkTersaring.isEmpty())
    }

    @Test
    fun `keadaan galat saat repositori gagal memuat`() = runTest {
        val repoGalat = object : KatalogRepository {
            override suspend fun daftarProduk(): HasilData<ResponsDaftarProdukKatalog> =
                HasilData.Galat(503, "BASIS_DATA_TIDAK_TERSEDIA", "Server sibuk")

            override suspend fun hitungHarga(permintaan: PermintaanHitungHarga): HasilData<HasilHitungHarga> =
                HasilData.Galat(503, "BASIS_DATA_TIDAK_TERSEDIA", "Server sibuk")
        }
        val vm = KatalogViewModel(repoGalat)
        advanceUntilIdle()
        assertEquals("Server sibuk", vm.keadaan.value.galatMuat)
    }

    @Test
    fun `saring jalur proyek dan pencarian mempersempit daftar`() = runTest {
        val vm = KatalogViewModel(FakeKatalogRepository())
        advanceUntilIdle()
        vm.ubahSaring(jalur = FilterJalur.PROYEK)
        assertEquals(listOf("W01"), vm.keadaan.value.produkTersaring.map { it.kode })
        vm.ubahSaring(jalur = FilterJalur.SEMUA, kataCari = "stiker")
        assertEquals(listOf("P03"), vm.keadaan.value.produkTersaring.map { it.kode })
    }

    @Test
    fun `pilih produk banner lalu hitung 300 x 100 cm menghasilkan Rp 75000`() = runTest {
        val vm = KatalogViewModel(FakeKatalogRepository())
        advanceUntilIdle()
        val p01 = vm.keadaan.value.semuaProduk.first { it.kode == "P01" }
        vm.pilihProduk(p01)
        vm.ubahBidang(BidangKalkulator.PANJANG, "300")
        vm.ubahBidang(BidangKalkulator.LEBAR, "100")
        vm.ubahBidang(BidangKalkulator.JUMLAH, "1")
        vm.hitungHarga()
        val hasil = vm.keadaan.value.hasilKalkulator
        assertNotNull(hasil)
        assertEquals(75_000L, hasil?.totalRp)
        assertNull(vm.keadaan.value.galatKalkulator)
    }
}
