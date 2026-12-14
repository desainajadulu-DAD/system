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
    fun `kelipatan sesudah MOQ, tombol tambah melangkah sesuai kelipatan dan jumlah lain ditolak`() {
        val brosur = ProdukKasir("B", "Brosur", "A5", "Cetak", "lembar", 1_000, moq = 100, kelipatan = 50)
        val keranjang = Keranjang().tambah(brosur).tambah(brosur)
        assertEquals(150, keranjang.jumlahDari("B"))
        assertTrue(keranjang.siapDibayar)
        val salah = keranjang.ubahJumlah("B", 160)
        assertTrue(salah.baris.single().bukanKelipatan)
        assertFalse(salah.siapDibayar)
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

    @Test
    fun `produk wajib catatan belum siap dibayar sampai catatan terisi`() {
        val wajib = stempel.copy(wajibCatatan = true)
        val keranjang = Keranjang().tambah(wajib).tambah(stiker)
        assertTrue(keranjang.baris.first().butuhCatatan)
        assertEquals("A", keranjang.belumBercatatan?.produk?.kode)
        assertFalse(keranjang.siapDibayar)
        val berisi = keranjang.ubahCatatan("A", "  CV MAJU\nTinta biru  ")
        assertEquals("CV MAJU\nTinta biru", berisi.baris.first().catatan)
        assertNull(berisi.belumBercatatan)
        assertTrue(berisi.siapDibayar)
    }

    @Test
    fun `catatan kosong dihapus, catatan dipotong 500 huruf, dan catatan tetap saat jumlah diubah`() {
        val keranjang = Keranjang().tambah(stempel).ubahCatatan("A", "Teks")
        assertNull(keranjang.ubahCatatan("A", "   ").baris.single().catatan)
        assertEquals(500, keranjang.ubahCatatan("A", "x".repeat(600)).baris.single().catatan?.length)
        assertEquals("Teks", keranjang.ubahJumlah("A", 3).baris.single().catatan)
        assertTrue(keranjang.siapDibayar) // Produk tanpa wajib catatan boleh bercatatan atau tidak.
    }
}
