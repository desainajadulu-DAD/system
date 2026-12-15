package id.desainajadulu.fitur.produksi.layar

import android.graphics.Bitmap
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.material3.Surface
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.asAndroidBitmap
import androidx.compose.ui.test.assertIsDisplayed
import androidx.compose.ui.test.assertIsEnabled
import androidx.compose.ui.test.assertIsNotEnabled
import androidx.compose.ui.test.captureToImage
import androidx.compose.ui.test.hasSetTextAction
import androidx.compose.ui.test.hasText
import androidx.compose.ui.test.junit4.v2.createComposeRule
import androidx.compose.ui.test.onAllNodesWithText
import androidx.compose.ui.test.onFirst
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.onRoot
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.performScrollToNode
import androidx.compose.ui.test.performTextInput
import id.desainajadulu.core.data.HasilData
import id.desainajadulu.core.data.pembayaran.AntreanBukti
import id.desainajadulu.core.data.pembayaran.PengirimBukti
import id.desainajadulu.core.data.pembayaran.PenyimpananAntreanBuktiMemori
import id.desainajadulu.core.data.spk.FakeSpkRepository
import id.desainajadulu.core.desain.TemaDad
import id.desainajadulu.core.desain.komponen.TombolUtama
import java.io.File
import org.junit.Assert.assertTrue
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode

/**
 * Uji layar SPK (TASK-056) dan pembuat tangkapan layar untuk tinjauan Owner.
 * Gambar disimpan di `fitur/produksi/build/tangkapan-layar/`.
 */
@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(qualifiers = "w411dp-h891dp")
class TampilanProduksiTest {
    @get:Rule
    val aturan = createComposeRule()

    private val pesan = mutableListOf<Pair<String, Boolean>>()

    private fun repo(peran: String = "KEPALA_PRODUKSI") =
        FakeSpkRepository(peran = peran, sekarang = { "2026-12-15T12:00:00+07:00" })

    private fun simpan(nama: String) {
        val folder = File("build/tangkapan-layar").apply { mkdirs() }
        val gambar = aturan.onRoot().captureToImage().asAndroidBitmap()
        File(folder, "$nama.png").outputStream().use { gambar.compress(Bitmap.CompressFormat.PNG, KUALITAS, it) }
    }

    private fun pasang(gelap: Boolean = false, isi: @Composable () -> Unit) {
        aturan.setContent { TemaDad(gelap = gelap) { Surface(Modifier.fillMaxSize()) { isi() } } }
        aturan.waitForIdle()
    }

    private fun gulirKe(teks: String) {
        aturan.onNodeWithTag(TAG_RINCIAN_SPK).performScrollToNode(hasText(teks, substring = true))
    }

    private fun rincian(
        id: String,
        peran: String = "KEPALA_PRODUKSI",
        hanyaLihat: Boolean = false,
        foto: AntreanFotoProgres? = null,
        gelap: Boolean = false
    ) {
        val r = repo(peran)
        val model = DetailSpkViewModel(r, id, foto)
        pasang(gelap) {
            LayarDetailSpk(
                id,
                {},
                { t, b -> pesan += t to b },
                hanyaLihat = hanyaLihat,
                kamera = { onFoto, _ -> TombolUtama("Jepret palsu", { onFoto(byteArrayOf(7, 7, 7)) }) },
                model = model
            )
        }
    }

    @Test
    fun `antrean Kepala produksi dikelompokkan per tahap`() {
        pasang { LayarAntreanSpk(onBukaSpk = {}, model = AntreanSpkViewModel(repo())) }
        aturan.onNodeWithText("Proyek (2)").assertIsDisplayed()
        aturan.onNodeWithText("Tertahan (1)").assertIsDisplayed()
        aturan.onNodeWithText("Pemasangan panel, 1 SPK").assertIsDisplayed()
        aturan.onNodeWithText("SPK-DEMO-0007").assertIsDisplayed()
        aturan.onNodeWithText("Terlambat").assertIsDisplayed()
        simpan("1-antrean-spk-proyek")
        aturan.onNodeWithText("Tertahan (1)").performClick()
        aturan.waitForIdle()
        aturan.onNodeWithText("Tertahan: menunggu klarifikasi").assertIsDisplayed()
    }

    @Test
    fun `antrean Desainer hanya Jalur Cetak`() {
        pasang { LayarAntreanSpk(onBukaSpk = {}, model = AntreanSpkViewModel(repo("DESAINER"))) }
        aturan.onNodeWithText("Cetak (1)").assertIsDisplayed()
        aturan.onNodeWithText("Proyek", substring = true).assertDoesNotExist()
        aturan.onNodeWithText("SPK-DEMO-0003").assertIsDisplayed()
        simpan("2-antrean-spk-cetak")
    }

