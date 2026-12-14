package id.desainajadulu.fitur.kasir.layar

import android.graphics.Bitmap
import androidx.compose.ui.graphics.asAndroidBitmap
import androidx.compose.ui.test.assertIsDisplayed
import androidx.compose.ui.test.captureToImage
import androidx.compose.ui.test.hasScrollToIndexAction
import androidx.compose.ui.test.hasText
import androidx.compose.ui.test.junit4.v2.createComposeRule
import androidx.compose.ui.test.onAllNodesWithText
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.onRoot
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.performScrollTo
import androidx.compose.ui.test.performScrollToNode
import id.desainajadulu.core.data.kasir.FakeKasirRepository
import id.desainajadulu.core.data.kasir.OrangKasir
import id.desainajadulu.core.desain.TemaDad
import java.io.File
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode

private const val KUALITAS_PNG = 100

/**
 * Uji layar antrean pesanan kasir (TASK-116) dengan data contoh kontrak, dan tangkapan layar untuk tinjauan Owner
 * di `fitur/kasir/build/tangkapan-layar/`.
 */
@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(qualifiers = "w411dp-h891dp")
class TampilanAntreanTest {
    @get:Rule
    val aturan = createComposeRule()

    private val model = AntreanViewModel(FakeKasirRepository(), OrangKasir("usr-9", "Rina"), jedaCariMs = 0)
    private val pesan = mutableListOf<String>()
    private var kembali = 0

    private fun pasang(gelap: Boolean = false) {
        aturan.setContent {
            TemaDad(gelap = gelap) {
                LayarAntreanKasir(
                    pelaku = OrangKasir("usr-9", "Rina"),
                    onPesan = { pesan += it },
                    onKembali = { kembali++ },
                    model = model
                )
            }
        }
        aturan.waitForIdle()
    }

    private fun gulirKe(teks: String) {
        aturan.onNode(hasScrollToIndexAction()).performScrollToNode(hasText(teks))
    }

    private fun simpan(nama: String) {
        val folder = File("build/tangkapan-layar").apply { mkdirs() }
        val gambar = aturan.onRoot().captureToImage().asAndroidBitmap()
        File(folder, "$nama.png").outputStream().use { gambar.compress(Bitmap.CompressFormat.PNG, KUALITAS_PNG, it) }
    }

    @Test
    fun `antrean contoh tampil dengan label data contoh dan saringan berjumlah`() {
        pasang()
        aturan.onNodeWithText("Antrean kasir").assertIsDisplayed()
        aturan.onNodeWithText("Data contoh · perubahan hanya di HP ini").assertIsDisplayed()
        aturan.onNodeWithText("Semua (6)").assertIsDisplayed()
        aturan.onNodeWithText("Perlu dikerjakan (3)").assertIsDisplayed()
        aturan.onNodeWithText("Serahkan ke pelanggan").assertIsDisplayed()
        aturan.onNodeWithText("Kabari lewat WhatsApp").assertIsDisplayed()
        simpan("antrean-terang")
    }

    @Test
    fun `menunggu verifikasi tidak punya tombol mulai`() {
        pasang()
        aturan.onNodeWithText("Menunggu verifikasi (1)").performScrollTo().performClick()
        aturan.waitForIdle()
        aturan.onNodeWithText("Belum boleh dikerjakan sampai Admin memverifikasi mutasi.", substring = true)
            .assertIsDisplayed()
        assertEquals(0, aturan.onAllNodesWithText("Mulai kerjakan").fetchSemanticsNodes().size)
    }

    @Test
    fun `mulai kerjakan memajukan tahap dan memberi pesan`() {
        pasang()
        gulirKe("Mulai kerjakan")
        aturan.onNodeWithText("Mulai kerjakan").performClick()
        aturan.waitForIdle()
        assertEquals(listOf("Pesanan mulai dikerjakan"), pesan)
        assertEquals(0, aturan.onAllNodesWithText("Mulai kerjakan").fetchSemanticsNodes().size)
    }

    @Test
    fun `perlu diperbaiki meminta alasan lewat lembar bawah`() {
        pasang()
        gulirKe("Perlu diperbaiki")
        aturan.onAllNodesWithText("Perlu diperbaiki")[0].performClick()
        aturan.waitForIdle()
        aturan.onNodeWithText("Apa yang perlu diperbaiki?").assertIsDisplayed()
        simpan("antrean-perbaikan")
    }

    @Test
    fun `serahkan meminta konfirmasi lalu menghapus kartu`() {
        pasang()
        aturan.onNodeWithText("Serahkan ke pelanggan").performClick()
        aturan.waitForIdle()
        aturan.onNodeWithText("Serahkan pesanan no. ambil 7?").assertIsDisplayed()
        aturan.onNodeWithText("Serahkan").performClick()
        aturan.waitForIdle()
        assertTrue("Serah terima tercatat" in pesan)
        assertEquals(0, aturan.onAllNodesWithText("Serahkan ke pelanggan").fetchSemanticsNodes().size)
    }

    @Test
    fun `tampilan gelap`() {
        pasang(gelap = true)
        aturan.onNodeWithText("Antrean kasir").assertIsDisplayed()
        simpan("antrean-gelap")
    }
}
