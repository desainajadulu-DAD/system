package id.desainajadulu.fitur.katalog

import androidx.lifecycle.SavedStateHandle
import id.desainajadulu.core.data.HasilData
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
import org.junit.Before
import org.junit.Test

@OptIn(ExperimentalCoroutinesApi::class)
class KalkulatorViewModelTest {
    private val pengatur = StandardTestDispatcher()

    @Before
    fun siapkan() = Dispatchers.setMain(pengatur)

    @After
    fun bereskan() = Dispatchers.resetMain()

    private fun TestScope.model(
        produkId: String,
        repositori: RepositoriKatalogUji = RepositoriKatalogUji(),
        penyimpan: SavedStateHandle = SavedStateHandle()
    ): KalkulatorViewModel {
        val model = KalkulatorViewModel(repositori, produkId, penyimpan)
        advanceUntilIdle()
        return model
    }

    /** Isi kalkulator persis seperti contoh permintaan kontrak bernama [nama], lalu tekan Hitung. */
    private fun TestScope.hitungContoh(nama: String): KalkulatorViewModel {
        val permintaan = DataUjiKatalog.permintaan(nama)
        val produkId = "prd-" + permintaan.varianId.split("-")[1]
        val model = model(produkId)
        model.pilihVarian(permintaan.varianId)
        permintaan.ukuran?.let {
            model.ubahLebar(it.lebarCm.toString())
            model.ubahTinggi(it.tinggiCm.toString())
        }
        model.ubahJumlah(permintaan.jumlah.toString())
        model.hitung()
        advanceUntilIdle()
        return model
    }

    // Kriteria TASK-022: harga yang tampil sama dengan hasil server untuk tabel contoh TASK-021.
    @Test
    fun `banner 300 x 100 cm, stiker A3, dan nota 40 blok sama dengan hasil server`() = runTest(pengatur) {
        mapOf("permintaan-banner" to "banner", "permintaan-stiker" to "stiker", "permintaan-nota" to "nota")
            .forEach { (permintaan, server) ->
                val hasil = hitungContoh(permintaan).hasil.value
                assertEquals(permintaan, KeadaanHitung.Berhasil(DataUjiKatalog.hitunganServer(server)), hasil)
            }
    }

    @Test
    fun `kaos DTF 1 pcs ditolak dengan pesan MOQ dari server di bawah isian jumlah`() = runTest(pengatur) {
        val server = DataUjiKatalog.jawabanServer("kaos-dtf-di-bawah-moq") as HasilData.Galat
        val hasil = hitungContoh("permintaan-kaos-dtf").hasil.value as KeadaanHitung.Galat
        assertEquals(BidangGalat.JUMLAH, hasil.bidang)
        assertEquals(server.kode, hasil.kode)
        assertEquals(server.pesan, hasil.pesan)
    }

    @Test
    fun `varian awal adalah varian pertama yang punya harga`() = runTest(pengatur) {
        assertEquals("var-p04-dtf", model("prd-p04").varianId.value)
        assertEquals("var-w03-10ft", model("prd-w03").varianId.value)
    }

    @Test
    fun `jumlah kosong ditolak di HP tanpa memanggil server`() = runTest(pengatur) {
        val repositori = RepositoriKatalogUji()
        val model = model("prd-p10", repositori)
        model.hitung()
        advanceUntilIdle()
        val hasil = model.hasil.value as KeadaanHitung.Galat
        assertEquals(BidangGalat.JUMLAH, hasil.bidang)
        assertEquals(R.string.kalkulator_galat_jumlah_kosong, hasil.pesanLokal)
        assertEquals(0, repositori.jumlahPanggilHitung)
    }

    @Test
    fun `banner tanpa ukuran ditolak di HP`() = runTest(pengatur) {
        val model = model("prd-p12")
        model.ubahJumlah("1")
        model.hitung()
        advanceUntilIdle()
        val hasil = model.hasil.value as KeadaanHitung.Galat
        assertEquals(BidangGalat.UKURAN, hasil.bidang)
        assertEquals(R.string.kalkulator_galat_ukuran_kosong, hasil.pesanLokal)
    }

    @Test
    fun `ukuran dan jumlah di atas batas kontrak ditolak di HP`() = runTest(pengatur) {
        val model = model("prd-p12")
        model.ubahLebar("10001")
        model.ubahTinggi("100")
        model.ubahJumlah("1")
        model.hitung()
        advanceUntilIdle()
        assertEquals(R.string.kalkulator_galat_ukuran_maksimal, (model.hasil.value as KeadaanHitung.Galat).pesanLokal)

        model.ubahLebar("100")
        model.ubahJumlah("1000001")
        model.hitung()
        advanceUntilIdle()
        assertEquals(R.string.kalkulator_galat_jumlah_maksimal, (model.hasil.value as KeadaanHitung.Galat).pesanLokal)
    }

    @Test
    fun `menghitung menampilkan keadaan memuat`() = runTest(pengatur) {
        val repositori = RepositoriKatalogUji()
        val model = model("prd-p10", repositori)
        model.ubahJumlah("10")
        repositori.penahan = CompletableDeferred()
        model.hitung()
        advanceUntilIdle()
        assertEquals(KeadaanHitung.Menghitung, model.hasil.value)
        repositori.penahan?.complete(Unit)
        advanceUntilIdle()
        assertEquals(KeadaanHitung.Berhasil(DataUjiKatalog.hitunganServer("stiker")), model.hasil.value)
    }

    @Test
    fun `mengubah isian atau varian menghapus hasil lama`() = runTest(pengatur) {
        val model = hitungContoh("permintaan-stiker")
        model.ubahJumlah("11")
        assertEquals(KeadaanHitung.Kosong, model.hasil.value)

        val kaos = hitungContoh("permintaan-kaos-dtf")
        kaos.pilihVarian("var-p04-sablon")
        assertEquals(KeadaanHitung.Kosong, kaos.hasil.value)
    }

    @Test
    fun `isian hanya menerima angka`() = runTest(pengatur) {
        val model = model("prd-p12")
        model.ubahJumlah("1a2-")
        model.ubahLebar("3 0,0")
        assertEquals("12", model.jumlah.value)
        assertEquals("300", model.lebar.value)
    }

    @Test
    fun `isian dan varian pulih dari penyimpan keadaan`() = runTest(pengatur) {
        val penyimpan = SavedStateHandle()
        model("prd-p04", penyimpan = penyimpan).apply {
            pilihVarian("var-p04-sablon")
            ubahJumlah("24")
        }
        val pulih = model("prd-p04", penyimpan = penyimpan)
        assertEquals("var-p04-sablon", pulih.varianId.value)
        assertEquals("24", pulih.jumlah.value)
    }

    @Test
    fun `produk yang tidak ada menampilkan galat`() = runTest(pengatur) {
        val keadaan = model("prd-tidak-ada").keadaanProduk.value as KeadaanData.Galat
        assertEquals("TIDAK_DITEMUKAN", keadaan.kode)
    }

    @Test
    fun `detail produk memuat lalu berhasil`() = runTest(pengatur) {
        val repositori = RepositoriKatalogUji().apply { penahan = CompletableDeferred() }
        val model = DetailProdukViewModel(repositori, "prd-p04")
        advanceUntilIdle()
        assertEquals(KeadaanData.Memuat, model.keadaan.value)
        repositori.penahan?.complete(Unit)
        advanceUntilIdle()
        assertEquals("P04", ((model.keadaan.value as KeadaanData.Berhasil<Produk>).data).kode)
    }
}
