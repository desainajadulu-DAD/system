package id.desainajadulu.internal.navigasi

import androidx.compose.ui.test.SemanticsNodeInteraction
import androidx.compose.ui.test.assert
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
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.performScrollTo
import androidx.compose.ui.test.performScrollToKey
import androidx.compose.ui.test.performTextInput
import androidx.test.espresso.Espresso
import androidx.test.ext.junit.rules.ActivityScenarioRule
import id.desainajadulu.fitur.katalog.TAG_DAFTAR_PRODUK
import id.desainajadulu.internal.AktivitasUtama
import org.junit.Assert.assertFalse
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner

/**
 * Uji navigasi kembali `docs/desain/komponen-dan-navigasi.md` bagian 3.3 untuk katalog dan kalkulator harga
 * (TASK-022), dibuka dari menu Lainnya. Pengguna uji adalah Owner contoh
 * ([id.desainajadulu.internal.AplikasiUjiDadTim]).
 */
@RunWith(RobolectricTestRunner::class)
class UjiNavigasiKatalogTest {
    @get:Rule
    val aturan = createAndroidComposeRule<AktivitasUtama>()

    @Test
    fun `Lainnya - katalog - kembali ke Lainnya, bukan keluar aplikasi`() {
        aturan.bukaKatalog()
        aturan.tekanKembali()
        aturan.onNodeWithText("Keluar dari akun").assertIsDisplayed()
        assertFalse(aturan.activity.isFinishing)
    }

    @Test
    fun `daftar - saring Proyek - detail - kembali, saringan tetap`() {
        aturan.bukaKatalog()
        aturan.chipSaringan("Proyek").performClick()
        aturan.onNodeWithText("Desain 3D Interior & Eksterior").performClick()
        aturan.onNodeWithText("Estimasi pengerjaan").assertIsDisplayed()

        aturan.tekanKembali()

        aturan.chipSaringan("Proyek").assertIsSelected()
        aturan.onNodeWithText("Desain 3D Interior & Eksterior").assertIsDisplayed()
        aturan.onAllNodesWithText("Paperbag Custom").assertCountEquals(0)
    }

    @Test
    fun `bottom sheet kategori terbuka - kembali, hanya bottom sheet yang tertutup`() {
        aturan.bukaKatalog()
        aturan.chipSaringan("Kategori: Semua").performClick()
        aturan.onNodeWithText("Pilih kategori").assertIsDisplayed()

        aturan.tekanKembali()

        aturan.onAllNodesWithText("Pilih kategori").assertCountEquals(0)
        aturan.onNode(hasTestTag(TAG_DAFTAR_PRODUK)).assertIsDisplayed()
    }

    @Test
    fun `detail - kalkulator - kembali dua kali ke daftar`() {
        aturan.bukaKalkulatorKaos()

        aturan.tekanKembali()
        aturan.onNodeWithText("Minimal 12 PCS").performScrollTo().assertIsDisplayed()
        aturan.tekanKembali()
        aturan.onNode(hasTestTag(TAG_DAFTAR_PRODUK)).assertIsDisplayed()
    }

    @Test
    fun `pindah ke menu lain lalu kembali ke Lainnya, kalkulator dan isiannya masih sama`() {
        aturan.bukaKalkulatorKaos()
        aturan.isiJumlah("12")

        aturan.onNode(itemMenu("Beranda")).performClick()
        aturan.onNodeWithText("Selamat datang di DAD Tim").assertIsDisplayed()
        aturan.onNode(itemMenu("Lainnya")).performClick()

        aturan.kolomJumlah().performScrollTo().assert(hasText("12"))
    }

    @Test
    fun `putar layar - saringan dan isian kalkulator tetap`() {
        aturan.bukaKatalog()
        aturan.chipSaringan("Cetak").performClick()
        aturan.bukaProduk("prd-p04", "Kaos & Hoodie")
        aturan.onNodeWithText("Hitung harga").performScrollTo().performClick()
        aturan.isiJumlah("12")
        aturan.waitForIdle()

        aturan.activityRule.scenario.recreate()

        aturan.kolomJumlah().performScrollTo().assert(hasText("12"))
        aturan.onNodeWithText("Hitung").performScrollTo().performClick()
        aturan.onNodeWithText("Rp900.000").performScrollTo().assertIsDisplayed()
        aturan.tekanKembali()
        aturan.tekanKembali()
        aturan.chipSaringan("Cetak").assertIsSelected()
    }
}

private typealias AturanUjiKatalog = AndroidComposeTestRule<ActivityScenarioRule<AktivitasUtama>, AktivitasUtama>

/** Tombol kembali HP; transisi Navigation ditunggu selesai sebelum dan sesudahnya. */
private fun AturanUjiKatalog.tekanKembali() {
    waitForIdle()
    Espresso.pressBack()
    waitForIdle()
}

private fun AturanUjiKatalog.bukaKatalog() {
    onNode(itemMenu("Lainnya")).performClick()
    onNodeWithText("Katalog dan harga").performScrollTo().performClick()
    onNode(hasTestTag(TAG_DAFTAR_PRODUK)).assertIsDisplayed()
}

private fun AturanUjiKatalog.chipSaringan(label: String): SemanticsNodeInteraction =
    onNode(hasText(label) and hasAnyAncestor(hasContentDescription("Saringan produk")))

/** Daftar produk memakai LazyColumn; produk di bawah layar digulir dulu lewat kuncinya (id produk). */
private fun AturanUjiKatalog.bukaProduk(id: String, nama: String) {
    onNode(hasScrollToKeyAction()).performScrollToKey(id)
    onNodeWithText(nama).performClick()
}

private fun AturanUjiKatalog.bukaKalkulatorKaos() {
    bukaKatalog()
    bukaProduk("prd-p04", "Kaos & Hoodie")
    onNodeWithText("Hitung harga").performScrollTo().performClick()
    onNode(hasSetTextAction() and hasContentDescription("Jumlah (PCS)")).assertExists()
}

private fun AturanUjiKatalog.kolomJumlah(): SemanticsNodeInteraction =
    onNode(hasSetTextAction() and hasContentDescription("Jumlah (PCS)"))

private fun AturanUjiKatalog.isiJumlah(teks: String) {
    kolomJumlah().performScrollTo().performTextInput(teks)
}
