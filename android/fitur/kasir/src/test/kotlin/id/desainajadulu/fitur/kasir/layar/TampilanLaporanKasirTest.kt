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

    private fun pasang(gelap: Boolean = false, hariIni: String = "2026-12-14") {
        val model = LaporanKasirViewModel(FakeLaporanKasirRepository()) { LocalDate.parse(hariIni) }
        aturan.setContent {
            TemaDad(gelap = gelap) {
                LayarLaporanKasir(onKembali = { kembali++ }, model = model)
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
    fun `ringkasan, sesi, produk terlaris, dan non-tunai menunggu tampil dengan label data contoh`() {
        pasang()
        aturan.onNodeWithText("Laporan harian kasir").assertIsDisplayed()
        aturan.onNodeWithText("Kamis, 10 Desember 2026 (WIB)").assertIsDisplayed()
        aturan.onNodeWithText("Rp 396.000").assertIsDisplayed()
        aturan.onAllNodesWithText("Kurang Rp 1.000")[0].assertIsDisplayed()
        simpan("laporan-kasir-terang")
        val daftar = aturan.onNodeWithTag(TAG_DAFTAR_LAPORAN_KASIR)
        daftar.performScrollToNode(hasText("KSR-CONTOH-20261210-02"))
        aturan.onNodeWithText("Terverifikasi oleh Ananda").assertIsDisplayed()
        daftar.performScrollToNode(hasText("PSN-2026-00016"))
        aturan.onNodeWithText("Non-tunai belum terverifikasi").assertIsDisplayed()
    }

    @Test
    fun `hari sebelumnya kosong, hari berikutnya mati pada hari ini, tombol kembali bekerja`() {
        pasang(hariIni = FakeLaporanKasirRepository.TANGGAL_CONTOH)
        aturan.onNodeWithText("Berikutnya ›").assertIsNotEnabled()
        aturan.onNodeWithText("‹ Sebelumnya").performClick()
        aturan.waitForIdle()
        aturan.onNodeWithText("Tidak ada sesi kasir pada tanggal ini").assertIsDisplayed()
        aturan.onNodeWithText("0 transaksi dari 0 sesi").assertIsDisplayed()
        aturan.onNodeWithContentDescription("Kembali").performClick()
        assertEquals(1, kembali)
    }

    @Test
    fun `tema gelap`() {
        pasang(gelap = true)
        aturan.onNodeWithText("Rp 396.000").assertIsDisplayed()
        simpan("laporan-kasir-gelap")
    }
}
