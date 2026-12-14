package id.desainajadulu.fitur.kasir.layar

import id.desainajadulu.core.data.pelanggan.FakePelangganRepository
import id.desainajadulu.fitur.kasir.model.LabelStruk
import id.desainajadulu.fitur.kasir.model.PelangganKasir
import id.desainajadulu.fitur.kasir.model.keStruk
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.test.TestCoroutineScheduler
import kotlinx.coroutines.test.UnconfinedTestDispatcher
import kotlinx.coroutines.test.resetMain
import kotlinx.coroutines.test.setMain
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test

/** TASK-114: pilih pelanggan di kasir dengan data contoh (nama dan nomor fiktif dari `core/data/contoh`). */
@OptIn(ExperimentalCoroutinesApi::class)
class PengendaliPelangganKasirTest {
    private val penjadwal = TestCoroutineScheduler()
    private var urutanId = 0

    @Before
    fun siapkan() = Dispatchers.setMain(UnconfinedTestDispatcher(penjadwal))

    @After
    fun bersihkan() = Dispatchers.resetMain()

    private fun model() = KasirViewModel(buatId = {
        "kunci-${++urutanId}"
    }, repositoriPelanggan = FakePelangganRepository())

    @Test
    fun `awalnya pelanggan umum dan daftar dimuat saat lembar dibuka`() {
        val model = model()
        assertNull(model.keadaan.value.pelanggan)
        model.pelanggan.muatUlang()
        val keadaan = model.pelanggan.keadaan.value
        assertFalse(keadaan.memuat)
        assertTrue(keadaan.hasil.isNotEmpty())
    }

    @Test
    fun `cari nama setelah jeda mengetik`() {
        val model = model()
        model.pelanggan.cari("Budi")
        assertEquals("Budi", model.pelanggan.keadaan.value.kataCari)
        penjadwal.advanceUntilIdle()
        val hasil = model.pelanggan.keadaan.value.hasil
        assertTrue(hasil.isNotEmpty())
        assertTrue(hasil.all { it.nama.contains("Budi") })
    }

    @Test
    fun `pilih lalu kembali ke pelanggan umum`() {
        val model = model()
        model.pelanggan.pilih(PelangganKasir("plg-x", "Sari Uji", "6281200000009"))
        assertEquals("plg-x", model.keadaan.value.pelanggan?.id)
        model.pelanggan.pilih(null)
        assertNull(model.keadaan.value.pelanggan)
    }

    @Test
    fun `tambah pelanggan baru langsung terpilih`() {
        val model = model()
        var ditutup = false
        model.pelanggan.tambah(" Rina Uji ", "081299998888") { ditutup = true }
        assertTrue(ditutup)
        val terpilih = model.keadaan.value.pelanggan
        assertEquals("Rina Uji", terpilih?.nama)
        assertEquals("6281299998888", terpilih?.whatsapp)
        assertFalse(model.pelanggan.keadaan.value.menyimpan)
    }

    @Test
    fun `nomor yang sudah terdaftar ditolak dengan pesan server`() {
        val model = model()
        var ditutup = false
        model.pelanggan.tambah("Nama Lain", "081200001002") { ditutup = true }
        assertFalse(ditutup)
        assertNotNull(model.pelanggan.keadaan.value.galatTambah)
        assertNull(model.keadaan.value.pelanggan)
        model.pelanggan.bersihkanGalatTambah()
        assertNull(model.pelanggan.keadaan.value.galatTambah)
    }

    @Test
    fun `transaksi data contoh menyimpan pelanggan untuk struk`() {
        val model = model()
        model.bukaKasir(100_000)
        val produk = model.keadaan.value.produk.first()
        model.tambah(produk)
        model.ubahCatatan(produk.kode, "Teks stempel uji")
        model.lihatKeranjang()
        model.keBayar()
        model.ubahDiterima(1_000_000)
        model.pelanggan.pilih(PelangganKasir("plg-x", "Sari Uji", "6281200000009"))
        model.selesaikan()
        val transaksi = checkNotNull(model.keadaan.value.transaksiTerakhir)
        assertEquals("Sari Uji", transaksi.pelanggan?.nama)
        val struk = transaksi.keStruk("Ayura", LabelStruk("Tunai", "Kembalian", "LUNAS", "Terima kasih."))
        assertEquals("Sari Uji", struk.pelanggan)
    }

    @Test
    fun `nomor 628 ditampilkan dengan awalan 08`() {
        assertEquals("081200000009", tampilanWhatsapp("6281200000009"))
        assertNull(tampilanWhatsapp(null))
    }
}
