package id.desainajadulu.fitur.kasir.model

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

class KeranjangTest {
    private val stempel = ProdukKasir("A", "Stempel", "3×5", "Stempel", "pcs", 75_000)
    private val stiker = ProdukKasir("B", "Stiker", "A3", "Stiker", "lembar", 12_000, moq = 2)

    @Test
    fun `produk baru masuk sebanyak MOQ dan total dihitung bilangan bulat`() {
        val keranjang = Keranjang().tambah(stempel).tambah(stiker)
        assertEquals(1, keranjang.jumlahDari("A"))
        assertEquals(2, keranjang.jumlahDari("B"))
        assertEquals(75_000L + 24_000L, keranjang.totalRp)
        assertEquals(3, keranjang.jumlahBarang)
    }

    @Test
    fun `menambah produk yang sama menaikkan jumlah`() {
        val keranjang = Keranjang().tambah(stempel).tambah(stempel)
        assertEquals(1, keranjang.baris.size)
        assertEquals(150_000L, keranjang.totalRp)
    }

    @Test
    fun `jumlah di bawah MOQ membuat keranjang belum siap dibayar`() {
        val keranjang = Keranjang().tambah(stiker).ubahJumlah("B", 1)
        assertTrue(keranjang.baris.single().kurangDariMoq)
        assertFalse(keranjang.siapDibayar)
    }

    @Test
    fun `jumlah nol menghapus baris dan keranjang kosong tidak siap dibayar`() {
        val keranjang = Keranjang().tambah(stempel).ubahJumlah("A", 0)
        assertTrue(keranjang.kosong)
        assertFalse(keranjang.siapDibayar)
    }

    @Test
    fun `kembalian hanya ada bila uang cukup`() {
        assertEquals(25_000L, HitungBayar.kembalian(75_000, 100_000))
        assertEquals(0L, HitungBayar.kembalian(75_000, 75_000))
        assertNull(HitungBayar.kembalian(75_000, 50_000))
        assertNull(HitungBayar.kembalian(75_000, null))
    }

    @Test
    fun `saran nominal berisi uang pas lalu pembulatan ke atas tanpa duplikat`() {
        assertEquals(listOf(99_000L, 100_000L), HitungBayar.saranNominal(99_000))
        assertEquals(listOf(120_000L, 150_000L, 200_000L), HitungBayar.saranNominal(120_000))
        assertEquals(emptyList<Long>(), HitungBayar.saranNominal(0))
    }
}
