package id.desainajadulu.fitur.katalog.layar

import android.graphics.Bitmap
import androidx.compose.ui.graphics.asAndroidBitmap
import androidx.compose.ui.test.assertIsDisplayed
import androidx.compose.ui.test.captureToImage
import androidx.compose.ui.test.hasClickAction
import androidx.compose.ui.test.hasText
import androidx.compose.ui.test.junit4.v2.createComposeRule
import androidx.compose.ui.test.onNodeWithContentDescription
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.onRoot
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.performScrollTo
import androidx.compose.ui.test.performTextClearance
import androidx.compose.ui.test.performTextInput
import id.desainajadulu.core.data.HasilData
import id.desainajadulu.core.data.katalog.DetailProduk
import id.desainajadulu.core.data.katalog.FakeKatalogRepository
import id.desainajadulu.core.data.katalog.KatalogRepository
import id.desainajadulu.core.data.katalog.ResponsDaftarProduk
import id.desainajadulu.core.data.katalog.TingkatHarga
import id.desainajadulu.core.data.katalog.VarianProduk
import id.desainajadulu.core.desain.TemaDad
import id.desainajadulu.core.desain.komponen.FormatRupiah
import java.io.File
import kotlinx.coroutines.runBlocking
import org.junit.Assert.assertEquals
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode

/**
 * Uji layar katalog (TASK-022) dan pembuat tangkapan layar untuk tinjauan Owner.
 * Gambar disimpan di `fitur/katalog/build/tangkapan-layar/`.
 */
@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(qualifiers = "w411dp-h891dp")
class TampilanKatalogTest {
    @get:Rule
    val aturan = createComposeRule()

    private fun simpan(nama: String) {
        val folder = File("build/tangkapan-layar").apply { mkdirs() }
        val gambar = aturan.onRoot().captureToImage().asAndroidBitmap()
        File(folder, "$nama.png").outputStream().use { gambar.compress(Bitmap.CompressFormat.PNG, KUALITAS, it) }
    }

    private fun pasangDaftar(gelap: Boolean = false, onBuka: (String) -> Unit = {}) {
        val model = DaftarKatalogViewModel(FakeKatalogRepository())
        aturan.setContent {
            TemaDad(gelap = gelap) { LayarDaftarKatalog(onKembali = {}, onBukaProduk = onBuka, model = model) }
        }
        aturan.waitForIdle()
    }

    private fun pasangDetail(kode: String, repo: KatalogRepository = FakeKatalogRepository()) {
        val model = DetailKatalogViewModel(repo, kode)
        aturan.setContent { TemaDad { LayarDetailKatalog(kode = kode, onKembali = {}, model = model) } }
        aturan.waitForIdle()
    }

    @Test
    fun `daftar menampilkan produk dua jalur dan membuka detail`() {
        var dibuka: String? = null
        pasangDaftar { dibuka = it }
        aturan.onNodeWithText("Paperbag Custom").assertIsDisplayed()
        simpan("01-katalog-daftar")
        aturan.onNodeWithText("Jalur Proyek").performClick()
        aturan.onNodeWithText("Container Booth").assertIsDisplayed()
        aturan.onNodeWithText("Container Booth").performClick()
        assertEquals("W03", dibuka)
    }

    @Test
    fun `pencarian tanpa hasil menawarkan hapus saringan`() {
        pasangDaftar(gelap = true)
        aturan.onNodeWithContentDescription("Cari produk").performTextInput("zzz")
        aturan.waitForIdle()
        aturan.onNodeWithText("Produk tidak ditemukan").assertIsDisplayed()
        simpan("02-katalog-tidak-cocok-gelap")
        aturan.onNodeWithText("Hapus saringan").performClick()
        aturan.waitForIdle()
        aturan.onNodeWithText("Paperbag Custom").assertIsDisplayed()
    }

    @Test
    fun `detail tanpa harga menampilkan lewat penawaran dan MOQ per varian`() {
        pasangDetail("P04")
        aturan.onNodeWithText("Kalkulator tidak menghitung produk tanpa harga resmi.").assertIsDisplayed()
        aturan.onNodeWithText("Harga lewat penawaran").performScrollTo().assertIsDisplayed()
        aturan.onNodeWithText("12 PCS").performScrollTo().assertIsDisplayed()
        simpan("03-katalog-detail-penawaran")
    }

