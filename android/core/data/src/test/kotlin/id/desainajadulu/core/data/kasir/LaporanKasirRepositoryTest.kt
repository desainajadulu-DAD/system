package id.desainajadulu.core.data.kasir

import id.desainajadulu.core.data.HasilData
import id.desainajadulu.core.data.contoh.JenisContoh
import id.desainajadulu.core.data.contoh.PembacaContoh
import kotlinx.coroutines.test.runTest
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

class LaporanKasirRepositoryTest {
    private val pembaca = PembacaContoh()

    // Tes kontrak sisi Android: setiap contoh laporan kasir harus bisa dibaca model Kotlin tanpa galat.
    @Test
    fun `semua contoh laporan kasir dari kontrak cocok dengan model Kotlin`() = runTest {
        val nama = pembaca.daftar("kasir-laporan", "laporanHarianKasir").filter { it.jenis != JenisContoh.PERMINTAAN }
        assertTrue(nama.isNotEmpty())
        nama.forEach { entri ->
            val hasil = FakeLaporanKasirRepository(skenario = entri.nama).laporan("2026-12-10")
            assertEquals(entri.nama, entri.jenis == JenisContoh.BERHASIL, hasil is HasilData.Berhasil)
        }
    }

    @Test
    fun `tanggal contoh berisi data, tanggal lain kosong dengan tanggal yang diminta`() = runTest {
        val repo = FakeLaporanKasirRepository()
        val tanggal = repo.tanggalBawaan("2030-01-01")
        val isi = (repo.laporan(tanggal) as HasilData.Berhasil).data.laporan
        assertEquals(2, isi.sesi.size)
        assertEquals(isi.ringkasan.penjualanBersihRp, isi.ringkasan.perMetode.sumOf { it.totalRp })

        val kosong = (repo.laporan("2026-01-02") as HasilData.Berhasil).data.laporan
        assertEquals("2026-01-02", kosong.tanggal)
        assertTrue(kosong.sesi.isEmpty())
    }

    @Test
    fun `CSV contoh memuat penjualan bersih dan ditandai data contoh`() = runTest {
        val repo = FakeLaporanKasirRepository()
        val csv = (repo.csv(repo.tanggalBawaan("2030-01-01")) as HasilData.Berhasil).data
        assertTrue(csv.startsWith("\uFEFF"))
        assertTrue(csv.contains("DATA CONTOH"))
        assertTrue(csv.contains(""""Penjualan bersih (Rp)","246000""""))
    }

    @Test
    fun `akses ditolak diteruskan ke CSV`() = runTest {
        val hasil = FakeLaporanKasirRepository(skenario = "akses-ditolak").csv("2026-12-10")
        assertEquals("AKSES_DITOLAK", (hasil as HasilData.Galat).kode)
    }
}
