package id.desainajadulu.fitur.akses.keamanan

import java.security.GeneralSecurityException
import javax.crypto.KeyGenerator
import org.junit.Assert.assertArrayEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotEquals
import org.junit.Assert.assertThrows
import org.junit.Assert.assertTrue
import org.junit.Test

class HashPinTest {
    private val hashPin = HashPin(iterasi = 1_000)

    @Test
    fun `PIN yang sama cocok dan PIN lain ditolak`() {
        val tersimpan = hashPin.buat("246810")
        assertTrue(hashPin.cocok("246810", tersimpan))
        assertFalse(hashPin.cocok("246811", tersimpan))
        assertFalse(hashPin.cocok("", tersimpan))
    }

    @Test
    fun `PIN asli tidak ikut tersimpan dan garam acak membuat hash berbeda`() {
        val a = hashPin.buat("123456")
        val b = hashPin.buat("123456")
        assertFalse(a.toString().contains("123456"))
        assertNotEquals(a.garam, b.garam)
        assertNotEquals(a.hash, b.hash)
    }

    @Test
    fun `hanya tepat 6 angka yang sah sebagai PIN`() {
        assertTrue(HashPin.pinSah("000000"))
        listOf("12345", "1234567", "12a456", "١٢٣٤٥٦", "12 456").forEach { assertFalse(it, HashPin.pinSah(it)) }
        assertThrows(IllegalArgumentException::class.java) { hashPin.buat("12345") }
    }
}

class PenyandiAesGcmTest {
    private val kunci = KeyGenerator.getInstance("AES").apply { init(256) }.generateKey()
    private val penyandi = PenyandiAesGcm { kunci }

    @Test
    fun `data kembali utuh setelah dienkripsi lalu didekripsi`() {
        val asli = "token-rahasia".toByteArray()
        assertArrayEquals(asli, penyandi.dekripsi(penyandi.enkripsi(asli)))
    }

    @Test
    fun `hasil enkripsi tidak memuat teks asli dan berbeda setiap kali`() {
        val asli = "token-rahasia".toByteArray()
        val a = penyandi.enkripsi(asli)
        val b = penyandi.enkripsi(asli)
        assertFalse(String(a, Charsets.ISO_8859_1).contains("token-rahasia"))
        assertFalse(a.contentEquals(b))
    }

    @Test
    fun `data yang diubah atau dibaca dengan kunci lain ditolak`() {
        val sandi = penyandi.enkripsi("token-rahasia".toByteArray())
        val diubah = sandi.copyOf().also { it[it.size - 1] = (it[it.size - 1] + 1).toByte() }
        assertThrows(GeneralSecurityException::class.java) { penyandi.dekripsi(diubah) }

        val kunciLain = KeyGenerator.getInstance("AES").apply { init(256) }.generateKey()
        assertThrows(GeneralSecurityException::class.java) { PenyandiAesGcm { kunciLain }.dekripsi(sandi) }
        assertThrows(GeneralSecurityException::class.java) { penyandi.dekripsi(ByteArray(5)) }
    }
}
