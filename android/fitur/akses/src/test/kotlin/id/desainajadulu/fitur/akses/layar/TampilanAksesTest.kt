package id.desainajadulu.fitur.akses.layar

import androidx.compose.material3.Text
import androidx.compose.ui.test.SemanticsNodeInteraction
import androidx.compose.ui.test.assertIsDisplayed
import androidx.compose.ui.test.getUnclippedBoundsInRoot
import androidx.compose.ui.test.hasContentDescription
import androidx.compose.ui.test.hasSetTextAction
import androidx.compose.ui.test.junit4.v2.createComposeRule
import androidx.compose.ui.test.onNodeWithContentDescription
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.onRoot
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
import org.junit.Assert.assertTrue
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config

/**
 * Uji tata letak layar akses sesuai keputusan I9 (8 Desember 2026): nama usaha di atas, judul dan formulir
 * rata kiri, papan PIN tetap di tengah, dan kartu putih hanya di layar lebar.
 */
@RunWith(RobolectricTestRunner::class)
class TampilanAksesTest {
    @get:Rule
    val aturan = createComposeRule()

    private val cakupan = CoroutineScope(SupervisorJob() + Dispatchers.Main.immediate)

    private object PemintaDiam : PemintaBiometrik {
        override fun minta(teks: TeksBiometrik, onHasil: (HasilBiometrik) -> Unit) = Unit
    }

    private fun pasang(penyimpan: PenyimpanSesi = PenyimpanSesiMemori()) {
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
        aturan.setContent { TemaDad { GerbangAkses(pengelola, PemintaDiam) { Text("Isi aplikasi") } } }
        pengelola.mulai()
        aturan.waitForIdle()
    }

    @After
    fun tutup() {
        cakupan.cancel()
    }

    @Test
    fun `layar masuk menampilkan nama usaha di atas judul`() {
        pasang()
        aturan.onNodeWithText("Desain Aja Dulu").assertIsDisplayed()
        assertTrue(atas(aturan.onNodeWithText("Desain Aja Dulu")) < atas(aturan.onNodeWithText("Masuk ke DAD Tim")))
    }

    @Test
    fun `judul dan keterangan layar masuk rata kiri sejajar kolom isian`() {
        pasang()
        val kiriKolom = kiri(aturan.onNode(hasContentDescription("Nomor HP") and hasSetTextAction()))
        assertSama(kiriKolom, kiri(aturan.onNodeWithText("Masuk ke DAD Tim")))
        assertSama(kiriKolom, kiri(aturan.onNodeWithText("Gunakan nomor HP dan kata sandi akun pribadi Anda.")))
    }

    @Test
    fun `layar kunci judul rata kiri dan papan PIN tetap di tengah`() {
        pasang(PenyimpanSesiMemori(sesiDenganPin()))
        assertSama(
            kiri(aturan.onNodeWithText("Masukkan PIN untuk membuka aplikasi.")),
            kiri(aturan.onNodeWithText("Halo, Admin Contoh"))
        )
        val layar = aturan.onRoot().getUnclippedBoundsInRoot()
        val penanda = aturan.onNodeWithContentDescription("PIN, 0 dari 6 angka terisi").getUnclippedBoundsInRoot()
        assertSama((layar.left + layar.right) / 2, (penanda.left + penanda.right) / 2)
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

    private fun kiri(simpul: SemanticsNodeInteraction): Dp = simpul.getUnclippedBoundsInRoot().left

    private fun atas(simpul: SemanticsNodeInteraction): Dp = simpul.getUnclippedBoundsInRoot().top

    private fun assertSama(diharapkan: Dp, sebenarnya: Dp) {
        assertEquals(diharapkan.value, sebenarnya.value, TOLERANSI.value)
    }

    private companion object {
        val TOLERANSI = 1.dp
    }
}
