package id.desainajadulu.internal.navigasi

import androidx.compose.ui.test.assertIsDisplayed
import androidx.compose.ui.test.hasScrollToKeyAction
import androidx.compose.ui.test.junit4.AndroidComposeTestRule
import androidx.compose.ui.test.junit4.v2.createAndroidComposeRule
import androidx.compose.ui.test.onNodeWithContentDescription
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.performScrollTo
import androidx.compose.ui.test.performScrollToKey
import androidx.test.espresso.Espresso
import androidx.test.ext.junit.rules.ActivityScenarioRule
import id.desainajadulu.internal.AktivitasUtama
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner

/**
 * Uji tombol kembali layar pembayaran (TASK-041; `docs/desain/komponen-dan-navigasi.md` bagian 3.3).
 * Pengguna uji adalah Owner, yang boleh melihat, mencatat, dan memverifikasi pembayaran.
 */
@RunWith(RobolectricTestRunner::class)
class UjiNavigasiPembayaranTest {
    @get:Rule
    val aturan = createAndroidComposeRule<AktivitasUtama>()

    @Test
    fun `detail pesanan - kelola pembayaran - rincian - kembali dua kali ke detail pesanan`() {
        aturan.bukaKeuangan("PSN-DEMO-0003")
        aturan.onNodeWithText("Termin · QRIS").performScrollTo().performClick()
        aturan.onNodeWithText("Rincian pembayaran").assertIsDisplayed()

        aturan.tekanKembali()
        aturan.onNodeWithText("Pembayaran PSN-DEMO-0003").assertIsDisplayed()
        aturan.tekanKembali()
        aturan.onNodeWithText("Pesanan PSN-DEMO-0003").assertIsDisplayed()
    }

    @Test
    fun `catat pembayaran kosong - kembali langsung ke ringkasan tanpa dialog`() {
        aturan.bukaKeuangan("PSN-DEMO-0003")
        aturan.onNodeWithText("Catat pembayaran").performClick()
        aturan.onNodeWithText("Metode bayar").assertIsDisplayed()

        aturan.tekanKembali()
        aturan.onNodeWithText("Pembayaran PSN-DEMO-0003").assertIsDisplayed()
    }

    @Test
    fun `catat pembayaran terisi - kembali memunculkan dialog, batal tetap di formulir`() {
        aturan.bukaKeuangan("PSN-DEMO-0003")
        aturan.onNodeWithText("Catat pembayaran").performClick()
        aturan.onNodeWithText("Transfer").performClick()

        aturan.tekanKembali()
        aturan.onNodeWithText("Buang perubahan?").assertIsDisplayed()
        aturan.onNodeWithText("Batal").performClick()
        aturan.onNodeWithText("Metode bayar").assertIsDisplayed()

        aturan.onNodeWithContentDescription("Kembali").performClick()
        aturan.onNodeWithText("Buang").performClick()
        aturan.onNodeWithText("Pembayaran PSN-DEMO-0003").assertIsDisplayed()
    }

    @Test
    fun `lainnya - verifikasi pembayaran - rincian - kembali ke antrean lalu ke Lainnya`() {
        aturan.onNode(itemMenu("Lainnya")).performClick()
        aturan.onNodeWithText("Verifikasi pembayaran").performScrollTo().performClick()
        // Layar uji kecil: kartu kedua belum dirender sebelum digulir.
        aturan.onNode(hasScrollToKeyAction()).performScrollToKey("byr-demo-0003-2")
        aturan.onNodeWithText("PSN-DEMO-0003 · Sari Wulandari", substring = true).performClick()
        aturan.onNodeWithText("Rincian pembayaran").assertIsDisplayed()

        aturan.tekanKembali()
        aturan.onNodeWithText("3 pembayaran", substring = true).assertIsDisplayed()
        aturan.tekanKembali()
        aturan.onNodeWithText("Keuangan").assertIsDisplayed()
    }
}

private typealias AturanAktivitasBayar = AndroidComposeTestRule<ActivityScenarioRule<AktivitasUtama>, AktivitasUtama>

private fun AturanAktivitasBayar.tekanKembali() {
    waitForIdle()
    Espresso.pressBack()
    waitForIdle()
}

private fun AturanAktivitasBayar.bukaKeuangan(nomor: String) {
    onNode(itemMenu("Pesanan")).performClick()
    onNode(hasScrollToKeyAction()).performScrollToKey(nomor)
    onNodeWithText(nomor).performClick()
    onNodeWithText("Pesanan $nomor").assertIsDisplayed()
    onNodeWithText("Kelola pembayaran").performScrollTo().performClick()
    onNodeWithText("Pembayaran $nomor").assertIsDisplayed()
}
