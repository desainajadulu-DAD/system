package id.desainajadulu.fitur.kasir.layar

import android.graphics.Bitmap
import androidx.compose.ui.graphics.asAndroidBitmap
import androidx.compose.ui.test.assertIsDisplayed
import androidx.compose.ui.test.assertIsEnabled
import androidx.compose.ui.test.assertIsNotEnabled
import androidx.compose.ui.test.captureToImage
import androidx.compose.ui.test.hasSetTextAction
import androidx.compose.ui.test.junit4.v2.createComposeRule
import androidx.compose.ui.test.onNodeWithContentDescription
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.onRoot
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.performScrollTo
import androidx.compose.ui.test.performTextInput
import id.desainajadulu.core.data.kasir.FakePelunasanKasirRepository
import id.desainajadulu.core.desain.TemaDad
import java.io.File
import org.junit.Assert.assertEquals
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode

private const val KUALITAS_PNG_PELUNASAN = 100
private const val JEDA_CARI_UJI_MS = 1_000L

/**
 * Uji layar pelunasan kasir (TASK-118) dengan data contoh kontrak, dan tangkapan layar untuk tinjauan Owner di
 * `fitur/kasir/build/tangkapan-layar/`.
 */
@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(qualifiers = "w411dp-h891dp")
class TampilanPelunasanTest {
    @get:Rule
    val aturan = createComposeRule()

    private val pesan = mutableListOf<String>()
    private var kembali = 0

    private fun pasang(
        sesiId: String? = "ksr-contoh-0001",
        gelap: Boolean = false,
        repositori: FakePelunasanKasirRepository = FakePelunasanKasirRepository()
    ) {
        val model = PelunasanViewModel(repositori, sesiId)
        aturan.setContent {
            TemaDad(gelap = gelap) {
                LayarPelunasanKasir(
                    sesiId = sesiId,
                    onPesan = { pesan += it },
                    onKembali = { kembali++ },
                    model = model
                )
            }
        }
        aturan.waitForIdle()
    }

    private fun simpan(nama: String) {
        val folder = File("build/tangkapan-layar").apply { mkdirs() }
        val gambar = aturan.onRoot().captureToImage().asAndroidBitmap()
        File(folder, "$nama.png").outputStream().use {
            gambar.compress(Bitmap.CompressFormat.PNG, KUALITAS_PNG_PELUNASAN, it)
        }
    }

    /** Mengetik kata cari lalu memajukan jam melewati jeda cari otomatis. */
    private fun ketikCari(kata: String) {
        aturan.onNode(hasSetTextAction()).performTextInput(kata)
        aturan.mainClock.advanceTimeBy(JEDA_CARI_UJI_MS)
        aturan.waitForIdle()
    }

    private fun bukaTagihan() {
        ketikCari("PSN")
        aturan.onNodeWithText("PSN-2026-0042").performClick()
        aturan.waitForIdle()
    }

    @Test
    fun `awal layar mengajak mencari lalu menampilkan hasil`() {
        pasang()
        aturan.onNodeWithText("Pelunasan pesanan").assertIsDisplayed()
        aturan.onNodeWithText("Data contoh · belum tersambung ke server").assertIsDisplayed()
        aturan.onNodeWithText("Cari pesanan yang akan dilunasi").assertIsDisplayed()
        simpan("pelunasan-awal-terang")
        ketikCari("PSN")
        aturan.onNodeWithText("PSN-2026-0038").assertIsDisplayed()
        aturan.onNodeWithText("Sisa Rp 1.500.000").assertIsDisplayed()
        simpan("pelunasan-hasil-cari-terang")
    }

    @Test
    fun `tagihan tunai menahan tombol sampai uang diterima diisi lalu mencatat pembayaran`() {
        pasang()
        bukaTagihan()
        aturan.onNodeWithText("INV-2026-0011").assertIsDisplayed()
        aturan.onNodeWithText("Terima Rp 1.500.000").assertIsNotEnabled()
        simpan("pelunasan-tagihan-terang")
        aturan.onNodeWithText("Uang pas").performScrollTo().performClick()
        aturan.waitForIdle()
        aturan.onNodeWithText("Serah terima terkunci sampai tagihan lunas. Sisa Rp 1.500.000.").performScrollTo()
            .assertIsDisplayed()
        aturan.onNodeWithText("Terima Rp 1.500.000").assertIsEnabled().performClick()
        aturan.waitForIdle()
        aturan.onNodeWithText("Uang tunai masuk laci sesi kasir ini dan diverifikasi saat tutup kasir.")
            .assertIsDisplayed()
        aturan.onNodeWithText("Siap diserahkan").assertIsDisplayed()
        simpan("pelunasan-tercatat-terang")
        aturan.onNodeWithText("Selesai").performClick()
        aturan.waitForIdle()
        aturan.onNodeWithText("PSN-2026-0042").assertIsDisplayed()
    }

    @Test
    fun `QRIS menunggu verifikasi mutasi dan tampilan gelap`() {
        pasang(gelap = true)
        bukaTagihan()
        aturan.onNodeWithText("QRIS").performClick()
        aturan.waitForIdle()
        aturan.onNodeWithText(
            "QRIS dan transfer dicatat menunggu verifikasi mutasi rekening. Serah terima menunggu dana terverifikasi."
        ).performScrollTo().assertIsDisplayed()
        aturan.onNodeWithText("Terima Rp 1.500.000").assertIsEnabled()
        simpan("pelunasan-qris-gelap")
    }

    @Test
    fun `kasir belum dibuka hanya bisa melihat tagihan`() {
        pasang(sesiId = null)
        bukaTagihan()
        aturan.onNodeWithText("Uang pas").performScrollTo().performClick()
        aturan.waitForIdle()
        aturan.onNodeWithText("Terima Rp 1.500.000").assertIsNotEnabled()
        aturan.onNodeWithText("Buka kasir dulu. Pembayaran masuk ke sesi kasir Anda.").assertIsDisplayed()
    }

    @Test
    fun `tagihan lunas menampilkan alasan tanpa isian bayar`() {
        pasang(repositori = FakePelunasanKasirRepository(skenario = mapOf("tagihanPelunasanKasir" to "lunas")))
        bukaTagihan()
        aturan.onNodeWithText("Tagihan pesanan ini sudah lunas.").assertIsDisplayed()
        aturan.onNodeWithText("Nominal dibayar").assertDoesNotExist()
        simpan("pelunasan-lunas-terang")
    }

    @Test
    fun `kembali dengan isian bertanya dulu lalu kembali ke hasil cari dan keluar`() {
        pasang()
        bukaTagihan()
        aturan.onNodeWithText("Uang pas").performScrollTo().performClick()
        aturan.waitForIdle()
        aturan.onNodeWithContentDescription("Kembali").performClick()
        aturan.onNodeWithText("Buang perubahan?").assertIsDisplayed()
        aturan.onNodeWithText("Batal").performClick()
        aturan.waitForIdle()
        aturan.onNodeWithText("INV-2026-0011").assertIsDisplayed()
        aturan.onNodeWithContentDescription("Kembali").performClick()
        aturan.onNodeWithText("Buang").performClick()
        aturan.waitForIdle()
        aturan.onNodeWithText("PSN-2026-0038").assertIsDisplayed()
        assertEquals(0, kembali)
        aturan.onNodeWithContentDescription("Kembali").performClick()
        assertEquals(1, kembali)
    }
}
