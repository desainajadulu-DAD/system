package id.desainajadulu.core.desain.komponen

import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test

class TautanWhatsAppTest {
    @Test
    fun `nomor berawalan 0 diubah ke kode negara 62`() {
        assertEquals("6281234567890", TautanWhatsApp.normalisasiNomor("081234567890"))
    }

    @Test
    fun `spasi tanda hubung dan plus dibuang`() {
        assertEquals("6281234567890", TautanWhatsApp.normalisasiNomor("+62 812-3456-7890"))
        assertEquals("6281234567890", TautanWhatsApp.normalisasiNomor("(0812) 3456.7890"))
    }

    @Test
    fun `nomor yang bukan HP Indonesia ditolak`() {
        assertNull(TautanWhatsApp.normalisasiNomor(""))
        assertNull(TautanWhatsApp.normalisasiNomor("0211234567"))
        assertNull(TautanWhatsApp.normalisasiNomor("0812abc"))
        assertNull(TautanWhatsApp.normalisasiNomor("+1 555 0100"))
    }

    @Test
    fun `tautan berisi nomor dan pesan yang dikodekan`() {
        assertEquals(
            "https://wa.me/6281234567890?text=Halo%20Kak%2C%20pesanan%20%2312%20siap",
            TautanWhatsApp.buat("0812-3456-7890", "Halo Kak, pesanan #12 siap")
        )
    }

    @Test
    fun `tautan tidak dibuat untuk nomor tidak valid`() {
        assertNull(TautanWhatsApp.buat("12", "Halo"))
    }
}