    @Test
    fun `kalkulator jumlah menghitung dan menolak di bawah MOQ`() {
        pasangDetail("P10")
        aturan.onNodeWithContentDescription("Jumlah (LBR)").performTextClearance()
        aturan.onNodeWithContentDescription("Jumlah (LBR)").performTextInput("12")
        aturan.waitForIdle()
        aturan.onNodeWithText(FormatRupiah.teks(12_000)).assertIsDisplayed()
        simpan("04-katalog-kalkulator-jumlah")
        aturan.onNodeWithContentDescription("Jumlah (LBR)").performTextClearance()
        aturan.onNodeWithContentDescription("Jumlah (LBR)").performTextInput("0")
        aturan.waitForIdle()
        aturan.onNodeWithText("Ukuran dan jumlah harus bilangan bulat lebih dari 0.").assertIsDisplayed()
    }

    @Test
    fun `kalkulator ukuran untuk banner uji menghitung luas cm2`() {
        pasangDetail("P90", RepoBannerUji)
        aturan.onNodeWithContentDescription("Lebar (cm)").performTextInput("150")
        aturan.onNodeWithContentDescription("Tinggi (cm)").performTextInput("75")
        aturan.waitForIdle()
        aturan.onNodeWithText(FormatRupiah.teks(28_125)).assertIsDisplayed()
        simpan("05-katalog-kalkulator-ukuran-uji")
    }

    @Test
    fun `kalkulator menolak di bawah MOQ varian terpilih`() {
        pasangDetail("P04", RepoKaosUji)
        aturan.onNode(hasText("Sablon standar") and hasClickAction()).performClick()
        aturan.onNodeWithContentDescription("Jumlah (PCS)").performTextClearance()
        aturan.onNodeWithContentDescription("Jumlah (PCS)").performTextInput("5")
        aturan.waitForIdle()
        aturan.onNodeWithText("Jumlah minimal pesanan 12 PCS.").assertIsDisplayed()
        simpan("06-katalog-kalkulator-di-bawah-moq-uji")
    }

    /** Repositori uji dengan HARGA FIKTIF untuk memeriksa rumus; bukan harga DAD. */
    private object RepoBannerUji : KatalogRepository {
        private val dasar = runBlocking { (FakeKatalogRepository().detail("P10") as HasilData.Berhasil).data }
        private val detail = DetailProduk(
            produk = dasar.produk.copy(
                kode = "P90",
                nama = "Banner uji",
                satuanJual = "M2",
                varian = listOf(VarianProduk("P90-V1", "Flexi uji", "Uji", 1, 1, true))
            ),
            checklist = emptyList(),
            hargaBerlaku = checkNotNull(dasar.hargaBerlaku).copy(
                kodeProduk = "P90",
                tingkat = listOf(TingkatHarga("P90-V1", 1, null, 25_000)),
                alasan = "Harga uji fiktif"
            ),
            riwayatHarga = emptyList()
        )

        override suspend fun daftar(): HasilData<ResponsDaftarProduk> = FakeKatalogRepository().daftar()

        override suspend fun detail(kode: String): HasilData<DetailProduk> = HasilData.Berhasil(detail)
    }

    /** Kaos dengan HARGA FIKTIF dari tabel contoh TASK-021; MOQ tetap dari data contoh kontrak. */
    private object RepoKaosUji : KatalogRepository {
        private val harga =
            runBlocking { (FakeKatalogRepository().detail("P10") as HasilData.Berhasil).data.hargaBerlaku }

        override suspend fun daftar(): HasilData<ResponsDaftarProduk> = FakeKatalogRepository().daftar()

        override suspend fun detail(kode: String): HasilData<DetailProduk> {
            val asli = (FakeKatalogRepository().detail("P04") as HasilData.Berhasil).data
            val uji = checkNotNull(harga).copy(
                kodeProduk = "P04",
                tingkat = listOf(TingkatHarga("P04-V1", 2, null, 80_000), TingkatHarga("P04-V2", 12, null, 60_000)),
                alasan = "Harga uji fiktif"
            )
            return HasilData.Berhasil(asli.copy(hargaBerlaku = uji))
        }
    }

    private companion object {
        const val KUALITAS = 100
    }
}
