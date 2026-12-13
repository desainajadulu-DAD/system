package id.desainajadulu.core.data.katalog

import id.desainajadulu.core.data.HasilData
import id.desainajadulu.core.data.contoh.PembacaContoh
import kotlinx.coroutines.test.runTest
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test

class KatalogRepositoryTest {
    private val pembaca = PembacaContoh()

    private fun <T> berhasil(hasil: HasilData<T>): T = (hasil as HasilData.Berhasil).data

    // Tes kontrak sisi Android: setiap contoh master yang dibaca layar katalog cocok dengan model Kotlin.
    @Test
    fun `contoh daftar, detail, dan usulan harga dari kontrak cocok dengan model Kotlin`() {
        val modul = "master"
        listOf(
            "daftarProdukMaster" to ResponsDaftarProduk.serializer(),
            "detailProdukMaster" to DetailProduk.serializer(),
            "putuskanHargaProduk" to ResponsUsulanHarga.serializer(),
            "ajukanHargaProduk" to ResponsUsulanHarga.serializer()
        ).forEach { (endpoint, serializer) ->
            pembaca.daftar(modul, endpoint).filter { it.jenis.name != "PERMINTAAN" }.forEach {
                pembaca.jawab(modul, endpoint, it.nama, serializer)
            }
        }
    }

    @Test
    fun `daftar berisi 18 produk dua jalur dan satu produk berharga contoh`() = runTest {
        val produk = berhasil(FakeKatalogRepository(pembaca).daftar()).produk
        assertEquals(18, produk.size)
        assertEquals(setOf(JalurProduk.CETAK, JalurProduk.PROYEK), produk.map { it.produk.jalur }.toSet())
        assertEquals(listOf("P10"), produk.filter { it.harga == KeadaanHarga.BERLAKU }.map { it.produk.kode })
    }

    @Test
    fun `detail memakai contoh kontrak atau dibentuk dari daftar`() = runTest {
        val repo = FakeKatalogRepository(pembaca)
        assertEquals(2, berhasil(repo.detail("P04")).produk.varian.size)
        assertNull(berhasil(repo.detail("W03")).hargaBerlaku)
        assertEquals("P10", berhasil(repo.detail("P10")).hargaBerlaku?.kodeProduk)
        assertEquals(404, (repo.detail("X99") as HasilData.Galat).status)
    }

    @Test
    fun `skenario galat diteruskan apa adanya`() = runTest {
        val repo = FakeKatalogRepository(pembaca, mapOf("daftarProdukMaster" to "akses-ditolak"))
        assertEquals(403, (repo.daftar() as HasilData.Galat).status)
    }
}
