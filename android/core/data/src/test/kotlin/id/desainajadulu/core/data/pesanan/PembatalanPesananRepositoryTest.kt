package id.desainajadulu.core.data.pesanan

import id.desainajadulu.core.data.HasilData
import id.desainajadulu.core.data.contoh.JenisContoh
import id.desainajadulu.core.data.contoh.PembacaContoh
import kotlinx.coroutines.test.runTest
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

class PembatalanPesananRepositoryTest {
    private val pembaca = PembacaContoh()

    private fun <T> berhasil(h: HasilData<T>): T = (h as HasilData.Berhasil).data

    // Tes kontrak sisi Android: setiap contoh pembatalan harus bisa dibaca model Kotlin tanpa galat.
    @Test
    fun `semua contoh pembatalan dari kontrak cocok dengan model Kotlin`() {
        listOf("pratinjauPembatalan", "ajukanPembatalan", "jalankanPembatalan").forEach { endpoint ->
            val semua = pembaca.daftar(MODUL, endpoint).filter { it.jenis != JenisContoh.PERMINTAAN }
            assertTrue(endpoint, semua.isNotEmpty())
            semua.forEach { entri ->
                val hasil = pembaca.jawab(MODUL, endpoint, entri.nama, ResponsPembatalan.serializer())
                assertEquals(
                    "$endpoint/${entri.nama}",
                    entri.jenis == JenisContoh.BERHASIL,
                    hasil is HasilData.Berhasil
                )
            }
        }
        pembaca.bacaPermintaan(MODUL, "ajukanPembatalan", "permintaan", PermintaanAjukanPembatalan.serializer())
        pembaca.bacaPermintaan(MODUL, "jalankanPembatalan", "permintaan", PermintaanJalankanPembatalan.serializer())
    }

    @Test
    fun `repositori palsu mengingat pengajuan dan pembatalan terakhir`() = runTest {
        val repo = FakePembatalanPesananRepository(pembaca)
        assertEquals(LangkahPembatalan.AJUKAN, berhasil(repo.pratinjau(ID)).langkah)

        repo.ajukan(ID, PermintaanAjukanPembatalan(KUNCI, 5, "Pelanggan batal", null, null))
        assertEquals(LangkahPembatalan.MENUNGGU_PERSETUJUAN, berhasil(repo.pratinjau(ID)).langkah)

        repo.jalankan(ID, PermintaanJalankanPembatalan(KUNCI, 6))
        val akhir = berhasil(repo.pratinjau(ID))
        assertEquals(LangkahPembatalan.SUDAH_DIBATALKAN, akhir.langkah)
        assertEquals(StatusPembatalan.SELESAI, akhir.terakhir?.status)
    }

    @Test
    fun `skenario galat diteruskan apa adanya dan tidak mengubah pratinjau`() = runTest {
        val repo = FakePembatalanPesananRepository(pembaca, mapOf("jalankanPembatalan" to "belum-disetujui"))
        val galat = repo.jalankan(ID, PermintaanJalankanPembatalan(KUNCI, 5)) as HasilData.Galat
        assertEquals("PERSETUJUAN_BELUM_DISETUJUI", galat.kode)
        assertEquals(LangkahPembatalan.AJUKAN, berhasil(repo.pratinjau(ID)).langkah)
    }

    private companion object {
        const val MODUL = "pembatalan-pesanan"
        const val ID = "psn-demo-0001"
        const val KUNCI = "00000000-0000-4000-8000-000000000001"
    }
}
