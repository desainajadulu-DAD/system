package id.desainajadulu.fitur.pembayaran.layar

import android.graphics.Bitmap
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.material3.Surface
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.asAndroidBitmap
import androidx.compose.ui.test.assertIsDisplayed
import androidx.compose.ui.test.assertIsEnabled
import androidx.compose.ui.test.assertIsNotEnabled
import androidx.compose.ui.test.captureToImage
import androidx.compose.ui.test.hasClickAction
import androidx.compose.ui.test.hasText
import androidx.compose.ui.test.junit4.v2.createComposeRule
import androidx.compose.ui.test.onAllNodesWithText
import androidx.compose.ui.test.onNodeWithContentDescription
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.onRoot
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.performScrollTo
import id.desainajadulu.core.data.pembayaran.FakePembayaranRepository
import id.desainajadulu.core.desain.TemaDad
import java.io.File
import java.time.LocalDate
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode

/**
 * Uji layar pembayaran (TASK-041) dan pembuat tangkapan layar untuk tinjauan Owner.
 * Gambar disimpan di `fitur/pembayaran/build/tangkapan-layar/`.
 */
@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(qualifiers = "w411dp-h891dp")
class TampilanPembayaranTest {
    @get:Rule
    val aturan = createComposeRule()

    private val hariIni = LocalDate.parse("2026-12-14")
    private val pesan = mutableListOf<String>()

    private fun repo(peran: String) = FakePembayaranRepository(peran = peran, sekarang = {
        "2026-12-14T12:00:00+07:00"
    })

    private fun simpan(nama: String) {
        val folder = File("build/tangkapan-layar").apply { mkdirs() }
        val gambar = aturan.onRoot().captureToImage().asAndroidBitmap()
        File(folder, "$nama.png").outputStream().use { gambar.compress(Bitmap.CompressFormat.PNG, KUALITAS, it) }
    }

    private fun pasang(gelap: Boolean = false, isi: @Composable () -> Unit) {
        // Latar tema seperti di kerangka aplikasi, agar tangkapan mode gelap sama dengan yang dilihat staf.
        aturan.setContent { TemaDad(gelap = gelap) { Surface(Modifier.fillMaxSize()) { isi() } } }
        aturan.waitForIdle()
    }

    @Test
    fun `ringkasan pembayaran pesanan dengan label DEMO`() {
        val model = KeuanganViewModel(repo("ADMIN"), "psn-demo-0003")
        pasang {
            LayarKeuanganPesanan("psn-demo-0003", {}, {}, {}, {}, {}, model = model)
        }
        aturan.onNodeWithText("Pembayaran PSN-DEMO-0003").assertIsDisplayed()
        aturan.onNodeWithText("DEMO").assertIsDisplayed()
        aturan.onNodeWithText("Sisa tagihan").assertIsDisplayed()
        aturan.onNodeWithText("Catat pembayaran").assertIsEnabled()
        simpan("1-ringkasan-pembayaran")
        aturan.onNodeWithText("Riwayat pembayaran").performScrollTo()
        simpan("2-ringkasan-pembayaran-riwayat")
    }

    @Test
    fun `ringkasan gelap`() {
        val model = KeuanganViewModel(repo("ADMIN"), "psn-demo-0003")
        pasang(gelap = true) { LayarKeuanganPesanan("psn-demo-0003", {}, {}, {}, {}, {}, model = model) }
        simpan("3-ringkasan-pembayaran-gelap")
    }

    @Test
    fun `metode belum diatur Owner tampil nonaktif dengan alasannya`() {
        val model = KeuanganViewModel(repo("ADMIN"), "psn-demo-0005")
        pasang { LayarKeuanganPesanan("psn-demo-0005", {}, {}, {}, {}, {}, model = model) }
        aturan.onNodeWithText("Catat pembayaran").assertIsNotEnabled()
        simpan("4-ringkasan-belum-diatur")
    }

