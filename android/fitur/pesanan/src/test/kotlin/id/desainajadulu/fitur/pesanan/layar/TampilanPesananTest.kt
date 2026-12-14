package id.desainajadulu.fitur.pesanan.layar

import android.graphics.Bitmap
import androidx.compose.ui.graphics.asAndroidBitmap
import androidx.compose.ui.test.SemanticsNodeInteractionCollection
import androidx.compose.ui.test.assertIsDisplayed
import androidx.compose.ui.test.assertIsNotEnabled
import androidx.compose.ui.test.captureToImage
import androidx.compose.ui.test.hasText
import androidx.compose.ui.test.junit4.v2.createComposeRule
import androidx.compose.ui.test.onAllNodesWithText
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.onRoot
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.performScrollTo
import androidx.lifecycle.SavedStateHandle
import id.desainajadulu.core.data.contoh.PembacaContoh
import id.desainajadulu.core.data.pesanan.FakePesananRepository
import id.desainajadulu.core.desain.TemaDad
import java.io.File
import java.time.LocalDate
import org.junit.Assert.assertEquals
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode

/**
 * Uji layar daftar dan detail pesanan (TASK-040) dan pembuat tangkapan layar untuk tinjauan Owner.
 * Gambar disimpan di `fitur/pesanan/build/tangkapan-layar/`.
 */
@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(qualifiers = "w411dp-h891dp")
class TampilanPesananTest {
    @get:Rule
    val aturan = createComposeRule()

    private fun repo(peran: String) = FakePesananRepository(
        PembacaContoh(),
        peran,
        hariIni = { LocalDate.parse("2026-12-14") },
        sekarang = { "2026-12-14T12:00:00+07:00" }
    )

    private fun simpan(nama: String) {
        val folder = File("build/tangkapan-layar").apply { mkdirs() }
        val gambar = aturan.onRoot().captureToImage().asAndroidBitmap()
        File(folder, "$nama.png").outputStream().use { gambar.compress(Bitmap.CompressFormat.PNG, KUALITAS, it) }
    }

    private fun pasangDaftar(peran: String = "OWNER", gelap: Boolean = false) {
        val model = DaftarPesananViewModel(repo(peran), SavedStateHandle())
        aturan.setContent { TemaDad(gelap = gelap) { LayarDaftarPesanan(onBukaPesanan = {}, model = model) } }
        aturan.waitForIdle()
    }

    private val pesan = mutableListOf<String>()

    private fun pasangDetail(id: String = "psn-demo-0003", peran: String = "ADMIN", gelap: Boolean = false) {
        val model = DetailPesananViewModel(repo(peran), id) { "kunci-tetap" }
        aturan.setContent {
            TemaDad(gelap = gelap) {
                LayarDetailPesanan(
                    idPesanan = id,
                    draf = null,
                    catatanMasuk = null,
                    onCatatanMasukDiproses = {},
                    onCatatanTersimpan = {},
                    onKembali = {},
                    onUbahCatatan = { _, _ -> },
                    onPesan = { teks, _ -> pesan += teks },
                    model = model
                )
            }
        }
        aturan.waitForIdle()
    }

    @Test
    fun `daftar pesanan terang dan gelap dengan label DEMO dan sisa tagihan`() {
        pasangDaftar()
        aturan.onNodeWithText("DEMO").assertIsDisplayed()
        aturan.onNodeWithText("PSN-DEMO-0003").assertIsDisplayed()
        aturan.onNodeWithText("Sisa Rp 3.525.000").assertIsDisplayed()
        simpan("1-daftar-pesanan-terang")
    }

    @Test
    fun `daftar pesanan gelap`() {
        pasangDaftar(gelap = true)
        simpan("2-daftar-pesanan-gelap")
    }

    @Test
    fun `desainer melihat daftar tanpa uang`() {
        pasangDaftar(peran = "DESAINER")
        aturan.onAllNodesWithText("Sisa", substring = true).assertCountEquals0()
        aturan.onAllNodesWithText("Lunas").assertCountEquals0()
        simpan("3-daftar-pesanan-desainer")
    }

    @Test
    fun `detail admin - pembayaran, tindakan per jalur, dan konfirmasi`() {
        pasangDetail()
        aturan.onNodeWithText("Pesanan PSN-DEMO-0003").assertIsDisplayed()
        simpan("4-detail-pesanan-atas")
        aturan.onNodeWithText("Pembayaran").performScrollTo().assertIsDisplayed()
        simpan("5-detail-pesanan-pembayaran")
        aturan.onNodeWithText("Garis waktu status").performScrollTo()
        simpan("6-detail-pesanan-garis-waktu")

        aturan.onNodeWithText("Lulus QC spanduk").performScrollTo().performClick()
        aturan.onNodeWithText("Lulus QC spanduk?").assertIsDisplayed()
        simpan("7-detail-pesanan-konfirmasi")
        aturan.onNodeWithText("Ya, lanjutkan").performClick()
        aturan.waitForIdle()
        assertEquals(listOf("Status pesanan diperbarui"), pesan)
        aturan.onAllNodesWithText("Lulus QC spanduk?").assertCountEquals0()
    }

    @Test
    fun `detail gelap dan lembar aksi berisi ubah catatan dan pembatalan`() {
        pasangDetail(gelap = true)
        aturan.onNodeWithText("Aksi pesanan").performClick()
        aturan.onNodeWithText("Ubah catatan").assertIsDisplayed()
        aturan.onNodeWithText("Ajukan pembatalan ke Owner").assertIsDisplayed()
        simpan("8-detail-pesanan-aksi-gelap")
    }

    @Test
    fun `desainer - tanpa pembayaran, harga, dan tindakan`() {
        pasangDetail(peran = "DESAINER")
        aturan.onAllNodesWithText("Pembayaran").assertCountEquals0()
        aturan.onAllNodes(hasText("Rp", substring = true)).assertCountEquals0()
        aturan.onAllNodesWithText("Lulus QC spanduk").assertCountEquals0()
        simpan("9-detail-pesanan-desainer")
        aturan.onNodeWithText("Aksi pesanan").performClick()
        aturan.onNodeWithText("Tidak ada aksi untuk peran Anda di pesanan ini.").assertIsDisplayed()
    }

    @Test
    fun `DP belum terverifikasi - tindakan mulai dinonaktifkan dengan alasan`() {
        pasangDetail(id = "psn-demo-0005")
        aturan.onNodeWithText("DP belum terverifikasi").performScrollTo().assertIsDisplayed()
        aturan.onNodeWithText("Mulai desain").performScrollTo().assertIsNotEnabled()
        aturan.onAllNodesWithText("DP belum terverifikasi. Manager perlu", substring = true).fetchSemanticsNodes()
            .let { assertEquals(2, it.size) }
        simpan("10-detail-pesanan-menunggu-dp")
    }

    private fun SemanticsNodeInteractionCollection.assertCountEquals0() {
        assertEquals(0, fetchSemanticsNodes().size)
    }

    private companion object {
        const val KUALITAS = 100
    }
}
