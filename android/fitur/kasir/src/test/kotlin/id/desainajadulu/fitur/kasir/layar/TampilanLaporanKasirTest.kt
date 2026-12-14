package id.desainajadulu.fitur.kasir.layar

import android.graphics.Bitmap
import androidx.compose.ui.graphics.asAndroidBitmap
import androidx.compose.ui.test.assertIsDisplayed
import androidx.compose.ui.test.assertIsNotEnabled
import androidx.compose.ui.test.captureToImage
import androidx.compose.ui.test.hasText
import androidx.compose.ui.test.junit4.v2.createComposeRule
import androidx.compose.ui.test.onAllNodesWithText
import androidx.compose.ui.test.onNodeWithContentDescription
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.onRoot
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.performScrollToNode
import id.desainajadulu.core.data.kasir.FakeLaporanKasirRepository
import id.desainajadulu.core.desain.TemaDad
import java.io.File
import java.time.LocalDate
import org.junit.Assert.assertEquals
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode

private const val KUALITAS_PNG_LAPORAN = 100

/**
 * Uji layar laporan harian kasir (TASK-119) dengan data contoh kontrak, dan tangkapan layar untuk tinjauan Owner di
 * `fitur/kasir/build/tangkapan-layar/`.
 */
@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(qualifiers = "w411dp-h891dp")
class TampilanLaporanKasirTest {
    @get:Rule
    val aturan = createComposeRule()

    private var kembali = 0

    private fun pasang(gelap: Boolean = false, skenario: String? = null) {
        val model =
            LaporanKasirViewModel(FakeLaporanKasirRepository(skenario = skenario)) { LocalDate.parse("2026-12-11") }
        aturan.setContent {
            TemaDad(gelap = gelap) {
                LayarLaporanKasir(onPesan = {}, onKembali = { kembali++ }, model = model)
            }
        }
        aturan.waitForIdle()
    }

    private fun simpan(nama: String) {
        val folder = File("build/tangkapan-layar").apply { mkdirs() }
        val gambar = aturan.onRoot().captureToImage().asAndroidBitmap()
        File(folder, "$nama.png").outputStream().use {
            gambar.compress(Bitmap.CompressFormat.PNG, KUALITAS_PNG_LAPORAN, it)
        }
    }

    @Test
    fun `ringkasan, sesi, dan selisih tampil dari data contoh`() {
        pasang()
        aturan.onNodeWithText("Laporan harian kasir").assertIsDisplayed()
        aturan.onNodeWithText("Data contoh, bukan penjualan sungguhan").assertIsDisplayed()
        aturan.onNodeWithText("Sesi yang dibuka 10 Desember 2026 (WIB)").assertIsDisplayed()
        aturan.onNodeWithText("Rp 246.000").assertIsDisplayed()
        // Selisih tampil di ringkasan hari dan di kartu sesi yang ditutup.
        aturan.onAllNodesWithText("-Rp 2.000")[0].assertIsDisplayed()
        simpan("laporan-kasir-terang")
        aturan.onNodeWithTag(TAG_DAFTAR_LAPORAN).performScrollToNode(hasText("Produk terlaris"))
        aturan.onNodeWithText("Terverifikasi oleh Dewi").assertIsDisplayed()
        simpan("laporan-kasir-sesi")
        aturan.onNodeWithTag(TAG_DAFTAR_LAPORAN).performScrollToNode(hasText("Barang ditahan", substring = true))
        simpan("laporan-kasir-bawah")
    }

    @Test
    fun `hari berikutnya kosong, tombol maju mati di hari ini, dan kembali bekerja`() {
        pasang()
        aturan.onNodeWithContentDescription("Hari berikutnya").performClick()
        aturan.waitForIdle()
        aturan.onNodeWithText("Tidak ada sesi kasir").assertIsDisplayed()
        aturan.onNodeWithContentDescription("Hari berikutnya").assertIsNotEnabled()
        aturan.onNodeWithContentDescription("Kembali").performClick()
        assertEquals(1, kembali)
    }

    @Test
    fun `akses ditolak menampilkan pesan server`() {
        pasang(skenario = "akses-ditolak")
        aturan.onNodeWithText("Laporan harian kasir hanya untuk Owner dan Manager.").assertIsDisplayed()
    }

    @Test
    fun `mode gelap`() {
        pasang(gelap = true)
        aturan.onNodeWithText("Rp 246.000").assertIsDisplayed()
        simpan("laporan-kasir-gelap")
    }
}
