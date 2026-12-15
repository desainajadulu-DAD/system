package id.desainajadulu.internal

import androidx.activity.ComponentActivity
import androidx.compose.ui.test.assertCountEquals
import androidx.compose.ui.test.assertIsDisplayed
import androidx.compose.ui.test.getUnclippedBoundsInRoot
import androidx.compose.ui.test.hasAnyAncestor
import androidx.compose.ui.test.hasTestTag
import androidx.compose.ui.test.hasText
import androidx.compose.ui.test.junit4.v2.createAndroidComposeRule
import androidx.compose.ui.test.onNodeWithContentDescription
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

private const val WAKTU_TUNGGU_MS = 5_000L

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
        // Produksi tidak punya hak desain (DSN), jadi pintu antrean desain tidak tampil.
        aturanCompose.onAllNodes(hasText("Antrean desain")).assertCountEquals(0)
        aturanCompose.onNodeWithText("Antrean pesanan kasir").performClick()
        aturanCompose.waitForIdle()
        aturanCompose.onNodeWithText("Antrean kasir").assertIsDisplayed()
        aturanCompose.onNodeWithContentDescription("Kembali").performClick()
        aturanCompose.waitForIdle()
        aturanCompose.onNodeWithText("Antrean pesanan kasir").assertIsDisplayed()
    }

    @Test
    fun `Desainer membuka antrean desain lalu rincian tanpa data pembayaran`() {
        // TASK-055, F-051: Desainer mengelola antrean desain; tidak ada nominal atau Rp di layar desain.
        pasang("DESAINER")
        aturanCompose.onNode(itemMenu("Produksi")).performClick()
        aturanCompose.waitForIdle()
        aturanCompose.onNodeWithText("Antrean desain").performClick()
        aturanCompose.waitUntil(WAKTU_TUNGGU_MS) {
            aturanCompose.onAllNodes(hasText("[DEMO] Stiker label kemasan")).fetchSemanticsNodes().isNotEmpty()
        }
        aturanCompose.onNodeWithText("[DEMO] Stiker label kemasan").performClick()
        aturanCompose.waitUntil(WAKTU_TUNGGU_MS) {
            aturanCompose.onAllNodes(hasText("Unggah draf versi 2")).fetchSemanticsNodes().isNotEmpty()
        }
        aturanCompose.onAllNodes(hasText("Rp", substring = true)).assertCountEquals(0)
        aturanCompose.onNodeWithContentDescription("Kembali").performClick()
        aturanCompose.waitForIdle()
        aturanCompose.onNodeWithText("Hanya pekerjaan saya").assertIsDisplayed()
    }

    @Test
    fun `Kepala Produksi membuka antrean SPK lalu rincian tanpa data uang`() {
        // TASK-056, F-052: SPK proyek per tahap; tidak ada nominal atau Rp di layar SPK.
        pasang("KEPALA_PRODUKSI")
        aturanCompose.onNode(itemMenu("Produksi")).performClick()
        aturanCompose.waitForIdle()
        aturanCompose.onNodeWithText("Antrean SPK").performClick()
        aturanCompose.waitUntil(WAKTU_TUNGGU_MS) {
            aturanCompose.onAllNodes(hasText("[DEMO] Booth kopi portabel")).fetchSemanticsNodes().isNotEmpty()
        }
        aturanCompose.onNodeWithText("[DEMO] Booth kopi portabel").performClick()
        aturanCompose.waitUntil(WAKTU_TUNGGU_MS) {
            aturanCompose.onAllNodes(hasText("SPK-DEMO-0007")).fetchSemanticsNodes().isNotEmpty()
        }
        aturanCompose.onAllNodes(hasText("Rp", substring = true)).assertCountEquals(0)
        aturanCompose.onNodeWithContentDescription("Kembali").performClick()
        aturanCompose.waitForIdle()
        aturanCompose.onNodeWithText("[DEMO] Booth kopi portabel").assertIsDisplayed()
    }

    @Test
    fun `Kepala Produksi membuka QC lalu serah terima tanpa data uang`() {
        // TASK-057, F-053/F-054: QC proyek dan serah terima; status bayar tanpa nominal.
        pasang("KEPALA_PRODUKSI")
        aturanCompose.onNode(itemMenu("Produksi")).performClick()
        aturanCompose.waitForIdle()
        aturanCompose.onNodeWithText("Antrean QC").performClick()
        aturanCompose.waitUntil(WAKTU_TUNGGU_MS) {
            aturanCompose.onAllNodes(hasText("SPK-DEMO-0009")).fetchSemanticsNodes().isNotEmpty()
        }
        aturanCompose.onNodeWithText("SPK-DEMO-0009").performClick()
        aturanCompose.waitUntil(WAKTU_TUNGGU_MS) {
            aturanCompose.onAllNodes(hasText("Daftar cek QC")).fetchSemanticsNodes().isNotEmpty()
        }
        aturanCompose.onNodeWithContentDescription("Kembali").performClick()
        aturanCompose.waitForIdle()
        aturanCompose.onNodeWithContentDescription("Kembali").performClick()
        aturanCompose.waitForIdle()
        aturanCompose.onNodeWithText("Serah terima").performClick()
        aturanCompose.waitUntil(WAKTU_TUNGGU_MS) {
            aturanCompose.onAllNodes(hasText("PSN-DEMO-0007")).fetchSemanticsNodes().isNotEmpty()
        }
        aturanCompose.onNodeWithText("PSN-DEMO-0007").performClick()
        aturanCompose.waitUntil(WAKTU_TUNGGU_MS) {
            aturanCompose.onAllNodes(hasText("Buka di Google Maps")).fetchSemanticsNodes().isNotEmpty()
        }
        aturanCompose.onAllNodes(hasText("Rp", substring = true)).assertCountEquals(0)
    }

    @Test
    fun `Produksi tidak melihat pintu QC dan serah terima`() {
        pasang("PRODUKSI")
        aturanCompose.onNode(itemMenu("Produksi")).performClick()
        aturanCompose.waitForIdle()
        aturanCompose.onNodeWithText("Antrean SPK").assertIsDisplayed()
        aturanCompose.onNodeWithText("Antrean QC").assertDoesNotExist()
        aturanCompose.onNodeWithText("Serah terima").assertDoesNotExist()
    }

    @Test
    fun `Kepala Produksi juga membuka antrean kasir`() {
        // Owner menambahkan Kepala Produksi ke peran antrean (N42, 14 Desember 2026).
        pasang("KEPALA_PRODUKSI")
        aturanCompose.onNode(itemMenu("Produksi")).performClick()
        aturanCompose.waitForIdle()
        aturanCompose.onNodeWithText("Antrean pesanan kasir").performClick()
        aturanCompose.waitForIdle()
        aturanCompose.onNodeWithText("Antrean kasir").assertIsDisplayed()
    }

    @Test
    fun `Manager membuka persetujuan void dari kasir lalu kembali`() {
        // TASK-117, N21: Manager memutuskan void tanpa membuka kasir.
        pasang("MANAGER")
        aturanCompose.onNode(itemMenu("Kasir")).performClick()
        aturanCompose.waitUntil(WAKTU_TUNGGU_MS) {
            aturanCompose.onAllNodes(hasText("Persetujuan void")).fetchSemanticsNodes().isNotEmpty()
        }
        aturanCompose.onNodeWithText("Persetujuan void").performScrollTo().performClick()
        aturanCompose.waitForIdle()
        aturanCompose.onNodeWithText("PSN-2026-00011").assertIsDisplayed()
        aturanCompose.onNodeWithContentDescription("Kembali").performClick()
        aturanCompose.waitForIdle()
        aturanCompose.onNodeWithText("Persetujuan void").assertIsDisplayed()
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
