package id.desainajadulu.internal.navigasi

import androidx.compose.ui.test.SemanticsNodeInteraction
import androidx.compose.ui.test.assertCountEquals
import androidx.compose.ui.test.assertIsDisplayed
import androidx.compose.ui.test.assertIsSelected
import androidx.compose.ui.test.hasAnyAncestor
import androidx.compose.ui.test.hasContentDescription
import androidx.compose.ui.test.hasScrollToKeyAction
import androidx.compose.ui.test.hasSetTextAction
import androidx.compose.ui.test.hasTestTag
import androidx.compose.ui.test.hasText
import androidx.compose.ui.test.junit4.AndroidComposeTestRule
import androidx.compose.ui.test.junit4.v2.createAndroidComposeRule
import androidx.compose.ui.test.onAllNodesWithText
import androidx.compose.ui.test.onNodeWithContentDescription
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.performScrollTo
import androidx.compose.ui.test.performScrollToKey
import androidx.compose.ui.test.performTextInput
import androidx.compose.ui.test.performTextReplacement
import androidx.test.espresso.Espresso
import androidx.test.ext.junit.rules.ActivityScenarioRule
import id.desainajadulu.core.desain.komponen.StatusPesanan
import id.desainajadulu.fitur.pesanan.layar.TAG_DAFTAR_PESANAN
import id.desainajadulu.internal.AktivitasUtama
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner

/**
 * Uji wajib navigasi `docs/desain/komponen-dan-navigasi.md` bagian 3.3 untuk aplikasi internal.
 * Uji notifikasi ada di [UjiTautanDalamTest]; uji web ada di tes Playwright TASK-008.
 */
@RunWith(RobolectricTestRunner::class)
class UjiNavigasiKembaliTest {
    @get:Rule
    val aturan = createAndroidComposeRule<AktivitasUtama>()

    @Test
    fun `daftar - saring - detail - kembali, saringan tetap`() {
        aturan.bukaMenu("Pesanan")
        val produksi = aturan.activity.getString(StatusPesanan.PRODUKSI.label)
        aturan.chipSaringan(produksi).performScrollTo().performClick()
        aturan.onNode(hasScrollToKeyAction()).performScrollToKey("PSN-DEMO-0001")
        aturan.onNodeWithText("PSN-DEMO-0001").performClick()
        aturan.onNodeWithText("Pesanan PSN-DEMO-0001").assertIsDisplayed()

        aturan.tekanKembali()

        aturan.chipSaringan(produksi).assertIsSelected()
        aturan.onNode(kartuPesanan("PSN-DEMO-0001")).assertIsDisplayed()
        aturan.onAllNodesWithText("PSN-DEMO-0005").assertCountEquals(0)
    }

    @Test
    fun `daftar - gulir - detail - kembali, posisi gulir tetap`() {
        aturan.bukaMenu("Pesanan")
        aturan.onNode(hasScrollToKeyAction()).performScrollToKey("PSN-DEMO-0008")
        aturan.onNodeWithText("PSN-DEMO-0008").performClick()
        aturan.onNodeWithText("Pesanan PSN-DEMO-0008").assertIsDisplayed()

        aturan.tekanKembali()

        aturan.onNodeWithText("PSN-DEMO-0008").assertIsDisplayed()
        aturan.onAllNodesWithText("PSN-DEMO-0003").assertCountEquals(0)
    }

    @Test
    fun `pencarian aktif - kembali, pencarian tertutup dan daftar semula tampil`() {
        aturan.bukaMenu("Pesanan")
        aturan.onNode(hasScrollToKeyAction()).performScrollToKey("PSN-DEMO-0008")
        aturan.onNodeWithContentDescription("Cari pesanan").performClick()
        aturan.onNode(hasSetTextAction()).performTextInput("PSN-DEMO-0001")
        aturan.onNode(kartuPesanan("PSN-DEMO-0001")).assertIsDisplayed()
        aturan.onAllNodesWithText("PSN-DEMO-0008").assertCountEquals(0)

        aturan.tekanKembali()

        aturan.onAllNodes(hasSetTextAction()).assertCountEquals(0)
        aturan.onNodeWithText("PSN-DEMO-0008").assertIsDisplayed()
        aturan.onAllNodesWithText("PSN-DEMO-0001").assertCountEquals(0)
    }

