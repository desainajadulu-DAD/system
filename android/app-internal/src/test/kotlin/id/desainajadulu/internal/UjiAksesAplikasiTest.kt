package id.desainajadulu.internal

import androidx.compose.ui.test.assertIsDisplayed
import androidx.compose.ui.test.hasContentDescription
import androidx.compose.ui.test.hasSetTextAction
import androidx.compose.ui.test.junit4.ComposeTestRule
import androidx.compose.ui.test.junit4.v2.createEmptyComposeRule
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.performScrollTo
import androidx.compose.ui.test.performTextInput
import androidx.test.core.app.ActivityScenario
import androidx.test.core.app.ApplicationProvider
import id.desainajadulu.internal.navigasi.itemMenu
import org.junit.After
import org.junit.Assert.assertNull
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner

/**
 * Uji ujung ke ujung gerbang akses di aplikasi internal (TASK-017) dengan data contoh kontrak `akses`:
 * buka kunci saat aplikasi dibuka, sesi dicabut Owner, keluar dari akun, lalu masuk lagi sebagai Admin.
 */
@RunWith(RobolectricTestRunner::class)
class UjiAksesAplikasiTest {
    @get:Rule
    val aturan = createEmptyComposeRule()

    private val aplikasi: AplikasiUjiDadTim get() = ApplicationProvider.getApplicationContext()

    private var skenario: ActivityScenario<AktivitasUtama>? = null

    private fun buka(terkunci: Boolean) {
        AplikasiUjiDadTim.kunciSaatMulai = terkunci
        skenario = ActivityScenario.launch(AktivitasUtama::class.java)
        aturan.waitForIdle()
    }

    @After
    fun tutup() {
        skenario?.close()
        AplikasiUjiDadTim.kunciSaatMulai = false
    }

    @Test
    fun `aplikasi dibuka dari keadaan mati meminta PIN sebelum Beranda tampil`() {
        buka(terkunci = true)
        aturan.onNodeWithText("Halo, Owner Contoh").assertIsDisplayed()
        aturan.onNode(itemMenu("Beranda")).assertDoesNotExist()

        aturan.ketikPin(AplikasiUjiDadTim.PIN)

        aturan.onNode(itemMenu("Beranda")).assertIsDisplayed()
    }

    @Test
    fun `sesi dicabut Owner membawa ke layar masuk dengan pesan jelas`() {
        buka(terkunci = false)
        aturan.onNode(itemMenu("Beranda")).assertIsDisplayed()

        aturan.runOnIdle {
            aplikasi.pengelolaAkses.sesiTidakBerlaku(
                "SESI_DICABUT",
                "Sesi Anda di HP ini dicabut oleh Owner. Silakan masuk lagi atau hubungi Owner."
            )
        }
        aturan.waitForIdle()

        aturan.onNodeWithText("Masuk ke DAD Tim").assertIsDisplayed()
        aturan.onNodeWithText(
            "Sesi Anda di HP ini dicabut oleh Owner. Silakan masuk lagi atau hubungi Owner."
        ).assertIsDisplayed()
        aturan.onNode(itemMenu("Beranda")).assertDoesNotExist()
        assertNull(aplikasi.penyimpanUji.isi)
    }

    @Test
    fun `keluar dari akun lalu masuk sebagai Admin mengikuti menu Admin`() {
        buka(terkunci = false)
        aturan.onNode(itemMenu("Lainnya")).performClick()
        aturan.onNodeWithText("Owner Contoh").assertIsDisplayed()
        aturan.onNodeWithText("Keluar dari akun").performScrollTo().performClick()
        aturan.onNodeWithText("Keluar").performClick()
        aturan.waitForIdle()

        aturan.onNodeWithText("Masuk ke DAD Tim").assertIsDisplayed()
        assertNull(aplikasi.penyimpanUji.isi)

        // Akun contoh Admin dari server/src/kontrak/akses/contoh/masuk-permintaan-admin.json.
        aturan.onNode(hasContentDescription("Nomor HP") and hasSetTextAction()).performTextInput("081200000003")
        aturan.onNode(hasContentDescription("Kata sandi") and hasSetTextAction()).performTextInput("contoh-sandi-admin")
        aturan.onNodeWithText("Masuk").performScrollTo().performClick()
        aturan.waitForIdle()
        aturan.onNodeWithText("Buat PIN 6 angka").assertIsDisplayed()
        aturan.ketikPin(AplikasiUjiDadTim.PIN)
        aturan.ketikPin(AplikasiUjiDadTim.PIN)

        aturan.onNode(itemMenu("Pesanan")).assertIsDisplayed()
        aturan.onNode(itemMenu("Kasir")).assertIsDisplayed()
        aturan.onNode(itemMenu("Lainnya")).performClick()
        aturan.onNodeWithText("Admin Contoh").assertIsDisplayed()
        aturan.onNodeWithText("Peran: Admin").assertIsDisplayed()
    }
}

private fun ComposeTestRule.ketikPin(pin: String) {
    pin.forEach { onNodeWithText(it.toString()).performScrollTo().performClick() }
    waitForIdle()
}
