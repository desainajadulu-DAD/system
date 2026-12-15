package id.desainajadulu.fitur.pesanan.layar

import android.graphics.Bitmap
import androidx.compose.ui.graphics.asAndroidBitmap
import androidx.compose.ui.test.assertIsDisplayed
import androidx.compose.ui.test.captureToImage
import androidx.compose.ui.test.hasSetTextAction
import androidx.compose.ui.test.junit4.v2.createComposeRule
import androidx.compose.ui.test.onAllNodesWithText
import androidx.compose.ui.test.onNodeWithContentDescription
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.onRoot
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.performScrollTo
import androidx.compose.ui.test.performTextInput
import id.desainajadulu.core.data.contoh.PembacaContoh
import id.desainajadulu.core.data.pesanan.FakePembatalanPesananRepository
import id.desainajadulu.core.data.pesanan.FakePesananRepository
import id.desainajadulu.core.desain.TemaDad
import java.io.File
import java.time.LocalDate
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode

/**
 * Uji layar Batalkan pesanan (TASK-043a) dan pembuat tangkapan layar untuk tinjauan Owner.
 * Gambar disimpan di `fitur/pesanan/build/tangkapan-layar/`.
 */
@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(qualifiers = "w411dp-h891dp")
class TampilanPembatalanTest {
    @get:Rule
    val aturan = createComposeRule()

    private val pesan = mutableListOf<String>()
    private var jumlahBerubah = 0
    private var jumlahKeluar = 0

    private fun simpan(nama: String) {
        val folder = File("build/tangkapan-layar").apply { mkdirs() }
        val gambar = aturan.onRoot().captureToImage().asAndroidBitmap()
        File(folder, "$nama.png").outputStream().use { gambar.compress(Bitmap.CompressFormat.PNG, KUALITAS, it) }
    }

    private fun pasang(skenario: Map<String, String> = emptyMap(), gelap: Boolean = false) {
        val model = PembatalanPesananViewModel(FakePembatalanPesananRepository(PembacaContoh(), skenario), ID) {
            "kunci-tetap"
        }
        aturan.setContent {
            TemaDad(gelap = gelap) {
                LayarPembatalanPesanan(
                    idPesanan = ID,
                    onKeluar = { jumlahKeluar++ },
                    onBerubah = { jumlahBerubah++ },
                    onPesan = { teks, _ -> pesan += teks },
                    model = model
                )
            }
        }
        aturan.waitForIdle()
    }

    @Test
    fun `formulir - DP tidak dikembalikan tampil dan alasan wajib diisi`() {
        pasang()
        aturan.onNodeWithText("DP tidak dikembalikan").assertIsDisplayed()
        aturan.onNodeWithText("DEMO").assertIsDisplayed()
        simpan("11-batal-formulir")
        aturan.onNodeWithText("Ajukan pembatalan").performClick()
        aturan.onNodeWithText("Tulis alasan pembatalan, minimal 5 huruf.").performScrollTo().assertIsDisplayed()
        simpan("12-batal-galat-alasan")
        assertTrue(pesan.isEmpty())
    }

    @Test
    fun `mengajukan lewat dialog konfirmasi lalu menunggu Owner`() {
        pasang()
        aturan.onAllNodes(hasSetTextAction())[0].performTextInput("Pelanggan menunda acara")
        aturan.onNodeWithText("Ajukan pembatalan").performClick()
        aturan.onNodeWithText("Ajukan pembatalan PSN-DEMO-0001?").assertIsDisplayed()
        simpan("13-batal-konfirmasi")
        aturan.onAllNodesWithText("Ajukan pembatalan")[1].performClick()
        aturan.waitForIdle()

        assertEquals(listOf("PSN-DEMO-0001: pembatalan diajukan, menunggu Owner."), pesan)
        assertEquals(1, jumlahBerubah)
        aturan.onNodeWithText("menunggu keputusan Owner", substring = true).performScrollTo().assertIsDisplayed()
        simpan("14-batal-menunggu-owner")
    }

    @Test
    fun `isian belum dikirim - tombol kembali menanyakan dulu`() {
        pasang()
        aturan.onAllNodes(hasSetTextAction())[0].performTextInput("Pelanggan batal")
        aturan.onNodeWithContentDescription("Kembali").performClick()
        aturan.waitForIdle()
        assertEquals(0, jumlahKeluar)
        aturan.onNodeWithText("Buang perubahan", substring = true).assertIsDisplayed()
    }

    @Test
    fun `disetujui Owner - tombol jalankan pembatalan, tema gelap`() {
        pasang(mapOf("pratinjauPembatalan" to "disetujui"), gelap = true)
        aturan.onNodeWithText("Jalankan pembatalan").assertIsDisplayed()
        aturan.onNodeWithText("Disetujui Owner").performScrollTo().assertIsDisplayed()
        simpan("15-batal-jalankan-gelap")
    }

    @Test
    fun `tidak boleh dibatalkan - alasan tampil tanpa tombol`() {
        pasang(mapOf("pratinjauPembatalan" to "tidak-boleh"))
        aturan.onNodeWithText("menunggu verifikasi", substring = true).performScrollTo().assertIsDisplayed()
        assertEquals(0, aturan.onAllNodesWithText("Ajukan pembatalan").fetchSemanticsNodes().size)
        simpan("16-batal-tidak-boleh")
    }

    @Test
    fun `detail pesanan - tindakan pembatalan membuka layar pembatalan, bukan dialog`() {
        var dibuka = 0
        val repo = FakePesananRepository(
            PembacaContoh(),
            "OWNER",
            hariIni = { LocalDate.parse("2026-12-14") },
            sekarang = { "2026-12-14T12:00:00+07:00" }
        )
        aturan.setContent {
            TemaDad {
                LayarDetailPesanan(
                    idPesanan = ID,
                    draf = null,
                    catatanMasuk = null,
                    onCatatanMasukDiproses = {},
                    onCatatanTersimpan = {},
                    onKembali = {},
                    onUbahCatatan = { _, _ -> },
                    onPesan = { _, _ -> },
                    onBatalkanPesanan = { dibuka++ },
                    model = DetailPesananViewModel(repo, ID) { "kunci-tetap" }
                )
            }
        }
        aturan.waitForIdle()
        aturan.onNodeWithText("Aksi pesanan").performClick()
        aturan.onNodeWithText("pembatalan", substring = true).performClick()
        aturan.waitForIdle()
        assertEquals(1, dibuka)
    }

    private companion object {
        const val ID = "psn-demo-0001"
        const val KUALITAS = 100
    }
}
