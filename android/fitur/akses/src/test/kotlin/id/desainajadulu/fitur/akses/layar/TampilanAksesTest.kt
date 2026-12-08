package id.desainajadulu.fitur.akses.layar

import androidx.compose.material3.Text
import androidx.compose.ui.graphics.toPixelMap
import androidx.compose.ui.test.SemanticsNodeInteraction
import androidx.compose.ui.test.assertCountEquals
import androidx.compose.ui.test.assertIsDisplayed
import androidx.compose.ui.test.captureToImage
import androidx.compose.ui.test.getUnclippedBoundsInRoot
import androidx.compose.ui.test.hasContentDescription
import androidx.compose.ui.test.hasSetTextAction
import androidx.compose.ui.test.junit4.v2.createComposeRule
import androidx.compose.ui.test.onAllNodesWithContentDescription
import androidx.compose.ui.test.onAllNodesWithText
import androidx.compose.ui.test.onNodeWithContentDescription
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.onRoot
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.performScrollTo
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import id.desainajadulu.core.desain.TemaDad
import id.desainajadulu.fitur.akses.DataUjiAkses
import id.desainajadulu.fitur.akses.DataUjiAkses.sesiDenganPin
import id.desainajadulu.fitur.akses.HasilBiometrik
import id.desainajadulu.fitur.akses.PemintaBiometrik
import id.desainajadulu.fitur.akses.PengelolaAkses
import id.desainajadulu.fitur.akses.RepositoriAksesUji
import id.desainajadulu.fitur.akses.TeksBiometrik
import id.desainajadulu.fitur.akses.sesi.PenyimpanSesi
import id.desainajadulu.fitur.akses.sesi.PenyimpanSesiMemori
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.cancel
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotEquals
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode

/**
 * Uji tata letak layar akses (keputusan I11 dan rancangan ulang berpatokan Now in Android/compose-samples):
 * formulir rata kiri dengan kaki nama usaha, kata sandi bisa ditampilkan, layar kunci di tengah dengan avatar,
 * sidik jari di papan PIN, dan kartu putih hanya di layar lebar.
 */
@RunWith(RobolectricTestRunner::class)
// Ukuran HP umum (Pixel 6-an). Bawaan Robolectric 320 x 470 dp terlalu pendek untuk layar akses yang kini
// berisi ikon kepala dan kaki merek; di layar sependek itu formulir tetap bisa digulir.
@Config(qualifiers = "w411dp-h891dp")
class TampilanAksesTest {
    @get:Rule
    val aturan = createComposeRule()

    private val cakupan = CoroutineScope(SupervisorJob() + Dispatchers.Main.immediate)

    private object PemintaDiam : PemintaBiometrik {
        override fun minta(teks: TeksBiometrik, onHasil: (HasilBiometrik) -> Unit) = Unit
    }

    private fun pasang(penyimpan: PenyimpanSesi = PenyimpanSesiMemori(), gelap: Boolean = false) {
        val pengelola =
            PengelolaAkses(
                repositori = RepositoriAksesUji(),
                penyimpan = penyimpan,
                biometrik = { false },
                cakupan = cakupan,
                namaPerangkat = "HP Uji",
                hashPin = DataUjiAkses.hashPinUji,
                pengerjaBerat = Dispatchers.Main.immediate
            )
        aturan.setContent { TemaDad(gelap = gelap) { GerbangAkses(pengelola, PemintaDiam) { Text("Isi aplikasi") } } }
        pengelola.mulai()
        aturan.waitForIdle()
    }

    @After
    fun tutup() {
        cakupan.cancel()
    }

    @Test
    fun `kaki layar masuk menampilkan nama usaha dan tagline`() {
        pasang()
        aturan.onNodeWithText("Desain Aja Dulu").performScrollTo().assertIsDisplayed()
        aturan.onNodeWithText("Workshop & Printshop").performScrollTo().assertIsDisplayed()
    }

    @Test
    fun `tombol mata kata sandi berganti antara tampilkan dan sembunyikan`() {
        pasang()
        aturan.onAllNodesWithContentDescription("Sembunyikan kata sandi").assertCountEquals(0)

        aturan.onNodeWithContentDescription("Tampilkan kata sandi").performClick()
        aturan.onNodeWithContentDescription("Sembunyikan kata sandi").assertIsDisplayed()
        aturan.onAllNodesWithContentDescription("Tampilkan kata sandi").assertCountEquals(0)

        aturan.onNodeWithContentDescription("Sembunyikan kata sandi").performClick()
        aturan.onNodeWithContentDescription("Tampilkan kata sandi").assertIsDisplayed()
    }

