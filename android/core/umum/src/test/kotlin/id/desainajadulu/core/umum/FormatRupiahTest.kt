package id.desainajadulu.core.umum

import org.junit.Assert.assertEquals
import org.junit.Test

class FormatRupiahTest {
    @Test
    fun `nol ditulis Rp0`() {
        assertEquals("Rp0", formatRupiah(0L))
    }

    @Test
    fun `angka di bawah seribu tanpa pemisah`() {
        assertEquals("Rp999", formatRupiah(999L))
    }

    @Test
    fun `tepat seribu memakai titik sebagai pemisah ribuan`() {
        assertEquals("Rp1.000", formatRupiah(1_000L))
    }

    @Test
    fun `contoh dari task Rp1_250_000`() {
        assertEquals("Rp1.250.000", formatRupiah(1_250_000L))
    }

    @Test
    fun `angka besar miliaran`() {
        assertEquals("Rp12.345.678.901", formatRupiah(12_345_678_901L))
    }

    @Test
    fun `nilai negatif diberi tanda minus di depan`() {
        assertEquals("-Rp1.250.000", formatRupiah(-1_250_000L))
    }

    @Test
    fun `batas atas Long tidak meluap`() {
        assertEquals("Rp9.223.372.036.854.775.807", formatRupiah(Long.MAX_VALUE))
    }

    @Test
    fun `batas bawah Long tidak meluap`() {
        assertEquals("-Rp9.223.372.036.854.775.808", formatRupiah(Long.MIN_VALUE))
    }
}
