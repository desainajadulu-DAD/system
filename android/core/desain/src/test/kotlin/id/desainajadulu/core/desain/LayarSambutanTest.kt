package id.desainajadulu.core.desain

import androidx.compose.ui.test.assertIsDisplayed
import androidx.compose.ui.test.junit4.v2.createComposeRule
import androidx.compose.ui.test.onNodeWithText
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner

@RunWith(RobolectricTestRunner::class)
class LayarSambutanTest {
    @get:Rule
    val aturanCompose = createComposeRule()

    @Test
    fun `menampilkan judul keterangan dan tanggal`() {
        aturanCompose.setContent {
            TemaDad {
                LayarSambutan(
                    judul = "Selamat datang",
                    keterangan = "Keterangan aplikasi",
                    tanggal = "Hari ini 7 Desember 2026"
                )
            }
        }

        aturanCompose.onNodeWithText("Selamat datang").assertIsDisplayed()
        aturanCompose.onNodeWithText("Keterangan aplikasi").assertIsDisplayed()
        aturanCompose.onNodeWithText("Hari ini 7 Desember 2026").assertIsDisplayed()
    }
}
