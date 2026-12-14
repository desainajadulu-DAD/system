package id.desainajadulu.internal

import androidx.activity.ComponentActivity
import androidx.compose.ui.test.assertCountEquals
import androidx.compose.ui.test.assertIsDisplayed
import androidx.compose.ui.test.getUnclippedBoundsInRoot
import androidx.compose.ui.test.hasAnyAncestor
import androidx.compose.ui.test.hasTestTag
import androidx.compose.ui.test.hasText
import androidx.compose.ui.test.junit4.v2.createAndroidComposeRule
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.performScrollTo
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.width
import id.desainajadulu.core.data.akses.Pengguna
import id.desainajadulu.internal.navigasi.TAG_REL_NAVIGASI
import id.desainajadulu.internal.navigasi.itemMenu
import java.time.Instant
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config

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
    fun `menu Produksi membuka antrean pesanan kasir`() {
        pasang("PRODUKSI")
        aturanCompose.onNode(itemMenu("Produksi")).performClick()
        aturanCompose.waitForIdle()
        aturanCompose.onNodeWithText("Antrean kasir").assertIsDisplayed()
    }

    @Test
    fun `Kepala Produksi belum mendapat antrean kasir`() {
        // Keputusan N42b hanya menyebut Owner, Manager, Admin, Desainer, dan Produksi.
        pasang("KEPALA_PRODUKSI")
        aturanCompose.onNode(itemMenu("Produksi")).performClick()
        aturanCompose.waitForIdle()
        aturanCompose.onNodeWithText("Antrean pesanan hanya untuk", substring = true).assertIsDisplayed()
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

        aturanCompose.onNodeWithText("Keluar dari akun").performScrollTo().performClick()
        aturanCompose.onNodeWithText("Keluar dari akun?").assertIsDisplayed()
        aturanCompose.onNodeWithText("Batal").performClick()
        assertEquals(0, jumlahKeluarAkun)

        aturanCompose.onNodeWithText("Keluar dari akun").performScrollTo().performClick()
        aturanCompose.onNodeWithText("Keluar").performClick()
        assertEquals(1, jumlahKeluarAkun)
    }

    @Test
    @Config(qualifiers = "w840dp-h1280dp")
    fun `di tablet tombol keluar dari akun tidak melebar ke seluruh layar`() {
        pasang("OWNER")
        aturanCompose.onNode(hasText("Lainnya") and hasAnyAncestor(hasTestTag(TAG_REL_NAVIGASI))).performClick()
        val lebar = aturanCompose.onNodeWithText("Keluar dari akun").getUnclippedBoundsInRoot().width
        assertTrue("Lebar tombol $lebar melebihi 480 dp", lebar <= 480.dp)
    }
}
