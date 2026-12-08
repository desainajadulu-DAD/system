package id.desainajadulu.internal

import androidx.activity.ComponentActivity
import androidx.compose.ui.test.assertIsDisplayed
import androidx.compose.ui.test.junit4.v2.createAndroidComposeRule
import androidx.compose.ui.test.onNodeWithText
import java.time.Instant
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner

@RunWith(RobolectricTestRunner::class)
class NavigasiAplikasiTest {
    @get:Rule
    val aturanCompose = createAndroidComposeRule<ComponentActivity>()

    @Test
    fun `tanggal sambutan memakai format Indonesia dalam WIB`() {
        // 17.30 UTC tanggal 7 = 00.30 WIB tanggal 8.
        aturanCompose.setContent { NavigasiAplikasi(sekarang = Instant.parse("2026-12-07T17:30:00Z")) }
        aturanCompose.onNodeWithText("Hari ini 8 Desember 2026").assertIsDisplayed()
    }
}
