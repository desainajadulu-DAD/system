package id.desainajadulu.core.data.kasir

import id.desainajadulu.core.data.HasilData
import id.desainajadulu.core.data.contoh.JenisContoh
import id.desainajadulu.core.data.contoh.PembacaContoh
import kotlinx.coroutines.test.runTest
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

class LaporanKasirRepositoryTest {
    // Tes kontrak sisi Android: setiap contoh laporan kasir harus bisa dibaca model Kotlin tanpa galat.
    @Test
    fun `semua contoh laporan kasir dari kontrak cocok dengan model Kotlin`() = runTest {
        PembacaContoh().daftar("laporan-kasir", "laporanKasirHarian")
            .filter { it.jenis != JenisContoh.PERMINTAAN }
            .forEach { FakeLaporanKasirRepository(skenario = it.nama).harian(null) }
    }

    @Test
    fun `tanggal contoh berisi data lengkap dan total sama dengan jumlah sesi`() = runTest {
        val hasil = FakeLaporanKasirRepository().harian(FakeLaporanKasirRepository.TANGGAL_CONTOH)
        val laporan = (hasil as HasilData.Berhasil).data.laporan
        assertEquals(2, laporan.sesi.size)
        assertEquals(laporan.sesi.sumOf { it.penjualanBersihRp }, laporan.total.penjualanBersihRp)
        assertEquals(-1_000L, laporan.total.selisihRp)
        assertEquals(1, laporan.sesi.first().ringkasanVoid.disetujui)
    }

    @Test
    fun `tanggal lain kosong dengan tanggal yang diminta, bukan angka contoh`() = runTest {
        val hasil = FakeLaporanKasirRepository().harian("2026-12-20")
        val laporan = (hasil as HasilData.Berhasil).data.laporan
        assertEquals("2026-12-20", laporan.tanggal)
        assertTrue(laporan.sesi.isEmpty())
        assertEquals(0L, laporan.total.penjualanBersihRp)
    }

    @Test
    fun `peran tanpa hak mendapat galat akses ditolak`() = runTest {
        val hasil = FakeLaporanKasirRepository(skenario = "akses-ditolak").harian(null)
        assertEquals("AKSES_DITOLAK", (hasil as HasilData.Galat).kode)
    }
}