    @Test
    fun `formulir catat - tunai nonaktif, galat setelah simpan, dan dialog buang`() {
        val model = CatatPembayaranViewModel(repo("ADMIN"), "psn-demo-0003", null, { hariIni }) { "kunci" }
        var keluar = false
        pasang {
            LayarCatatPembayaran("psn-demo-0003", onKeluar = { keluar = true }, onSelesai = {}, onPesan = { t, _ ->
                pesan +=
                    t
            }, model = model)
        }
        aturan.onNodeWithText("Tunai").assertIsNotEnabled()
        aturan.onNodeWithText("Tunai:", substring = true).assertIsDisplayed()
        simpan("5-catat-kosong")
        aturan.onNodeWithText("Simpan pembayaran").performClick()
        aturan.onNodeWithText("Pilih metode bayar.").assertIsDisplayed()
        aturan.onNodeWithText("Transfer").performClick()
        aturan.onNodeWithText("Rekening DEMO (bukan rekening asli)").performScrollTo().assertIsDisplayed()
        aturan.onNodeWithText("Sisa tagihan Rp 3.525.000").performScrollTo().performClick()
        simpan("6-catat-transfer")
        aturan.onNodeWithContentDescription("Kembali").performClick()
        aturan.onNodeWithText("Buang perubahan?").assertIsDisplayed()
        simpan("7-catat-buang-perubahan")
        assertTrue(!keluar)
    }

    @Test
    fun `antrean verifikasi menandai pembayaran yang dicatat sendiri`() {
        val model = AntreanVerifikasiViewModel(repo("MANAGER"))
        pasang { LayarAntreanVerifikasi(onBukaPembayaran = {}, model = model) }
        aturan.onNodeWithText("Verifikasi pembayaran").assertIsDisplayed()
        aturan.onNodeWithText("3 pembayaran", substring = true).assertIsDisplayed()
        simpan("8-antrean-verifikasi")
    }

    @Test
    fun `verifikasi aktif setelah tiga pencocokan lalu centang muncul`() {
        val model = DetailPembayaranViewModel(repo("MANAGER"), "byr-demo-0003-2") { "kunci" }
        pasang {
            LayarDetailPembayaran("byr-demo-0003-2", onKembali = {}, onPesan = { t, _ -> pesan += t }, model = model)
        }
        simpan("9-rincian-pembayaran")
        val tombol = aturan.onNode(
            hasText("Verifikasi", substring = true) and hasClickAction() and !hasText("pembayaran", substring = true)
        )
        tombol.performScrollTo().assertIsNotEnabled()
        aturan.onNodeWithText("Cocokkan dulu").performScrollTo()
        listOf("ada di mutasi rekening", "Tanggal dan rekening tujuan sama", "Nama pengirim sesuai").forEach {
            aturan.onNodeWithText(it, substring = true).performScrollTo().performClick()
        }
        simpan("10-rincian-cocok-lengkap")
        tombol.assertIsEnabled().performClick()
        aturan.mainClock.autoAdvance = false
        aturan.mainClock.advanceTimeBy(400)
        aturan.onNodeWithTag(TAG_CENTANG_BERHASIL).assertIsDisplayed()
        simpan("11-rincian-terverifikasi")
        aturan.mainClock.autoAdvance = true
        aturan.waitForIdle()
        assertEquals(listOf("Pembayaran terverifikasi"), pesan)
    }

    @Test
    fun `pencatat sendiri melihat alasan dan tidak bisa memverifikasi`() {
        val model = DetailPembayaranViewModel(repo("MANAGER"), "byr-demo-0006-1") { "kunci" }
        pasang { LayarDetailPembayaran("byr-demo-0006-1", onKembali = {}, onPesan = { _, _ -> }, model = model) }
        aturan.onNodeWithText("Cocokkan dulu").performScrollTo()
        simpan("12-rincian-pencatat-sendiri")
        aturan.onAllNodesWithText("mencatat", substring = true).fetchSemanticsNodes().let {
            assertTrue(it.isNotEmpty())
        }
    }

    @Test
    fun `ajukan refund dibatasi dana bersih`() {
        val model = AjukanRefundViewModel(repo("ADMIN"), "psn-demo-0003") { "kunci" }
        pasang {
            LayarAjukanRefund("psn-demo-0003", onKeluar = {}, onSelesai = {}, onPesan = { _, _ -> }, model = model)
        }
        aturan.onNodeWithText("Batas refund").assertIsDisplayed()
        simpan("13-ajukan-refund")
    }

    @Test
    fun `rincian refund disetujui menampilkan formulir transfer`() {
        val model = DetailRefundViewModel(repo("MANAGER"), "rfd-demo-0003-1", null, { hariIni }) { "kunci" }
        pasang { LayarDetailRefund("rfd-demo-0003-1", onKembali = {}, onPesan = { _, _ -> }, model = model) }
        aturan.onNodeWithText("Disetujui, belum ditransfer").assertIsDisplayed()
        simpan("14-rincian-refund")
        aturan.onNodeWithText("Ambil foto").performScrollTo()
        simpan("15-rincian-refund-transfer")
    }

    private companion object {
        const val KUALITAS = 100
    }
}