    @Test
    fun `ketuk ganda panah kembali selama transisi hanya menutup satu layar`() {
        aturan.bukaDetail("PSN-DEMO-0001")
        aturan.mainClock.autoAdvance = false
        aturan.onNodeWithContentDescription("Kembali").performClick()
        aturan.mainClock.advanceTimeBy(JEDA_KETUK_GANDA_MS)
        aturan.onNodeWithContentDescription("Kembali").performClick()
        aturan.mainClock.autoAdvance = true

        aturan.onNodeWithText("PSN-DEMO-0001").assertIsDisplayed()
        aturan.onAllNodesWithText("Selamat datang di DAD Tim").assertCountEquals(0)
    }

    @Test
    fun `menekan menu aktif saat formulir belum disimpan memunculkan dialog buang perubahan`() {
        aturan.bukaFormulirCatatan("PSN-DEMO-0001")
        aturan.onNode(hasSetTextAction()).performTextInput("Kirim sore")

        aturan.bukaMenu("Pesanan")

        aturan.onNodeWithText("Buang perubahan?").assertIsDisplayed()
        aturan.onNodeWithText("Batal").performClick()
        aturan.onNodeWithText("Kirim sore").assertIsDisplayed()
    }

    @Test
    fun `bottom sheet terbuka - kembali, hanya bottom sheet yang tertutup`() {
        aturan.bukaDetail("PSN-DEMO-0001")
        aturan.onNodeWithText("Aksi pesanan").performClick()
        aturan.onNodeWithText("Ubah catatan").assertIsDisplayed()

        aturan.tekanKembali()

        aturan.onAllNodesWithText("Ubah catatan").assertCountEquals(0)
        aturan.onNodeWithText("Pesanan PSN-DEMO-0001").assertIsDisplayed()
    }

    @Test
    fun `formulir terisi sebagian - kembali, dialog buang perubahan muncul`() {
        aturan.bukaFormulirCatatan("PSN-DEMO-0001")
        aturan.onNode(hasSetTextAction()).performTextInput("Kirim sore")

        aturan.tekanKembali()

        aturan.onNodeWithText("Buang perubahan?").assertIsDisplayed()
        aturan.onNodeWithText("Simpan draf").assertIsDisplayed()
        aturan.onNodeWithText("Buang").assertIsDisplayed()
        aturan.onNodeWithText("Batal").performClick()
        aturan.onAllNodesWithText("Buang perubahan?").assertCountEquals(0)
        aturan.onNodeWithText("Kirim sore").assertIsDisplayed()
    }

    @Test
    fun `simpan draf dari dialog kembali ke detail dengan draf dan snackbar`() {
        aturan.bukaFormulirCatatan("PSN-DEMO-0001")
        aturan.onNode(hasSetTextAction()).performTextInput("Kirim sore")
        aturan.onNodeWithContentDescription("Kembali").performClick()
        aturan.onNodeWithText("Simpan draf").performClick()

        aturan.onNodeWithText("Pesanan PSN-DEMO-0001").assertIsDisplayed()
        aturan.onNodeWithText("Draf: Kirim sore").performScrollTo().assertIsDisplayed()
        aturan.onNodeWithText("Draf catatan disimpan").assertIsDisplayed()
    }

    @Test
    fun `simpan formulir kembali ke pembuka dengan data baru dan snackbar`() {
        aturan.bukaFormulirCatatan("PSN-DEMO-0001")
        aturan.onNode(hasSetTextAction()).performTextInput("Kirim sore")
        aturan.onNodeWithText("Simpan").performClick()

        aturan.onNodeWithText("Kirim sore").performScrollTo().assertIsDisplayed()
        aturan.onNodeWithText("Catatan disimpan").assertIsDisplayed()
        aturan.onAllNodesWithText("Draf: Kirim sore").assertCountEquals(0)
    }

    @Test
    fun `formulir tanpa perubahan - kembali langsung tanpa dialog`() {
        aturan.bukaFormulirCatatan("PSN-DEMO-0001")

        aturan.tekanKembali()

        aturan.onAllNodesWithText("Buang perubahan?").assertCountEquals(0)
        aturan.onNodeWithText("Pesanan PSN-DEMO-0001").assertIsDisplayed()
    }

    @Test
    fun `pindah ke menu bawah lain lalu kembali, layar terakhir di menu awal masih sama`() {
        aturan.bukaDetail("PSN-DEMO-0002")
        aturan.bukaMenu("Beranda")
        aturan.onNodeWithText("Selamat datang di DAD Tim").assertIsDisplayed()

        aturan.bukaMenu("Pesanan")

        aturan.onNodeWithText("Pesanan PSN-DEMO-0002").assertIsDisplayed()
    }

