package id.desainajadulu.core.data.kasir

import id.desainajadulu.core.data.HasilData
import id.desainajadulu.core.data.contoh.JenisContoh
import id.desainajadulu.core.data.contoh.PembacaContoh
import kotlinx.coroutines.test.runTest
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

class KasirRepositoryTest {
    private val pembaca = PembacaContoh()

    private fun skenario(endpoint: String) =
        pembaca.daftar("kasir", endpoint).filter { it.jenis != JenisContoh.PERMINTAAN }.map { it.nama }

    // Tes kontrak sisi Android: setiap contoh kasir harus bisa dibaca model Kotlin tanpa galat.
    @Test
    fun `semua contoh kasir dari kontrak cocok dengan model Kotlin`() = runTest {
        val buka = pembaca.bacaPermintaan("kasir", "bukaKasir", "permintaan", PermintaanBukaKasir.serializer())
        val tunai = pembaca.bacaPermintaan(
            "kasir",
            "buatTransaksiKasir",
            "permintaan-tunai",
            PermintaanTransaksiKasir.serializer()
        )
        val tutup = pembaca.bacaPermintaan("kasir", "tutupKasir", "permintaan", PermintaanTutupKasir.serializer())
        skenario("sesiKasirAktif").forEach { FakeKasirRepository(skenario = mapOf("sesiKasirAktif" to it)).sesiAktif() }
        skenario("bukaKasir").forEach { FakeKasirRepository(skenario = mapOf("bukaKasir" to it)).bukaKasir(buka) }
        skenario("buatTransaksiKasir").forEach {
            FakeKasirRepository(skenario = mapOf("buatTransaksiKasir" to it)).buatTransaksi(tunai)
        }
        skenario("tutupKasir").forEach {
            FakeKasirRepository(skenario = mapOf("tutupKasir" to it)).tutupKasir("ksr-contoh-0001", tutup)
        }
        FakeKasirRepository().indikator()
    }

    @Test
    fun `tutup kasir contoh mencatat selisih kurang beserta alasannya`() = runTest {
        val tutup = pembaca.bacaPermintaan("kasir", "tutupKasir", "permintaan", PermintaanTutupKasir.serializer())
        val hasil = FakeKasirRepository().tutupKasir("ksr-contoh-0001", tutup)
        val sesi = (hasil as HasilData.Berhasil).data.sesi
        assertEquals("DITUTUP", sesi.status)
        assertEquals(-1_000L, sesi.penutupan?.selisihRp)
        assertTrue(sesi.penutupan?.alasanSelisih?.isNotBlank() == true)
    }

    @Test
    fun `kasir belum dibuka menjadi galat yang bisa ditampilkan`() = runTest {
        val tunai = pembaca.bacaPermintaan(
            "kasir",
            "buatTransaksiKasir",
            "permintaan-tunai",
            PermintaanTransaksiKasir.serializer()
        )
        val hasil = FakeKasirRepository(
            skenario = mapOf("buatTransaksiKasir" to "kasir-belum-dibuka")
        ).buatTransaksi(tunai)
        assertEquals("KASIR_BELUM_DIBUKA", (hasil as HasilData.Galat).kode)
    }
}
