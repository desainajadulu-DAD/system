package id.desainajadulu.fitur.katalog.layar

import android.graphics.Bitmap
import androidx.compose.ui.graphics.asAndroidBitmap
import androidx.compose.ui.test.captureToImage
import androidx.compose.ui.test.junit4.v2.createComposeRule
import androidx.compose.ui.test.onAllNodesWithText
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.onRoot
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.performScrollTo
import id.desainajadulu.core.desain.TemaDad
import java.io.File
import java.io.FileOutputStream
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode

/**
 * Menghasilkan tangkapan layar Robolectric Native Graphics untuk peninjauan visual UI Katalog & Kalkulator.
 */
@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(qualifiers = "w412dp-h915dp-xxhdpi")
class TangkapanLayarKatalogTest {
    @get:Rule
    val aturan = createComposeRule()

    @Test
    fun simpanTangkapanLayarDaftarDanKalkulator() {
        val folder = System.getProperty("dad.tangkapanDir")
            ?.let(::File)
            ?: File("build/tangkapan-katalog")
        folder.mkdirs()

        aturan.setContent {
            TemaDad {
                LayarKatalog(onKembali = {})
            }
        }
        aturan.waitForIdle()
        simpanBitmap(aturan.onRoot().captureToImage().asAndroidBitmap(), File(folder, "katalog-daftar.png"))

        aturan.onAllNodesWithText("Banner & Spanduk")[1].performClick()
        aturan.waitForIdle()
        aturan.onNodeWithText("Hitung harga").performScrollTo().performClick()
        aturan.waitForIdle()
        simpanBitmap(aturan.onRoot().captureToImage().asAndroidBitmap(), File(folder, "katalog-kalkulator.png"))
    }

    private fun simpanBitmap(bitmap: Bitmap, berkas: File) {
        FileOutputStream(berkas).use { keluar ->
            bitmap.compress(Bitmap.CompressFormat.PNG, 100, keluar)
        }
    }
}