    @Test
    fun `menekan menu yang sedang aktif kembali ke layar awal menu itu`() {
        aturan.bukaDetail("PSN-DEMO-0002")

        aturan.bukaMenu("Pesanan")

        aturan.onNodeWithText("Pesanan PSN-DEMO-0002").assertDoesNotExist()
        aturan.onNodeWithText("PSN-DEMO-0002").assertIsDisplayed()
    }

    @Test
    fun `di layar awal menu selain Beranda - kembali ke Beranda`() {
        aturan.bukaMenu("Kasir")

        aturan.tekanKembali()

        aturan.onNodeWithText("Selamat datang di DAD Tim").assertIsDisplayed()
        assertFalse(aturan.activity.isFinishing)
    }

    @Test
    fun `di Beranda - tekan sekali menampilkan pesan, tekan lagi keluar`() {
        aturan.tekanKembali()
        aturan.onNodeWithText("Tekan sekali lagi untuk keluar").assertIsDisplayed()
        assertFalse(aturan.activity.isFinishing)

        Espresso.pressBackUnconditionally()

        assertTrue(aturan.activity.isFinishing)
    }

    @Test
    fun `di Beranda - tekan kedua setelah jeda habis tidak langsung keluar`() {
        aturan.tekanKembali()
        aturan.mainClock.advanceTimeBy(3_000)

        aturan.tekanKembali()

        assertFalse(aturan.activity.isFinishing)
        aturan.onNodeWithText("Tekan sekali lagi untuk keluar").assertIsDisplayed()
    }

    @Test
    fun `putar layar - saringan, detail, isi formulir, dan perubahan belum disimpan tetap`() {
        aturan.bukaMenu("Pesanan")
        val produksi = aturan.activity.getString(StatusPesanan.PRODUKSI.label)
        aturan.chipSaringan(produksi).performScrollTo().performClick()
        aturan.onNodeWithText("PSN-DEMO-0003").performClick()
        aturan.onNodeWithText("Aksi pesanan").performClick()
        aturan.onNodeWithText("Ubah catatan").performClick()
        // PSN-DEMO-0003 sudah punya catatan; isinya diganti agar teks formulir bisa dicocokkan utuh.
        aturan.onNode(hasSetTextAction()).performTextReplacement("Kirim sore")

        aturan.activityRule.scenario.recreate()

        aturan.onNodeWithText("Kirim sore").assertIsDisplayed()
        aturan.tekanKembali()
        aturan.onNodeWithText("Buang perubahan?").assertIsDisplayed()
        aturan.onNodeWithText("Buang").performClick()
        aturan.onNodeWithText("Pesanan PSN-DEMO-0003").assertIsDisplayed()
        aturan.tekanKembali()
        aturan.chipSaringan(produksi).assertIsSelected()
    }
}

/** Jeda antar ketukan yang masih di tengah animasi transisi Navigation. */
private const val JEDA_KETUK_GANDA_MS = 100L

private typealias AturanAktivitas = AndroidComposeTestRule<ActivityScenarioRule<AktivitasUtama>, AktivitasUtama>

private fun kartuPesanan(nomor: String) = hasText(nomor) and hasAnyAncestor(hasTestTag(TAG_DAFTAR_PESANAN))

internal fun itemMenu(label: String) = hasText(label) and hasAnyAncestor(hasTestTag(TAG_MENU_BAWAH))

/**
 * Tombol kembali HP. Espresso tidak menunggu Compose, jadi transisi Navigation ditunggu selesai
 * sebelum dan sesudah tombol ditekan.
 */
private fun AturanAktivitas.tekanKembali() {
    waitForIdle()
    Espresso.pressBack()
    waitForIdle()
}

private fun AturanAktivitas.bukaMenu(label: String) {
    onNode(itemMenu(label)).performClick()
}

private fun AturanAktivitas.chipSaringan(label: String): SemanticsNodeInteraction =
    onNode(hasText(label) and hasAnyAncestor(hasContentDescription("Saringan status")))

private fun AturanAktivitas.bukaDetail(nomor: String) {
    bukaMenu("Pesanan")
    onNode(hasScrollToKeyAction()).performScrollToKey(nomor)
    onNodeWithText(nomor).performClick()
    onNodeWithText("Pesanan $nomor").assertIsDisplayed()
}

private fun AturanAktivitas.bukaFormulirCatatan(nomor: String) {
    bukaDetail(nomor)
    onNodeWithText("Aksi pesanan").performClick()
    onNodeWithText("Ubah catatan").performClick()
    onNodeWithText("Catatan pesanan").assertExists()
}
