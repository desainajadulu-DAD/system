package id.desainajadulu.core.kamera

import android.graphics.Bitmap
import android.graphics.BitmapFactory
import androidx.test.ext.junit.runners.AndroidJUnit4
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.annotation.GraphicsMode

@RunWith(AndroidJUnit4::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
class KompresFotoTest {
    @Test
    fun `foto besar diperkecil ke sisi terpanjang 2000 piksel dan dikompres JPEG`() {
        val asli = Bitmap.createBitmap(4000, 3000, Bitmap.Config.ARGB_8888)
        val isi = kompresFoto(asli)
        val hasil = BitmapFactory.decodeByteArray(isi, 0, isi.size)
        assertEquals(2000, hasil.width)
        assertEquals(1500, hasil.height)
        // Penanda awal berkas JPEG.
        assertTrue(isi[0] == 0xFF.toByte() && isi[1] == 0xD8.toByte())
    }

    @Test
    fun `foto diputar sesuai sensor kamera`() {
        val asli = Bitmap.createBitmap(400, 300, Bitmap.Config.ARGB_8888)
        val isi = kompresFoto(asli, putar = 90)
        val hasil = BitmapFactory.decodeByteArray(isi, 0, isi.size)
        assertEquals(300, hasil.width)
        assertEquals(400, hasil.height)
    }
}
