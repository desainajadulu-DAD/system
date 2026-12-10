package id.desainajadulu.core.data.katalog

import id.desainajadulu.core.data.HasilData
import id.desainajadulu.core.data.contoh.JenisContoh
import id.desainajadulu.core.data.contoh.PembacaContoh
import kotlinx.coroutines.test.runTest
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class KatalogRepositoryTest {
    private val pembaca = PembacaContoh()

    private fun skenario(endpoint: String) =
        pembaca.daftar("katalog", endpoint).filter { it.jenis != JenisContoh.PERMINTAAN }.map { it.nama }

    @Test
    fun `semua contoh katalog dari kontrak cocok dengan model Kotlin`() = runTest {
        val permintaanBanner = pembaca.bacaPermintaan(
            "katalog",
            "katalog.hitungHarga",
            "hitung-banner-permintaan",
            PermintaanHitungHarga.serializer()
        )
        skenario("katalog.daftarProduk").forEach {
            FakeKatalogRepository(skenario = mapOf("katalog.daftarProduk" to it)).daftarProduk()
        }
        skenario("katalog.hitungHarga").forEach {
            FakeKatalogRepository(skenario = mapOf("katalog.hitungHarga" to it)).hitungHarga(permintaanBanner)
        }
    }

    @Test
    fun `daftar contoh memuat P01 P03 P04 P07 dan W01 dengan penanda harga penawaran`() = runTest {
        val hasil = FakeKatalogRepository().daftarProduk()
        val produk = (hasil as HasilData.Berhasil).data.produk
        assertEquals(listOf("P01", "P03", "P04", "P07", "W01"), produk.map { it.kode })
        val w01 = produk.first { it.kode == "W01" }
        assertFalse(w01.punyaHargaResmi)
        assertEquals("PENAWARAN", w01.caraHitung)
    }

    @Test
    fun `contoh galat bawah MOQ mengembalikan VALIDASI_GAGAL`() = runTest {
        val permintaan = pembaca.bacaPermintaan(
            "katalog",
            "katalog.hitungHarga",
            "hitung-banner-permintaan",
            PermintaanHitungHarga.serializer()
        )
        val hasil = FakeKatalogRepository(
            skenario = mapOf("katalog.hitungHarga" to "hitung-bawah-moq")
        ).hitungHarga(permintaan)
        assertEquals("VALIDASI_GAGAL", (hasil as HasilData.Galat).kode)
        assertTrue(hasil.pesan?.contains("MOQ") == true)
    }
}
