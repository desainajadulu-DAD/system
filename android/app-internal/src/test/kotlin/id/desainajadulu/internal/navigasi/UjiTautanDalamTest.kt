package id.desainajadulu.internal.navigasi

import androidx.compose.ui.test.assertIsDisplayed
import androidx.compose.ui.test.junit4.v2.createEmptyComposeRule
import androidx.compose.ui.test.onNodeWithText
import androidx.test.core.app.ActivityScenario
import androidx.test.core.app.ApplicationProvider
import androidx.test.espresso.Espresso
import id.desainajadulu.internal.AktivitasUtama
import org.junit.Assert.assertEquals
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner

/** Uji 3.3: dibuka dari notifikasi, tombol kembali masuk ke layar induk, aplikasi tidak tertutup. */
@RunWith(RobolectricTestRunner::class)
class UjiTautanDalamTest {
    @get:Rule
    val aturan = createEmptyComposeRule()

    @Test
    fun `dibuka dari notifikasi - kembali ke daftar pesanan lalu Beranda`() {
        val intent = AktivitasUtama.intentDetailPesanan(ApplicationProvider.getApplicationContext(), "CONTOH-005")
        ActivityScenario.launch<AktivitasUtama>(intent).use { skenario ->
            aturan.onNodeWithText("Pesanan CONTOH-005").assertIsDisplayed()

            Espresso.pressBack()
            aturan.onNodeWithText("CONTOH-001").assertIsDisplayed()

            Espresso.pressBack()
            aturan.onNodeWithText("Selamat datang di DAD Tim").assertIsDisplayed()
            skenario.onActivity { assertEquals(false, it.isFinishing) }
        }
    }

    @Test
    fun `tautan pesanan memakai skema dad dan nomor yang aman untuk URL`() {
        assertEquals("dad://tim/pesanan/CONTOH-005", TautanDalam.detailPesanan("CONTOH-005").toString())
        assertEquals("dad://tim/pesanan/A%2FB", TautanDalam.detailPesanan("A/B").toString())
    }
}
