package id.desainajadulu.fitur.katalog.model

import id.desainajadulu.core.data.HasilData
import id.desainajadulu.core.data.katalog.FakeKatalogRepository
import id.desainajadulu.core.data.katalog.ProdukKatalog
import kotlinx.coroutines.test.runTest
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

/**
 * Tes kalkulator harga murni (tanpa jaringan) untuk tabel contoh TASK-021 dan validasi MOQ/kelipatan (MST-07, MST-08).
 */
class KalkulatorHargaTest {
    private suspend fun daftarContoh(): List<ProdukKatalog> {
        val hasil = FakeKatalogRepository().daftarProduk()
        return (hasil as HasilData.Berhasil).data.produk
    }

    @Test
    fun `banner 300 x 100 cm menghasilkan Rp 75000 bulat rupiah`() = runTest {
        val p01 = daftarContoh().first { it.kode == "P01" }
        val hasil = KalkulatorHarga.hitung(
            produk = p01,
            varian = p01.varian.first(),
            jumlah = 1,
            panjangCm = 300,
            lebarCm = 100
        )
        assertTrue(hasil is HasilKalkulator.Berhasil)
        val berhasil = hasil as HasilKalkulator.Berhasil
        assertEquals(75_000L, berhasil.totalRp)
        assertEquals(25_000L, berhasil.hargaSatuanRp)
        assertEquals("3,00 m²", berhasil.luasM2PerUnit)
    }

    @Test
    fun `banner ukuran pecahan m2 dibulatkan ke rupiah terdekat tanpa floating point`() = runTest {
        val p01 = daftarContoh().first { it.kode == "P01" }
        // 150 x 75 cm = 11.250 cm2 = 1.125 m2 * Rp 25.000 = Rp 28.125
        val hasil = KalkulatorHarga.hitung(
            produk = p01,
            varian = p01.varian.first(),
            jumlah = 1,
            panjangCm = 150,
            lebarCm = 75
        )
        val berhasil = hasil as HasilKalkulator.Berhasil
        assertEquals(28_125L, berhasil.totalRp)
    }

    @Test
    fun `stiker A3 10 lembar memakai tingkat harga grosir Rp 8000`() = runTest {
        val p03 = daftarContoh().first { it.kode == "P03" }
        val hasil = KalkulatorHarga.hitung(
            produk = p03,
            varian = p03.varian.first(),
            jumlah = 10,
            panjangCm = null,
            lebarCm = null
        )
        val berhasil = hasil as HasilKalkulator.Berhasil
        assertEquals(8_000L, berhasil.hargaSatuanRp)
        assertEquals(80_000L, berhasil.totalRp)
    }

    @Test
    fun `kaos DTF 1 pcs ditolak karena di bawah MOQ 2 pcs`() = runTest {
        val p04 = daftarContoh().first { it.kode == "P04" }
        val hasil = KalkulatorHarga.hitung(
            produk = p04,
            varian = p04.varian.first(),
            jumlah = 1,
            panjangCm = null,
            lebarCm = null
        )
        assertTrue(hasil is HasilKalkulator.Gagal)
        val gagal = hasil as HasilKalkulator.Gagal
        assertEquals(JenisGalatKalkulator.DI_BAWAH_MOQ, gagal.jenis)
    }

    @Test
    fun `nota 40 blok diterima dengan total Rp 480000`() = runTest {
        val p07 = daftarContoh().first { it.kode == "P07" }
        val hasil = KalkulatorHarga.hitung(
            produk = p07,
            varian = p07.varian.first(),
            jumlah = 40,
            panjangCm = null,
            lebarCm = null
        )
        val berhasil = hasil as HasilKalkulator.Berhasil
        assertEquals(480_000L, berhasil.totalRp)
    }

    @Test
    fun `nota 50 blok ditolak karena bukan kelipatan 40 blok`() = runTest {
        val p07 = daftarContoh().first { it.kode == "P07" }
        val hasil = KalkulatorHarga.hitung(
            produk = p07,
            varian = p07.varian.first(),
            jumlah = 50,
            panjangCm = null,
            lebarCm = null
        )
        assertTrue(hasil is HasilKalkulator.Gagal)
        assertEquals(JenisGalatKalkulator.BUKAN_KELIPATAN, (hasil as HasilKalkulator.Gagal).jenis)
    }

    @Test
    fun `produk tanpa harga resmi ditolak sebagai harga lewat penawaran`() = runTest {
        val w01 = daftarContoh().first { it.kode == "W01" }
        val hasil = KalkulatorHarga.hitung(
            produk = w01,
            varian = w01.varian.first(),
            jumlah = 1,
            panjangCm = null,
            lebarCm = null
        )
        assertTrue(hasil is HasilKalkulator.Gagal)
        assertEquals(JenisGalatKalkulator.HARGA_PENAWARAN, (hasil as HasilKalkulator.Gagal).jenis)
    }
}
