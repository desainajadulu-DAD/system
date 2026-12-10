package id.desainajadulu.fitur.katalog.layar

import androidx.compose.ui.test.assertIsDisplayed
import androidx.compose.ui.test.hasText
import androidx.compose.ui.test.junit4.v2.createComposeRule
import androidx.compose.ui.test.onAllNodesWithText
import androidx.compose.ui.test.onNodeWithContentDescription
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.performScrollTo
import androidx.compose.ui.test.performScrollToNode
import androidx.compose.ui.test.performTextReplacement
import id.desainajadulu.core.desain.TemaDad
import org.junit.Assert.assertTrue
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner

@RunWith(RobolectricTestRunner::class)
class LayarKatalogTest {
    @get:Rule
    val aturan = createComposeRule()

    @Test
    fun `buka detail banner hitung harga dan kembali ke daftar lalu keluar`() {
        var kembaliDipanggil = false
        aturan.setContent {
            TemaDad {
                LayarKatalog(onKembali = { kembaliDipanggil = true })
            }
        }

        aturan.onAllNodesWithText("Banner & Spanduk")[1].assertIsDisplayed().performClick()
        aturan.onNodeWithTag(TAG_DETAIL_KATALOG).assertIsDisplayed()
        aturan.onNodeWithText("Hitung harga").performScrollTo().performClick()
        aturan.onNodeWithTag(TAG_HASIL_KALKULATOR).performScrollTo().assertIsDisplayed()
        aturan.onNodeWithText("Rp 75.000").performScrollTo().assertIsDisplayed()

        // Kembali dari detail ke daftar produk
        aturan.onNodeWithContentDescription("Kembali").performClick()
        aturan.onNodeWithTag(TAG_DAFTAR_KATALOG).assertIsDisplayed()

        // Kembali dari daftar produk keluar ke layar sebelumnya
        aturan.onNodeWithContentDescription("Kembali").performClick()
        assertTrue(kembaliDipanggil)
    }

    @Test
    fun `saring jalur proyek menampilkan harga lewat penawaran`() {
        aturan.setContent {
            TemaDad {
                LayarKatalog(onKembali = {})
            }
        }

        aturan.onNodeWithText("Jalur Proyek").performClick()
        aturan.onNodeWithText("Papan Nama & Neon Box").assertIsDisplayed()
        aturan.onNodeWithText("Harga lewat penawaran").assertIsDisplayed()
    }

    @Test
    fun `kaos DTF jumlah 1 pcs menampilkan pesan galat bawah MOQ`() {
        aturan.setContent {
            TemaDad {
                LayarKatalog(onKembali = {})
            }
        }

        aturan.onNodeWithTag(TAG_DAFTAR_KATALOG).performScrollToNode(hasText("Kaos Custom DTF"))
        aturan.onNodeWithText("Kaos Custom DTF").performClick()
        aturan.onNodeWithText("Jumlah (pcs)").performScrollTo().performTextReplacement("1")
        aturan.onNodeWithText("Hitung harga").performScrollTo().performClick()
        aturan.onNodeWithTag(TAG_GALAT_KALKULATOR).performScrollTo().assertIsDisplayed()
    }
}
