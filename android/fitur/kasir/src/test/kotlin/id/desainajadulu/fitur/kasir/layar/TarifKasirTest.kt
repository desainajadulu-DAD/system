package id.desainajadulu.fitur.kasir.layar

import id.desainajadulu.core.data.pelanggan.TarifPos
import id.desainajadulu.fitur.kasir.model.Keranjang
import id.desainajadulu.fitur.kasir.model.PelangganKasir
import id.desainajadulu.fitur.kasir.model.ProdukKasir
import org.junit.Assert.assertEquals
import org.junit.Test

class TarifKasirTest {
    @Test
    fun hargaMengikutiJumlahDanKembaliKeRetail() {
        val produk = ProdukKasir("V1", "Kartu", "Doff", "Cetak", "LBR", 5000)
        val tarif = listOf(TarifPos("V1", 5, 3000), TarifPos("V1", 2, 4500))
        val awal = KeadaanKasir(
            produk = listOf(produk),
            pelanggan = PelangganKasir("p", "Mitra", null, "Grosir", tarif),
            keranjang = Keranjang().tambah(produk).ubahJumlah("V1", 5),
            diterimaRp = 25000
        ).hitungSegmen()
        assertEquals(15000L, awal.keranjang.totalRp)
        assertEquals(null, awal.diterimaRp)
        val turun = awal.copy(keranjang = awal.keranjang.ubahJumlah("V1", 2)).hitungSegmen()
        assertEquals(9000L, turun.keranjang.totalRp)
        assertEquals(10000L, turun.copy(pelanggan = null).hitungSegmen().keranjang.totalRp)
    }
}
