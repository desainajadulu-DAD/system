package id.desainajadulu.core.umum

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

class NomorWhatsappTest {
    @Test
    fun `nomor ketikan staf dibersihkan dari spasi, tanda hubung, dan tanda tambah`() {
        assertEquals("081200001001", bersihkanNomor("0812-0000-1001"))
        assertEquals("6281200001001", bersihkanNomor("+62 812 0000 1001"))
    }

    @Test
    fun `nomor sah diawali 08 atau 628 dengan 10 sampai 15 angka`() {
        assertTrue(nomorWhatsappSah("0812345678"))
        assertTrue(nomorWhatsappSah("6281200001001"))
        assertFalse(nomorWhatsappSah("081234567"))
        assertFalse(nomorWhatsappSah("0712345678"))
        assertFalse(nomorWhatsappSah("0812-0000-1001"))
    }

    @Test
    fun `nomor dibakukan ke 628 seperti di server`() {
        assertEquals("6281200001001", bakukanNomor("081200001001"))
        assertEquals("6281200001001", bakukanNomor("6281200001001"))
        assertNull(bakukanNomor("12345"))
    }

    @Test
    fun `nomor 628 ditampilkan dalam format lokal yang mudah didiktekan`() {
        assertEquals("0812-0000-1001", tampilanWhatsapp("6281200001001"))
        assertEquals("0812-3456-78", tampilanWhatsapp("62812345678"))
    }
}