    @Test
    fun `judul dan keterangan layar masuk rata kiri sejajar kolom isian`() {
        pasang()
        val kiriKolom = kiri(aturan.onNode(hasContentDescription("Nomor HP") and hasSetTextAction()))
        assertSama(kiriKolom, kiri(aturan.onNodeWithText("Masuk ke DAD Tim")))
        assertSama(kiriKolom, kiri(aturan.onNodeWithText("Gunakan nomor HP dan kata sandi akun pribadi Anda.")))
    }

    @Test
    fun `layar kunci menampilkan avatar dan judul di tengah seperti layar kunci HP`() {
        pasang(PenyimpanSesiMemori(sesiDenganPin()))
        val tengahLayar = tengah(aturan.onRoot())
        aturan.onNodeWithTag(TAG_AVATAR_KUNCI).assertIsDisplayed()
        assertSama(tengahLayar, tengah(aturan.onNodeWithTag(TAG_AVATAR_KUNCI)))
        assertSama(tengahLayar, tengah(aturan.onNodeWithText("Halo, Admin Contoh")))
        assertSama(tengahLayar, tengah(aturan.onNodeWithContentDescription("PIN, 0 dari 6 angka terisi")))
    }

    @Test
    fun `sidik jari aktif tampil sebagai tombol di papan PIN, bukan tombol panjang`() {
        pasang(PenyimpanSesiMemori(sesiDenganPin(biometrikAktif = true)))
        aturan.onNodeWithContentDescription("Buka dengan sidik jari").assertIsDisplayed()
        aturan.onAllNodesWithText("Buka dengan sidik jari").assertCountEquals(0)
    }

    @Test
    fun `di HP formulir langsung di atas latar tanpa kartu`() {
        pasang()
        aturan.onNodeWithTag(TAG_KARTU_AKSES).assertDoesNotExist()
    }

    @Test
    @Config(qualifiers = "w840dp-h1280dp")
    fun `di tablet formulir berada di kartu putih`() {
        pasang()
        aturan.onNodeWithTag(TAG_KARTU_AKSES).assertIsDisplayed()
    }

    @Test
    @Config(qualifiers = "w840dp-h1280dp")
    @GraphicsMode(GraphicsMode.Mode.NATIVE)
    fun `di tablet terang tombol angka PIN terlihat di atas kartu`() {
        periksaTombolAngkaBedaDariKartu(gelap = false)
    }

    @Test
    @Config(qualifiers = "w840dp-h1280dp")
    @GraphicsMode(GraphicsMode.Mode.NATIVE)
    fun `di tablet gelap tombol angka PIN terlihat di atas kartu`() {
        periksaTombolAngkaBedaDariKartu(gelap = true)
    }

    /** Tombol angka (lingkaran) harus beda warna dari kartu di belakangnya; kalau sama, tombol tak terlihat. */
    private fun periksaTombolAngkaBedaDariKartu(gelap: Boolean) {
        pasang(PenyimpanSesiMemori(sesiDenganPin()), gelap = gelap)
        val kartu = aturan.onNodeWithTag(TAG_KARTU_AKSES).captureToImage().toPixelMap()
        val tombol = aturan.onNodeWithText("5").captureToImage().toPixelMap()
        val tepi = with(aturan.density) { 8.dp.roundToPx() }
        assertNotEquals(kartu[tepi, kartu.height / 2], tombol[tepi, tombol.height / 2])
    }

    private fun kiri(simpul: SemanticsNodeInteraction): Dp = simpul.getUnclippedBoundsInRoot().left

    private fun tengah(simpul: SemanticsNodeInteraction): Dp =
        simpul.getUnclippedBoundsInRoot().let { (it.left + it.right) / 2 }

    private fun assertSama(diharapkan: Dp, sebenarnya: Dp) {
        assertEquals(diharapkan.value, sebenarnya.value, TOLERANSI.value)
    }

    private companion object {
        val TOLERANSI = 1.dp
    }
}
