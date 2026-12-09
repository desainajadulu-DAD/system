package id.desainajadulu.fitur.katalog

import android.graphics.Bitmap
import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.asAndroidBitmap
import androidx.compose.ui.test.captureToImage
import androidx.compose.ui.test.hasContentDescription
import androidx.compose.ui.test.hasSetTextAction
import androidx.compose.ui.test.junit4.v2.createComposeRule
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.onRoot
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.performScrollTo
import androidx.compose.ui.test.performTextInput
import androidx.lifecycle.SavedStateHandle
import id.desainajadulu.core.desain.TemaDad
import java.io.File
import org.junit.Assume.assumeTrue
import org.junit.Before
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode

/**
 * Pembuat tangkapan layar untuk pull request tahap frontend, bukan gerbang kualitas. Hanya berjalan bila
 * variabel lingkungan `DAD_TANGKAPAN_LAYAR` berisi jalur lengkap folder tujuan
 * (`docs/tangkapan-layar/task-022`), lalu jalankan `:fitur:katalog:testDebugUnitTest --tests "*TangkapanLayar*"`.
 */
@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
class TangkapanLayarKatalogTest {
    @get:Rule
    val aturan = createComposeRule()

    private val folder: File? = System.getenv("DAD_TANGKAPAN_LAYAR")?.let(::File)

    @Before
    fun periksa() = assumeTrue("DAD_TANGKAPAN_LAYAR tidak diisi", folder != null)

    private fun tampilkan(gelap: Boolean = false, isi: @Composable () -> Unit) =
        aturan.setContent { TemaDad(gelap = gelap) { isi() } }

    private fun daftar(gelap: Boolean = false) = tampilkan(gelap) {
        LayarDaftarProduk({}, {}, DaftarProdukViewModel(RepositoriKatalogUji(), SavedStateHandle()))
    }

    private fun detail(id: String) = tampilkan {
        LayarDetailProduk({}, {}, DetailProdukViewModel(RepositoriKatalogUji(), id))
    }

    private fun kalkulator(id: String) = tampilkan {
        LayarKalkulator({}, KalkulatorViewModel(RepositoriKatalogUji(), id, SavedStateHandle()))
    }

    private fun isi(label: String, teks: String) =
        aturan.onNode(hasSetTextAction() and hasContentDescription(label)).performScrollTo().performTextInput(teks)

    private fun simpan(nama: String) {
        aturan.waitForIdle()
        val berkas = File(folder, "$nama.png").apply { parentFile?.mkdirs() }
        berkas.outputStream().use {
            aturan.onRoot().captureToImage().asAndroidBitmap().compress(Bitmap.CompressFormat.PNG, MUTU, it)
        }
    }

    @Test
    @Config(qualifiers = "w411dp-h891dp")
    fun `hp daftar produk`() {
        daftar()
        simpan("hp-01-katalog-daftar")
    }

    @Test
    @Config(qualifiers = "w411dp-h891dp")
    fun `hp daftar disaring proyek`() {
        daftar()
        aturan.onNodeWithText("Proyek").performClick()
        simpan("hp-02-katalog-saring-proyek")
    }

    @Test
    @Config(qualifiers = "w411dp-h891dp")
    fun `hp detail kaos`() {
        detail("prd-p04")
        simpan("hp-03-detail-kaos-moq-harga")
    }

    @Test
    @Config(qualifiers = "w411dp-h891dp")
    fun `hp detail container booth`() {
        detail("prd-w03")
        simpan("hp-04-detail-container-lewat-penawaran")
    }

    @Test
    @Config(qualifiers = "w411dp-h891dp")
    fun `hp kalkulator banner`() {
        kalkulator("prd-p12")
        isi("Lebar (cm)", "300")
        isi("Tinggi (cm)", "100")
        isi("Jumlah (PCS)", "1")
        aturan.onNodeWithText("Hitung").performScrollTo().performClick()
        aturan.mainClock.advanceTimeBy(JEDA_ANIMASI_MS)
        simpan("hp-05-kalkulator-banner-hasil")
    }

    @Test
    @Config(qualifiers = "w411dp-h891dp")
    fun `hp kalkulator kaos di bawah MOQ`() {
        kalkulator("prd-p04")
        isi("Jumlah (PCS)", "1")
        aturan.onNodeWithText("Hitung").performScrollTo().performClick()
        simpan("hp-06-kalkulator-kaos-di-bawah-moq")
    }

    @Test
    @Config(qualifiers = "w411dp-h891dp")
    fun `hp daftar gelap`() {
        daftar(gelap = true)
        simpan("gelap-01-katalog-daftar")
    }

    @Test
    @Config(qualifiers = "w840dp-h1280dp")
    fun `tablet daftar produk`() {
        daftar()
        simpan("tablet-01-katalog-daftar")
    }

    @Test
    @Config(qualifiers = "w840dp-h1280dp")
    fun `tablet kalkulator nota`() {
        kalkulator("prd-p07")
        isi("Jumlah (BLOK)", "40")
        aturan.onNodeWithText("Hitung").performScrollTo().performClick()
        aturan.mainClock.advanceTimeBy(JEDA_ANIMASI_MS)
        simpan("tablet-02-kalkulator-nota-hasil")
    }

    private companion object {
        const val MUTU = 100
        const val JEDA_ANIMASI_MS = 1_000L
    }
}
