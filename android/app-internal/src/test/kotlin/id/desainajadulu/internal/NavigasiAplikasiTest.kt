package id.desainajadulu.internal

import androidx.activity.ComponentActivity
import androidx.compose.ui.test.assertCountEquals
import androidx.compose.ui.test.assertIsDisplayed
import androidx.compose.ui.test.junit4.v2.createAndroidComposeRule
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.performClick
import id.desainajadulu.core.data.akses.Pengguna
import id.desainajadulu.internal.navigasi.itemMenu
import java.time.Instant
import org.junit.Assert.assertEquals
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner

@RunWith(RobolectricTestRunner::class)
class NavigasiAplikasiTest {
    @get:Rule
    val aturanCompose = createAndroidComposeRule<ComponentActivity>()

    private var jumlahKeluarAkun = 0

    private fun pasang(peran: String) {
        val pengguna = Pengguna(id = "contoh-pengguna", nama = "Pengguna Contoh", peran = peran)
        aturanCompose.setContent {
            NavigasiAplikasi(
                sekarang = Instant.parse("2026-12-07T17:30:00Z"),
                pengguna = pengguna,
                onKeluarAkun = { jumlahKeluarAkun++ }
            )
        }
    }

    @Test
    fun `tanggal sambutan memakai format Indonesia dalam WIB`() {
        // 17.30 UTC tanggal 7 = 00.30 WIB tanggal 8.
        pasang("OWNER")
        aturanCompose.onNodeWithText("Hari ini 8 Desember 2026").assertIsDisplayed()
    }

    @Test
    fun `menu bawah mengikuti peran dari sesi login`() {
        pasang("PRODUKSI")
        aturanCompose.onAllNodes(itemMenu("Pesanan")).assertCountEquals(0)
        aturanCompose.onAllNodes(itemMenu("Kasir")).assertCountEquals(0)
        aturanCompose.onNode(itemMenu("Produksi")).assertIsDisplayed()
        aturanCompose.onNode(itemMenu("Beranda")).assertIsDisplayed()
        aturanCompose.onNode(itemMenu("Lainnya")).assertIsDisplayed()
    }

    @Test
    fun `peran yang belum dikenal hanya mendapat Beranda dan Lainnya`() {
        pasang("PERAN_BARU")
        aturanCompose.onAllNodes(itemMenu("Pesanan")).assertCountEquals(0)
        aturanCompose.onAllNodes(itemMenu("Kasir")).assertCountEquals(0)
        aturanCompose.onAllNodes(itemMenu("Produksi")).assertCountEquals(0)
        aturanCompose.onNode(itemMenu("Beranda")).assertIsDisplayed()
        aturanCompose.onNode(itemMenu("Lainnya")).performClick()
        aturanCompose.onNodeWithText("Peran: PERAN_BARU").assertIsDisplayed()
    }

    @Test
    fun `Lainnya menampilkan akun, dan keluar dari akun harus dikonfirmasi`() {
        pasang("ADMIN")
        aturanCompose.onNode(itemMenu("Lainnya")).performClick()
        aturanCompose.onNodeWithText("Pengguna Contoh").assertIsDisplayed()
        aturanCompose.onNodeWithText("Peran: Admin").assertIsDisplayed()

        aturanCompose.onNodeWithText("Keluar dari akun").performClick()
        aturanCompose.onNodeWithText("Keluar dari akun?").assertIsDisplayed()
        aturanCompose.onNodeWithText("Batal").performClick()
        assertEquals(0, jumlahKeluarAkun)

        aturanCompose.onNodeWithText("Keluar dari akun").performClick()
        aturanCompose.onNodeWithText("Keluar").performClick()
        assertEquals(1, jumlahKeluarAkun)
    }
}
