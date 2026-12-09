package id.desainajadulu.fitur.katalog

import androidx.compose.runtime.Composable
import androidx.compose.ui.test.assertCountEquals
import androidx.compose.ui.test.assertIsDisplayed
import androidx.compose.ui.test.assertIsEnabled
import androidx.compose.ui.test.assertIsNotEnabled
import androidx.compose.ui.test.assertIsSelected
import androidx.compose.ui.test.hasContentDescription
import androidx.compose.ui.test.hasSetTextAction
import androidx.compose.ui.test.junit4.v2.createComposeRule
import androidx.compose.ui.test.onAllNodesWithText
import androidx.compose.ui.test.onNodeWithContentDescription
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.performScrollTo
import androidx.compose.ui.test.performTextInput
import androidx.lifecycle.SavedStateHandle
import id.desainajadulu.core.data.katalog.FakeKatalogRepository
import id.desainajadulu.core.desain.TemaDad
import kotlinx.coroutines.CompletableDeferred
import org.junit.Assert.assertEquals
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config

/**
 * Uji tampilan katalog dengan data contoh kontrak: keadaan memuat, galat, kosong, saringan, detail produk
 * (MOQ, estimasi, varian, harga lewat penawaran), dan kalkulator untuk tabel contoh TASK-021.
 */
@RunWith(RobolectricTestRunner::class)
@Config(qualifiers = "w411dp-h891dp")
class TampilanKatalogTest {
    @get:Rule
    val aturan = createComposeRule()

    private fun tampilkan(isi: @Composable () -> Unit) = aturan.setContent { TemaDad { isi() } }

    private fun tampilkanDaftar(
        repositori: RepositoriKatalogUji = RepositoriKatalogUji(),
        onBuka: (String) -> Unit = {
        }
    ) = tampilkan {
        LayarDaftarProduk(
            onBukaProduk = onBuka,
            onKembali = {},
            model = DaftarProdukViewModel(repositori, SavedStateHandle())
        )
    }

    private fun tampilkanDetail(produkId: String, onHitung: (String) -> Unit = {}) = tampilkan {
        LayarDetailProduk(
            onHitung = onHitung,
            onKembali = {},
            model = DetailProdukViewModel(RepositoriKatalogUji(), produkId)
        )
    }

    private fun tampilkanKalkulator(produkId: String) = tampilkan {
        LayarKalkulator(
            onKembali = {},
            model = KalkulatorViewModel(RepositoriKatalogUji(), produkId, SavedStateHandle())
        )
    }

    private fun isi(label: String, teks: String) {
        aturan.onNode(hasSetTextAction() and hasContentDescription(label)).performScrollTo().performTextInput(teks)
    }

    @Test
    fun `daftar menampilkan kerangka memuat lalu produk`() {
        val repositori = RepositoriKatalogUji().apply { penahan = CompletableDeferred() }
        tampilkanDaftar(repositori)
        aturan.onNodeWithContentDescription("Memuat").assertIsDisplayed()

        repositori.penahan?.complete(Unit)
        aturan.onNodeWithText("Paperbag Custom").assertIsDisplayed()
        aturan.onAllNodesWithText("Harga lewat penawaran")[0].assertIsDisplayed()
    }

    @Test
    fun `galat daftar menampilkan pesan server dan tombol coba lagi`() {
        val repositori = RepositoriKatalogUji(FakeKatalogRepository(skenarioDaftar = "akses-ditolak"))
        tampilkanDaftar(repositori)
        aturan.onNodeWithText("Peran Anda tidak boleh membuka atau mengubah data ini.").assertIsDisplayed()
        aturan.onNodeWithText("Coba lagi").performClick()
        aturan.waitForIdle()
        assertEquals(2, repositori.jumlahPanggilDaftar)
    }

    @Test
    fun `katalog kosong menampilkan penjelasan, bukan layar kosong`() {
        tampilkanDaftar(RepositoriKatalogUji(daftarKosong = true))
        aturan.onNodeWithText("Belum ada produk").assertIsDisplayed()
    }

    @Test
    fun `saring jalur Proyek hanya menampilkan produk workshop`() {
        tampilkanDaftar()
        aturan.onNodeWithText("Proyek").performClick()
        aturan.onNodeWithText("Proyek").assertIsSelected()
        aturan.onNodeWithText("Desain 3D Interior & Eksterior").assertIsDisplayed()
        aturan.onAllNodesWithText("Paperbag Custom").assertCountEquals(0)
    }

    @Test
    fun `saring kategori lewat bottom sheet`() {
        tampilkanDaftar()
        aturan.onNodeWithText("Kategori: Semua").performClick()
        aturan.onNodeWithText("Media Promosi").performClick()

        aturan.onNodeWithText("Kategori: Media Promosi").assertIsDisplayed()
        aturan.onNodeWithText("Menu / Brosur / Flyer").assertIsDisplayed()
        aturan.onNodeWithText("Banner / Spanduk").assertIsDisplayed()
        aturan.onAllNodesWithText("Paperbag Custom").assertCountEquals(0)
    }

