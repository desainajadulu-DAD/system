package id.desainajadulu.core.data.kasir

import id.desainajadulu.core.data.HasilData
import id.desainajadulu.core.data.contoh.JenisContoh
import id.desainajadulu.core.data.contoh.PembacaContoh
import kotlinx.coroutines.test.runTest
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

class VoidKasirRepositoryTest {
    private val pembaca = PembacaContoh()

    private fun skenario(endpoint: String) =
        pembaca.daftar("kasir-void", endpoint).filter { it.jenis != JenisContoh.PERMINTAAN }.map { it.nama }

    // Tes kontrak sisi Android: setiap contoh void kasir harus bisa dibaca model Kotlin tanpa galat.
    @Test
    fun `semua contoh void kasir dari kontrak cocok dengan model Kotlin`() = runTest {
        val ajukan = pembaca.bacaPermintaan(
            "kasir-void",
            "ajukanVoidKasir",
            "permintaan",
            PermintaanAjukanVoid.serializer()
        )
        val setuju = pembaca.bacaPermintaan(
            "kasir-void",
            "putuskanVoidKasir",
            "permintaan-setuju",
            PermintaanKeputusanVoid.serializer()
        )
        skenario("transaksiSesiKasir").forEach {
            FakeVoidKasirRepository(skenario = mapOf("transaksiSesiKasir" to it)).transaksiSesi("ksr-contoh-0001")
        }
        skenario("ajukanVoidKasir").forEach {
            FakeVoidKasirRepository(skenario = mapOf("ajukanVoidKasir" to it)).ajukan("trx-contoh-0001", ajukan)
        }
        skenario("daftarVoidKasir").forEach {
            FakeVoidKasirRepository(skenario = mapOf("daftarVoidKasir" to it)).daftar("MENUNGGU")
        }
        skenario("putuskanVoidKasir").forEach {
            FakeVoidKasirRepository(skenario = mapOf("putuskanVoidKasir" to it)).putuskan("void-contoh-0001", setuju)
        }
    }

    @Test
    fun `transaksi yang void-nya disetujui tetap tampil dengan tanda dibatalkan`() = runTest {
        val transaksi = (FakeVoidKasirRepository().transaksiSesi("ksr") as HasilData.Berhasil).data.transaksi
        val batal = transaksi.single { it.dibatalkan }
        assertEquals("DISETUJUI", batal.pengajuanVoid?.status)
        assertEquals(batal.totalRp, batal.pengajuanVoid?.uangDikembalikanRp)
        assertTrue(!batal.bolehDiajukanVoid)
    }

    @Test
    fun `menolak memakai contoh tolak dan tidak mengembalikan uang`() = runTest {
        val permintaan = PermintaanKeputusanVoid("k", "TOLAK", "Bukan salah input.")
        val hasil = (FakeVoidKasirRepository().putuskan("v", permintaan) as HasilData.Berhasil).data.pengajuan
        assertEquals("DITOLAK", hasil.status)
        assertNull(hasil.uangDikembalikanRp)
    }
}
