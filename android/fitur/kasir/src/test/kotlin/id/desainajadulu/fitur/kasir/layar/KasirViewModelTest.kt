package id.desainajadulu.fitur.kasir.layar

import id.desainajadulu.fitur.kasir.model.MetodeBayar
import id.desainajadulu.fitur.kasir.model.ProdukKasir
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class KasirViewModelTest {
    private val produk = ProdukKasir("A", "Stempel", "3×5", "Stempel", "pcs", 75_000)

    private fun modelSiapBayar() = KasirViewModel().apply {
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
}