    @Test
    fun `ketuk produk membuka detail dengan id produk`() {
        var dibuka: String? = null
        tampilkanDaftar(onBuka = { dibuka = it })
        aturan.onNodeWithText("Kaos & Hoodie").performClick()
        assertEquals("prd-p04", dibuka)
    }

    @Test
    fun `detail kaos menampilkan MOQ per varian, rentang harga, dan tombol hitung aktif`() {
        var dihitung: String? = null
        tampilkanDetail("prd-p04", onHitung = { dihitung = it })
        aturan.onNodeWithText("Minimal 2 PCS").assertIsDisplayed()
        aturan.onNodeWithText("Minimal 12 PCS").performScrollTo().assertIsDisplayed()
        aturan.onNodeWithText("2–11 PCS: Rp85.000 per PCS").performScrollTo().assertIsDisplayed()
        aturan.onNodeWithText("Mulai 12 PCS: Rp75.000 per PCS").performScrollTo().assertIsDisplayed()

        aturan.onNodeWithText("Hitung harga").performScrollTo().assertIsEnabled().performClick()
        assertEquals("prd-p04", dihitung)
    }

    @Test
    fun `detail container booth menampilkan estimasi dan harga lewat penawaran`() {
        tampilkanDetail("prd-w03")
        aturan.onNodeWithText("2–3 minggu").assertIsDisplayed()
        aturan.onNodeWithText("10 ft").performScrollTo().assertIsDisplayed()
        aturan.onNodeWithText("Hitung harga").performScrollTo().assertIsNotEnabled()
        aturan.onNodeWithText("Belum ada harga resmi. Buat penawaran untuk produk ini.").performScrollTo()
            .assertIsDisplayed()
    }

    @Test
    fun `detail produk yang tidak ada menampilkan galat`() {
        tampilkanDetail("prd-tidak-ada")
        aturan.onNodeWithText("Produk tidak ditemukan.").assertIsDisplayed()
    }

    @Test
    fun `kalkulator banner 300 x 100 cm menampilkan harga server Rp75000`() {
        tampilkanKalkulator("prd-p12")
        isi("Lebar (cm)", "300")
        isi("Tinggi (cm)", "100")
        isi("Jumlah (PCS)", "1")
        aturan.onNodeWithText("Hitung").performScrollTo().performClick()

        aturan.onNodeWithText("Rp75.000").performScrollTo().assertIsDisplayed()
        aturan.onNodeWithText("3 m² × Rp25.000 per m² × 1 PCS").performScrollTo().assertIsDisplayed()
        aturan.onNodeWithText(
            "Pembulatan sementara: ke rupiah terdekat, menunggu keputusan Owner (N4)."
        ).performScrollTo().assertIsDisplayed()
    }

    @Test
    fun `kalkulator nota 40 blok diterima dan stiker A3 dihitung per lembar`() {
        tampilkanKalkulator("prd-p07")
        aturan.onNodeWithText("Minimal 40 BLOK").assertIsDisplayed()
        isi("Jumlah (BLOK)", "40")
        aturan.onNodeWithText("Hitung").performScrollTo().performClick()
        aturan.onNodeWithText("Rp600.000").performScrollTo().assertIsDisplayed()
        aturan.onNodeWithText("40 BLOK × Rp15.000").performScrollTo().assertIsDisplayed()
    }

    @Test
    fun `kalkulator kaos DTF 1 pcs menampilkan pesan MOQ`() {
        tampilkanKalkulator("prd-p04")
        isi("Jumlah (PCS)", "1")
        aturan.onNodeWithText("Hitung").performScrollTo().performClick()
        aturan.onNodeWithText("Jumlah minimal Kaos & Hoodie (DTF) adalah 2 PCS.").performScrollTo()
            .assertIsDisplayed()
        aturan.onAllNodesWithText("Total harga").assertCountEquals(0)
    }

    @Test
    fun `kalkulator jumlah kosong menampilkan pesan di dekat isian`() {
        tampilkanKalkulator("prd-p10")
        aturan.onNodeWithText("Hitung").performScrollTo().performClick()
        aturan.onNodeWithText("Isi jumlah dulu.").performScrollTo().assertIsDisplayed()
    }

    @Test
    fun `kalkulator varian tanpa harga menonaktifkan tombol hitung dengan alasan`() {
        tampilkanKalkulator("prd-w03")
        aturan.onNodeWithText("Hitung").performScrollTo().assertIsNotEnabled()
        aturan.onNodeWithText("Belum ada harga resmi. Buat penawaran untuk produk ini.").performScrollTo()
            .assertIsDisplayed()
    }
}
