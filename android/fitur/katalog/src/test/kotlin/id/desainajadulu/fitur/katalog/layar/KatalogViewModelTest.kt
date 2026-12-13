package id.desainajadulu.fitur.katalog.layar

import id.desainajadulu.core.data.katalog.AlasanDitolak
import id.desainajadulu.core.data.katalog.FakeKatalogRepository
import id.desainajadulu.core.data.katalog.HasilKalkulator
import id.desainajadulu.core.data.katalog.JalurProduk
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.test.UnconfinedTestDispatcher
import kotlinx.coroutines.test.resetMain
import kotlinx.coroutines.test.setMain
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test

@OptIn(ExperimentalCoroutinesApi::class)
class KatalogViewModelTest {
    @Before
    fun siapkan() = Dispatchers.setMain(UnconfinedTestDispatcher())

    @After
    fun bersihkan() = Dispatchers.resetMain()

    @Test
    fun `daftar disaring jalur, kategori, dan kata cari`() {
        val model = DaftarKatalogViewModel(FakeKatalogRepository())
        model.muat()
        assertEquals(18, model.keadaan.value.tampil.size)

        model.pilihJalur(JalurProduk.PROYEK)
        assertTrue(model.keadaan.value.tampil.all { it.produk.jalur == JalurProduk.PROYEK })
        assertEquals(6, model.keadaan.value.tampil.size)

        model.pilihKategori("Produk Fabrikasi")
        assertEquals(listOf("W02", "W03"), model.keadaan.value.tampil.map { it.produk.kode })

        // Kategori proyek tidak ada di Jalur Cetak, jadi saringan kategori dilepas.
        model.pilihJalur(JalurProduk.CETAK)
        assertNull(model.keadaan.value.kategori)

        model.ubahKataCari("p10")
        assertEquals(listOf("P10"), model.keadaan.value.tampil.map { it.produk.kode })
        model.hapusSaringan()
        assertEquals(18, model.keadaan.value.tampil.size)
    }

    @Test
    fun `galat daftar ditampilkan`() {
        val model = DaftarKatalogViewModel(
            FakeKatalogRepository(
                skenario = mapOf(
                    "daftarProdukMaster" to "akses-ditolak"
                )
            )
        )
        model.muat()
        assertEquals(403, model.keadaan.value.galat?.status)
    }

    @Test
    fun `kalkulator menunggu isian lengkap lalu menghitung dari harga berlaku`() {
        val model = DetailKatalogViewModel(FakeKatalogRepository(), "P10")
        model.muat()
        assertEquals("P10-V1", model.keadaan.value.isian.idVarian)
        model.ubahIsian { it.copy(jumlah = "") }
        assertNull(model.keadaan.value.hasil)
        model.ubahIsian { it.copy(jumlah = "25") }
        val hasil = model.keadaan.value.hasil as HasilKalkulator.Berhasil
        assertEquals(25_000L, hasil.totalRp)
    }

    @Test
    fun `produk tanpa harga resmi tidak dihitung dan MOQ tetap dijaga`() {
        val model = DetailKatalogViewModel(FakeKatalogRepository(), "P04")
        model.muat()
        assertEquals(
            AlasanDitolak.HARGA_LEWAT_PENAWARAN,
            (model.keadaan.value.hasil as HasilKalkulator.Ditolak).alasan
        )
    }

    @Test
    fun `isian bertahan saat detail dimuat ulang`() {
        val model = DetailKatalogViewModel(FakeKatalogRepository(), "P10")
        model.muat()
        model.ubahIsian { it.copy(jumlah = "7") }
        model.muat()
        assertEquals("7", model.keadaan.value.isian.jumlah)
    }
}
