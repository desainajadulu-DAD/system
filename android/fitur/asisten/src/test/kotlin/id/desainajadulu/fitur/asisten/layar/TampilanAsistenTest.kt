package id.desainajadulu.fitur.asisten.layar

import android.graphics.Bitmap
import androidx.compose.ui.graphics.asAndroidBitmap
import androidx.compose.ui.test.captureToImage
import androidx.compose.ui.test.hasText
import androidx.compose.ui.test.junit4.v2.createComposeRule
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.onRoot
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.performScrollTo
import com.openui.compose.OpenUIView
import com.openui.lang.OpenUIError
import id.desainajadulu.core.data.asisten.FakeAsistenRepository
import id.desainajadulu.core.desain.TemaDad
import id.desainajadulu.fitur.asisten.pustaka.PustakaAsisten
import java.io.File
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode

/**
 * Uji layar Asisten Owner dan pustaka OpenUI DAD, serta pembuat tangkapan layar untuk tinjauan Owner
 * (`fitur/asisten/build/tangkapan-layar/`).
 */
@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(qualifiers = "w411dp-h891dp")
class TampilanAsistenTest {
    @get:Rule
    val aturan = createComposeRule()

    private fun pasang() {
        val model = AsistenViewModel(FakeAsistenRepository(jedaMs = 0))
        aturan.setContent { TemaDad(gelap = false) { LayarAsisten(onPesan = {}, model = model) } }
    }

    private fun tungguTeks(teks: String) {
        aturan.waitUntil(BATAS_TUNGGU_MS) {
            aturan.onAllNodes(hasText(teks, substring = true)).fetchSemanticsNodes().isNotEmpty()
        }
    }

    private fun simpan(nama: String) {
        val folder = File("build/tangkapan-layar").apply { mkdirs() }
        val gambar = aturan.onRoot().captureToImage().asAndroidBitmap()
        File(folder, "$nama.png").outputStream().use { gambar.compress(Bitmap.CompressFormat.PNG, KUALITAS, it) }
    }

    @Test
    fun `layar awal menawarkan pertanyaan pembuka berbahasa Indonesia`() {
        pasang()
        aturan.onNodeWithText("Asisten Owner").assertExists()
        aturan.onNodeWithText("Ringkasan kasir hari ini").assertExists()
        simpan("01-asisten-awal")
    }

    @Test
    fun `pertanyaan kasir dijawab dengan metrik, grafik, dan tabel dari data contoh`() {
        pasang()
        aturan.onNodeWithText("Ringkasan kasir hari ini").performClick()
        tungguTeks("Rp 305.000")
        aturan.onNodeWithText("Seharusnya di laci").assertExists()
        aturan.onNodeWithText("Data contoh, belum data asli.").assertExists()
        aturan.onNodeWithTag(TAG_JAWABAN_ASISTEN).assertExists()
        simpan("02-asisten-dasbor-kasir")
    }

    @Test
    fun `tombol lanjutan di jawaban mengirim pertanyaan berikutnya`() {
        pasang()
        aturan.onNodeWithText("Ringkasan kasir hari ini").performClick()
        tungguTeks("Rp 305.000")
        aturan.onNode(hasText("Pesanan siap diambil")).performScrollTo().performClick()
        tungguTeks("Jatuh tempo hari ini")
        simpan("03-asisten-pesanan")
    }

    @Test
    fun `formulir cari tampil dengan kolom dan tombol`() {
        pasang()
        aturan.onNodeWithText("Cari pesanan").performClick()
        tungguTeks("Saring pesanan")
        aturan.onNodeWithText("Nama atau nomor").assertExists()
        simpan("04-asisten-formulir")
    }

    @Test
    fun `program yang salah melaporkan galat, program yang benar tanpa galat`() {
        var galatBenar: List<OpenUIError>? = null
        var galatSalah: List<OpenUIError>? = null
        aturan.setContent {
            TemaDad(gelap = false) {
                androidx.compose.foundation.layout.Column {
                    OpenUIView(
                        PROGRAM_BENAR,
                        false,
                        PustakaAsisten,
                        onError = { galatBenar = it }
                    )
                    OpenUIView(PROGRAM_SALAH, false, PustakaAsisten, onError = { galatSalah = it })
                }
            }
        }
        aturan.waitForIdle()
        aturan.onNodeWithText("Rp 1.000").assertExists()
        assertEquals(emptyList<OpenUIError>(), galatBenar.orEmpty())
        assertTrue(galatSalah.orEmpty().isNotEmpty())
    }

    private companion object {
        const val BATAS_TUNGGU_MS = 5_000L
        const val KUALITAS = 100
        val PROGRAM_BENAR = """
            root = Screen([m], "Uji")
            m = Metric("Kas", "Rp 1.000")
        """.trimIndent()
        const val PROGRAM_SALAH = """root = Screen(Metric("Kas"))"""
    }
}
