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
        val intent = AktivitasUtama.intentDetailPesanan(ApplicationProvider.getApplicationContext(), "psn-demo-0005")
        ActivityScenario.launch<AktivitasUtama>(intent).use { skenario ->
            aturan.onNodeWithText("Pesanan PSN-DEMO-0005").assertIsDisplayed()

            Espresso.pressBack()
            aturan.onNodeWithText("PSN-DEMO-0003").assertIsDisplayed()

            Espresso.pressBack()
            aturan.onNodeWithText("Selamat datang di DAD Tim").assertIsDisplayed()
            skenario.onActivity { assertEquals(false, it.isFinishing) }
        }
    }

    @Test
    fun `tautan pesanan memakai skema dad dan id yang aman untuk URL`() {
        assertEquals("dad://tim/pesanan/psn-demo-0005", TautanDalam.detailPesanan("psn-demo-0005").toString())
        assertEquals("dad://tim/pesanan/A%2FB", TautanDalam.detailPesanan("A/B").toString())
    }
}
