package id.desainajadulu.internal.navigasi

import androidx.compose.ui.test.assertIsDisplayed
import androidx.compose.ui.test.hasAnyAncestor
import androidx.compose.ui.test.hasTestTag
import androidx.compose.ui.test.hasText
import androidx.compose.ui.test.junit4.v2.createAndroidComposeRule
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.performClick
import id.desainajadulu.internal.AktivitasUtama
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config

/** Tablet memakai rel navigasi di sisi kiri, bukan menu bawah. */
@RunWith(RobolectricTestRunner::class)
@Config(qualifiers = "w840dp-h1280dp")
class TataLetakTabletTest {
    @get:Rule
    val aturan = createAndroidComposeRule<AktivitasUtama>()

    @Test
    fun `tablet menampilkan rel navigasi tanpa menu bawah`() {
        aturan.onNodeWithTag(TAG_REL_NAVIGASI).assertIsDisplayed()
        aturan.onNodeWithTag(TAG_MENU_BAWAH).assertDoesNotExist()
    }

    @Test
    fun `rel navigasi membuka menu dan menyimpan riwayatnya`() {
        aturan.onNode(hasText("Pesanan") and hasAnyAncestor(hasTestTag(TAG_REL_NAVIGASI))).performClick()
        aturan.onNodeWithText("PSN-DEMO-0001").performClick()
        aturan.onNode(hasText("Beranda") and hasAnyAncestor(hasTestTag(TAG_REL_NAVIGASI))).performClick()
        aturan.onNode(hasText("Pesanan") and hasAnyAncestor(hasTestTag(TAG_REL_NAVIGASI))).performClick()

        aturan.onNodeWithText("Pesanan PSN-DEMO-0001").assertIsDisplayed()
    }
}
