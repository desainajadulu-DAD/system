package id.desainajadulu.fitur.kasir.layar

import id.desainajadulu.fitur.kasir.data.GudangKasirMemori
import id.desainajadulu.fitur.kasir.model.LangkahKasir
import id.desainajadulu.fitur.kasir.model.MetodeBayar
import id.desainajadulu.fitur.kasir.model.ProdukKasir
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.ExperimentalCoroutinesApi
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

@OptIn(ExperimentalCoroutinesApi::class)
class KasirViewModelTest {
    private val produk = ProdukKasir("A", "Stempel", "3×5", "Stempel", "pcs", 75_000)
    private val gudang = GudangKasirMemori()

    @Before
    fun siapkan() = Dispatchers.setMain(UnconfinedTestDispatcher())

    @After
    fun bersihkan() = Dispatchers.resetMain()

    private fun modelSiapBayar() = KasirViewModel(gudang).apply {
        bukaKasir(200_000)
        tambah(produk)
        lihatKeranjang()
        keBayar()
    }

    @Test
    fun `tunai kurang tidak bisa diselesaikan`() {
        val model = modelSiapBayar()
        model.ubahDiterima(50_000)
        model.selesaikan()
        assertEquals(LangkahKasir.BAYAR, model.keadaan.value.langkah)
    }

    @Test
    fun `tunai cukup tercatat dengan kembalian`() {
        val model = modelSiapBayar()
        model.ubahDiterima(100_000)
        model.selesaikan()
        val transaksi = model.keadaan.value.transaksiTerakhir!!
        assertEquals(LangkahKasir.SELESAI, model.keadaan.value.langkah)
        assertEquals(25_000L, transaksi.kembalianRp)
        assertEquals("KSR-CONTOH-0001", transaksi.nomor)
    }

    @Test
    fun `non tunai tercatat sebesar total tanpa isian uang`() {
        val model = modelSiapBayar()
        model.pilihMetode(MetodeBayar.QRIS)
        model.selesaikan()
        assertEquals(75_000L, model.keadaan.value.transaksiTerakhir!!.diterimaRp)
    }

    @Test
    fun `kembali mundur satu langkah dan berhenti di daftar produk`() {
        val model = modelSiapBayar()
        assertTrue(model.mundur())
        assertEquals(LangkahKasir.KERANJANG, model.keadaan.value.langkah)
        assertTrue(model.mundur())
        assertEquals(LangkahKasir.BELANJA, model.keadaan.value.langkah)
        assertFalse(model.mundur())
    }

    @Test
    fun `transaksi baru mengosongkan keranjang tetapi kasir tetap buka`() {
        val model = modelSiapBayar()
        model.pilihMetode(MetodeBayar.TRANSFER)
        model.selesaikan()
        model.transaksiBaru()
        assertTrue(model.keadaan.value.keranjang.kosong)
        assertTrue(model.keadaan.value.kasirBuka)
        assertEquals(MetodeBayar.TUNAI, model.keadaan.value.metode)
    }

    @Test
    fun `keranjang tersimpan otomatis dan dipulihkan saat layar dibuka lagi`() {
        val model = modelSiapBayar()
        assertEquals(LangkahKasir.BAYAR, gudang.draf?.langkah)
        val baru = KasirViewModel(gudang)
        val keadaan = baru.keadaan.value
        assertTrue(keadaan.dimuat)
        assertEquals(1, keadaan.barangDipulihkan)
        assertEquals(LangkahKasir.BAYAR, keadaan.langkah)
        assertEquals(model.keadaan.value.keranjang, keadaan.keranjang)
    }

    @Test
    fun `transaksi tercatat menghapus draf dan tetap ada setelah dibuka lagi`() {
        val model = modelSiapBayar()
        model.ubahDiterima(100_000)
        model.selesaikan()
        assertNull(gudang.draf)
        val baru = KasirViewModel(gudang).keadaan.value
        assertEquals(1, baru.ringkasan.jumlahTransaksi)
        assertEquals(275_000L, baru.seharusnyaDiLaciRp)
    }

    @Test
    fun `tutup kasir ditolak selama keranjang berisi`() {
        val model = modelSiapBayar()
        assertFalse(model.tutup.mulai())
        assertNull(model.keadaan.value.tutup)
    }

    @Test
    fun `selisih tanpa alasan tidak bisa ditutup dan isian tetap utuh`() {
        val model = KasirViewModel(gudang).apply { bukaKasir(200_000) }
        assertTrue(model.tutup.mulai())
        model.tutup.ubahJumlah(100_000, 1)
        model.tutup.ajukan()
        val isian = model.keadaan.value.tutup!!
        assertTrue(isian.sudahDicoba)
        assertFalse(isian.tanyaKonfirmasi)
        assertEquals(100_000L, isian.uangFisikRp)
        model.tutup.konfirmasi()
        assertTrue(model.keadaan.value.kasirBuka)
    }

    @Test
    fun `tutup dengan alasan tersimpan dan kasir kembali tertutup`() {
        val model = KasirViewModel(gudang, jam = { 1L }).apply { bukaKasir(200_000) }
        model.tutup.mulai()
        model.tutup.ubahJumlah(100_000, 1)
        model.tutup.ubahJumlah(50_000, 2)
        model.tutup.ubahJumlah(10_000, 1)
        model.tutup.ubahAlasan("  Kembalian transaksi terakhir lupa diberikan  ")
        model.tutup.ajukan()
        assertTrue(model.keadaan.value.tutup!!.tanyaKonfirmasi)
        model.tutup.konfirmasi()
        val hasil = model.keadaan.value.hasilTutup!!.penutupan!!
        assertEquals(10_000L, hasil.selisihRp)
        assertEquals("Kembalian transaksi terakhir lupa diberikan", hasil.alasanSelisih)
        assertFalse(model.keadaan.value.kasirBuka)
        assertNotNull(gudang.sesi?.penutupan)
        assertFalse(KasirViewModel(gudang).keadaan.value.kasirBuka)
    }

    @Test
    fun `uang pas tidak menyimpan alasan`() {
        val model = KasirViewModel(gudang).apply { bukaKasir(200_000) }
        model.tutup.mulai()
        model.tutup.ubahJumlah(100_000, 2)
        model.tutup.ajukan()
        model.tutup.konfirmasi()
        assertNull(model.keadaan.value.hasilTutup!!.penutupan!!.alasanSelisih)
        model.tutup.selesai()
        assertNull(model.keadaan.value.hasilTutup)
    }

    @Test
    fun `indikator dimuat dari data contoh`() {
        val indikator = KasirViewModel(gudang).keadaan.value.indikator!!
        assertEquals(3, indikator.siapDiambil)
        assertEquals(1, indikator.jatuhTempoHariIni)
    }
}