    @Test
    fun `rincian SPK proyek dengan Maps, tahap, foto, dan kendala`() {
        rincian("spk-demo-0007")
        aturan.onNodeWithText("Buka di Google Maps").assertIsDisplayed()
        aturan.onNodeWithText("Hentikan dan minta klarifikasi").assertIsDisplayed()
        simpan("3-rincian-spk")
        gulirKe("Tandai pemasangan panel selesai")
        aturan.onNodeWithText("Tandai pemasangan panel selesai").performClick()
        aturan.waitForIdle()
        gulirKe("Mulai finishing cat")
        aturan.onNodeWithText("Mulai finishing cat").assertIsDisplayed()
        assertTrue(pesan.contains("Tahap ditandai selesai." to true))
        gulirKe("Ambil foto")
        simpan("4-rincian-spk-tahap")
    }

    @Test
    fun `foto dari kamera masuk antrean dan tampil menunggu sinyal`() {
        val antrean =
            AntreanBukti(
                PenyimpananAntreanBuktiMemori(),
                PengirimBukti { _, _ ->
                    HasilData.Galat(0, "JARINGAN_GAGAL", null)
                }
            )
        rincian("spk-demo-0007", foto = AntreanFotoProgresBukti(antrean) {})
        gulirKe("Ambil foto")
        aturan.onNodeWithText("Ambil foto").performClick()
        aturan.waitForIdle()
        aturan.onNodeWithText("Jepret palsu").performClick()
        aturan.waitForIdle()
        gulirKe("1 foto menunggu sinyal")
        aturan.onNodeWithText("1 foto menunggu sinyal").assertIsDisplayed()
        assertTrue(pesan.contains("Foto masuk antrean unggah dan terkirim otomatis." to true))
        simpan("5-foto-menunggu-sinyal")
    }

    @Test
    fun `hentikan dan minta klarifikasi menahan SPK`() {
        rincian("spk-demo-0007", peran = "PRODUKSI")
        aturan.onNodeWithText("Hentikan dan minta klarifikasi").performClick()
        aturan.waitForIdle()
        aturan.onNodeWithText("Kirim permintaan klarifikasi").assertIsNotEnabled()
        aturan.onNode(hasSetTextAction()).performTextInput("Warna HPL beda dengan spesifikasi")
        aturan.onNodeWithText("Kirim permintaan klarifikasi").assertIsEnabled()
        simpan("6-dialog-klarifikasi")
        aturan.onNodeWithText("Kirim permintaan klarifikasi").performClick()
        aturan.waitForIdle()
        aturan.onAllNodesWithText("Tertahan: menunggu klarifikasi").onFirst().assertIsDisplayed()
        aturan.onNodeWithText("Jawab dan lanjutkan").assertIsNotEnabled()
        gulirKe("SPK tertahan sampai klarifikasi dijawab.")
    }

    @Test
    fun `Kepala produksi menjawab klarifikasi SPK tertahan`() {
        rincian("spk-demo-0014")
        aturan.onNodeWithText("Ukuran di file final berbeda dengan spesifikasi SPK.").assertIsDisplayed()
        simpan("7-spk-tertahan")
        aturan.onNode(hasSetTextAction()).performTextInput("Pakai ukuran di spesifikasi SPK.")
        aturan.onNodeWithText("Jawab dan lanjutkan").performClick()
        aturan.waitForIdle()
        assertTrue(pesan.contains("Klarifikasi dijawab. SPK dilanjutkan." to true))
        aturan.onNodeWithText("Tertahan: menunggu klarifikasi").assertDoesNotExist()
    }

    @Test
    fun `Manager hanya melihat tanpa tombol`() {
        rincian("spk-demo-0007", peran = "MANAGER", hanyaLihat = true)
        aturan.onNodeWithText("Hentikan dan minta klarifikasi").assertDoesNotExist()
        gulirKe("Anda hanya melihat")
        aturan.onNodeWithText("Ambil foto").assertDoesNotExist()
    }

    @Test
    @Config(qualifiers = "w1280dp-h800dp")
    fun `rincian SPK di tablet`() {
        rincian("spk-demo-0012")
        aturan.onNodeWithText("Titik belum ditandai; peta dicari dari alamat.").assertIsDisplayed()
        simpan("8-rincian-spk-tablet")
    }

    @Test
    fun `rincian SPK mode gelap`() {
        rincian("spk-demo-0003", peran = "DESAINER", gelap = true)
        aturan.onNodeWithText("Mulai pracetak", substring = true).assertDoesNotExist()
        gulirKe("Tandai pracetak selesai")
        simpan("9-rincian-spk-cetak-gelap")
    }

    private companion object {
        const val KUALITAS = 100
    }
}
