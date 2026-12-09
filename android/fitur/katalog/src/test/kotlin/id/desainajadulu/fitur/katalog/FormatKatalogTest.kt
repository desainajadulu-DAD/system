package id.desainajadulu.fitur.katalog

import org.junit.Assert.assertEquals
import org.junit.Test

class FormatKatalogTest {
    @Test
    fun `luas cm2 ditampilkan dalam m2 dengan koma desimal tanpa nol di belakang`() {
        assertEquals("3", formatLuasM2(30_000))
        assertEquals("1,125", formatLuasM2(11_250))
        assertEquals("0,9471", formatLuasM2(9_471))
        assertEquals("2,5", formatLuasM2(25_000))
        assertEquals("0,0001", formatLuasM2(1))
    }

    @Test
    fun `angka isian hanya menyisakan digit dan dibatasi panjangnya`() {
        assertEquals("12", saringAngka("1a2-", 7))
        assertEquals("12345", saringAngka("1234567", 5))
        assertEquals("", saringAngka("abc", 5))
    }
}
