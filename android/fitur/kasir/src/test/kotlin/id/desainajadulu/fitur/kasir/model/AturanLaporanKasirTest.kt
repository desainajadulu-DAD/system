package id.desainajadulu.fitur.kasir.model

import java.time.LocalDate
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

class AturanLaporanKasirTest {
    @Test
    fun `arah selisih kurang, cocok, dan lebih`() {
        assertEquals(ArahSelisih.KURANG, AturanLaporanKasir.arahSelisih(-1_000))
        assertEquals(ArahSelisih.COCOK, AturanLaporanKasir.arahSelisih(0))
        assertEquals(ArahSelisih.LEBIH, AturanLaporanKasir.arahSelisih(500))
    }

    @Test
    fun `geser tanggal melewati batas bulan dan tahun`() {
        assertEquals("2026-11-30", AturanLaporanKasir.geserTanggal("2026-12-01", -1))
        assertEquals("2027-01-01", AturanLaporanKasir.geserTanggal("2026-12-31", 1))
        assertNull(AturanLaporanKasir.geserTanggal("10-12-2026", 1))
    }

    @Test
    fun `hari berikutnya hanya boleh sebelum hari ini`() {
        val hariIni = LocalDate.parse("2026-12-14")
        assertTrue(AturanLaporanKasir.bolehMaju("2026-12-13", hariIni))
        assertFalse(AturanLaporanKasir.bolehMaju("2026-12-14", hariIni))
        assertFalse(AturanLaporanKasir.bolehMaju("bukan-tanggal", hariIni))
    }
}
