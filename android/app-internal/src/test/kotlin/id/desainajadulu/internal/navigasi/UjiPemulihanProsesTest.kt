package id.desainajadulu.internal.navigasi

import android.os.Bundle
import androidx.compose.ui.test.assertIsDisplayed
import androidx.compose.ui.test.assertIsSelected
import androidx.compose.ui.test.hasAnyAncestor
import androidx.compose.ui.test.hasContentDescription
import androidx.compose.ui.test.hasScrollToKeyAction
import androidx.compose.ui.test.hasSetTextAction
import androidx.compose.ui.test.hasText
import androidx.compose.ui.test.junit4.v2.createEmptyComposeRule
import androidx.compose.ui.test.onNodeWithContentDescription
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.performScrollTo
import androidx.compose.ui.test.performScrollToKey
import androidx.compose.ui.test.performTextInput
import androidx.test.espresso.Espresso
import id.desainajadulu.core.desain.komponen.StatusPesanan
import id.desainajadulu.internal.AktivitasUtama
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.Robolectric
import org.robolectric.RobolectricTestRunner

/**
 * Uji 3.3 "aplikasi dimatikan sistem": keadaan disimpan ke Bundle, aktivitas dihancurkan, lalu aktivitas
 * baru dibuat dari Bundle itu tanpa ViewModel lama. Ini meniru proses aplikasi yang dimatikan saat di latar.
 */
@RunWith(RobolectricTestRunner::class)
class UjiPemulihanProsesTest {
    @get:Rule
    val aturan = createEmptyComposeRule()

    @Test
    fun `setelah proses dimatikan, detail, draf, dan saringan daftar tetap pulih`() {
        val lama = Robolectric.buildActivity(AktivitasUtama::class.java).setup()
        aturan.onNode(itemMenu("Pesanan")).performClick()
        val produksi = lama.get().getString(StatusPesanan.PRODUKSI.label)
        val chipProduksi = hasText(produksi) and hasAnyAncestor(hasContentDescription("Saringan status"))
        aturan.onNode(chipProduksi).performScrollTo().performClick()
        aturan.onNode(hasScrollToKeyAction()).performScrollToKey("PSN-DEMO-0001")
        aturan.onNodeWithText("PSN-DEMO-0001").performClick()
        aturan.onNodeWithText("Aksi pesanan").performClick()
        aturan.onNodeWithText("Ubah catatan").performClick()
        aturan.onNode(hasSetTextAction()).performTextInput("Kirim sore")
        aturan.onNodeWithContentDescription("Kembali").performClick()
        aturan.onNodeWithText("Simpan draf").performClick()
        aturan.onNodeWithText("Draf: Kirim sore").performScrollTo().assertIsDisplayed()

        val keadaan = Bundle()
        lama.saveInstanceState(keadaan).pause().stop().destroy()
        Robolectric.buildActivity(AktivitasUtama::class.java).setup(keadaan)

        aturan.onNodeWithText("Pesanan PSN-DEMO-0001").assertIsDisplayed()
        aturan.onNodeWithText("Draf: Kirim sore").performScrollTo().assertIsDisplayed()
        aturan.waitForIdle()
        Espresso.pressBack()
        aturan.waitForIdle()
        aturan.onNode(chipProduksi).assertIsSelected()
    }
}
