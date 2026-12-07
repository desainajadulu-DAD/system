package id.desainajadulu.core.umum

import org.junit.Assert.assertEquals
import org.junit.Test
import java.time.Instant

class FormatTanggalTest {
    @Test
    fun `tanggal memakai nama bulan bahasa Indonesia`() {
        val waktu = Instant.parse("2026-12-07T03:00:00Z")
        assertEquals("7 Desember 2026", formatTanggal(waktu))
    }

    @Test
    fun `tanggal dihitung dalam zona WIB bukan UTC`() {
        // 17.30 UTC tanggal 7 = 00.30 WIB tanggal 8.
        val waktu = Instant.parse("2026-12-07T17:30:00Z")
        assertEquals("8 Desember 2026", formatTanggal(waktu))
    }

    @Test
    fun `tepat sebelum tengah malam WIB masih tanggal yang sama`() {
        val waktu = Instant.parse("2026-12-07T16:59:59Z")
        assertEquals("7 Desember 2026", formatTanggal(waktu))
    }

    @Test
    fun `tanggal dan jam memakai titik pada jam dan akhiran WIB`() {
        val waktu = Instant.parse("2026-01-05T07:05:00Z")
        assertEquals("5 Januari 2026, 14.05 WIB", formatTanggalJam(waktu))
    }

    @Test
    fun `jam tengah malam ditulis 00`() {
        val waktu = Instant.parse("2026-08-16T17:00:00Z")
        assertEquals("17 Agustus 2026, 00.00 WIB", formatTanggalJam(waktu))
    }

    @Test
    fun `zona WIB adalah Asia Jakarta`() {
        assertEquals("Asia/Jakarta", ZonaWib.id)
    }
}
