package id.desainajadulu.core.desain.komponen

import androidx.compose.foundation.layout.Column
import androidx.compose.material3.Text
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.toPixelMap
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.test.assert
import androidx.compose.ui.test.assertHasClickAction
import androidx.compose.ui.test.assertIsDisplayed
import androidx.compose.ui.test.assertIsNotEnabled
import androidx.compose.ui.test.captureToImage
import androidx.compose.ui.test.junit4.v2.createComposeRule
import androidx.compose.ui.test.onNodeWithContentDescription
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.performTouchInput
import id.desainajadulu.core.desain.TemaDad
import id.desainajadulu.core.desain.TokenDad
import id.desainajadulu.core.desain.WarnaStatusDad
import org.junit.Assert.assertEquals
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.GraphicsMode

@RunWith(RobolectricTestRunner::class)
class KartuDanChipTest {
    @get:Rule
    val aturan = createComposeRule()

    @Test
    fun `kartu bisa ditekan dengan area sentuh 48 dp`() {
        var jumlahKlik = 0
        aturan.pasang {
            KartuDad(modifier = Modifier.testTag("kartu"), onKlik = { jumlahKlik++ }) { Text("DAD-0012") }
        }

        aturan.onNodeWithTag("kartu")
            .assert(keadaan(KeadaanKomponen.NORMAL))
            .assertHasClickAction()
            .assertAreaSentuhMinimal()
            .performClick()
        assertEquals(1, jumlahKlik)
    }

    @Test
    fun `kartu ditekan dan fokus`() {
        val pengelola =
            aturan.pasang {
                Column {
                    KartuDad(modifier = Modifier.testTag("tekan"), onKlik = {}) { Text("A") }
                    KartuDad(modifier = Modifier.testTag("fokus"), onKlik = {}) { Text("B") }
                }
            }

        aturan.onNodeWithTag("tekan").performTouchInput { down(center) }
        aturan.onNodeWithTag("tekan").assert(keadaan(KeadaanKomponen.DITEKAN))

        aturan.onNodeWithTag("fokus").fokuskanDenganKeyboard(aturan, pengelola)
        aturan.onNodeWithTag("fokus").assert(keadaan(KeadaanKomponen.FOKUS))
    }

    @Test
    fun `kartu nonaktif dan memuat`() {
        aturan.pasang {
            Column {
                KartuDad(modifier = Modifier.testTag("nonaktif"), onKlik = {}, aktif = false) { Text("A") }
                KartuDad(modifier = Modifier.testTag("memuat"), memuat = true) { Text("Isi tersembunyi") }
            }
        }

        aturan.onNodeWithTag("nonaktif").assert(keadaan(KeadaanKomponen.NONAKTIF)).assertIsNotEnabled()
        aturan.onNodeWithTag("memuat").assert(keadaan(KeadaanKomponen.MEMUAT))
        aturan.onNodeWithText("Isi tersembunyi").assertDoesNotExist()
    }

    @Test
    fun `chip status menampilkan nama status dan dibacakan sebagai status`() {
        aturan.pasang {
            Column { StatusPesanan.entries.forEach { ChipStatus(status = it) } }
        }

        aturan.onNodeWithContentDescription("Status: Produksi").assertIsDisplayed()
        aturan.onNodeWithContentDescription("Status: Menunggu DP").assertIsDisplayed()
        aturan.onNodeWithContentDescription("Status: Siap diserahkan").assertIsDisplayed()
        aturan.onNodeWithText("Menunggu persetujuan desain", useUnmergedTree = true).assertExists()
    }

    @Test
    @GraphicsMode(GraphicsMode.Mode.NATIVE)
    fun `chip status digambar dengan warna latar status pesanan di mode terang dan gelap`() {
        var gelap by mutableStateOf(false)
        aturan.setContent {
            TemaDad(gelap = gelap) {
                ChipStatus(status = StatusPesanan.PERBAIKAN, modifier = Modifier.testTag("chip"))
            }
        }

        fun warnaDiTepiKiri(): Color {
            val peta = aturan.onNodeWithTag("chip").captureToImage().toPixelMap()
            val x = with(aturan.density) { TokenDad.Jarak.j2.roundToPx() }
            return peta[x, peta.height / 2]
        }

        assertEquals(WarnaStatusDad.bermasalah.latar, warnaDiTepiKiri())
        gelap = true
        // Keputusan I3: chip memakai warna yang sama di mode gelap.
        assertEquals(WarnaStatusDad.bermasalah.latar, warnaDiTepiKiri())
    }
}
