package id.desainajadulu.fitur.pesanan.layar

import android.graphics.Bitmap
import androidx.compose.ui.graphics.asAndroidBitmap
import androidx.compose.ui.test.assertIsDisplayed
import androidx.compose.ui.test.assertIsNotEnabled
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
import id.desainajadulu.core.data.HasilData
import id.desainajadulu.core.data.contoh.PembacaContoh
import id.desainajadulu.core.data.pesanan.FakePerubahanOrderRepository
import id.desainajadulu.core.data.pesanan.FakePesananRepository
import id.desainajadulu.core.data.pesanan.PerubahanOrderRepository
import id.desainajadulu.core.data.pesanan.ResponsPerubahanOrder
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
 * Uji layar Perubahan order (TASK-043b-2) dan pembuat tangkapan layar untuk tinjauan Owner.
 * Gambar disimpan di `fitur/pesanan/build/tangkapan-layar/`.
 */
@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(qualifiers = "w411dp-h891dp")
class TampilanPerubahanTest {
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

    /** Pesanan tanpa perubahan terbuka: baca diisi dari contoh respons tindakan yang menutup perubahan. */
    private class RepoTanpaAktif(private val asli: PerubahanOrderRepository) : PerubahanOrderRepository by asli {
        override suspend fun baca(id: String): HasilData<ResponsPerubahanOrder> = PembacaContoh().jawab(
            "perubahan-order",
            "tindakanPerubahanOrder",
            null,
            ResponsPerubahanOrder.serializer()
        )
    }

    private fun pasang(repo: PerubahanOrderRepository = FakePerubahanOrderRepository(), gelap: Boolean = false) {
        val model = PerubahanOrderViewModel(repo, ID) { "kunci-tetap" }
        aturan.setContent {
            TemaDad(gelap = gelap) {
                LayarPerubahanOrder(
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
    fun `disetujui pelanggan - ajukan ke Owner tampil, terapkan tertahan dengan alasan`() {
        pasang()
        aturan.onNodeWithText("DEMO").assertIsDisplayed()
        aturan.onNodeWithText("Ajukan ke Owner").assertIsDisplayed()
        aturan.onNodeWithText("spesifikasi lama", substring = true).assertIsDisplayed()
        simpan("21-ubah-disetujui-pelanggan")
        aturan.onNodeWithText("Terapkan perubahan").performScrollTo().assertIsNotEnabled()
        aturan.onNodeWithText("Tunggu persetujuan Owner.", substring = true).performScrollTo().assertIsDisplayed()
        simpan("22-ubah-tertahan")
    }

    @Test
    fun `batalkan - dialog berbahaya ditutup dengan Kembali tanpa mengirim`() {
        pasang()
        aturan.onNodeWithText("Batalkan permintaan").performClick()
        aturan.onNodeWithText("Batalkan permintaan PRB-DEMO-0001?").assertIsDisplayed()
        simpan("23-ubah-dialog-batal")
        aturan.onNodeWithText("Kembali").performClick()
        aturan.waitForIdle()
        assertEquals(0, aturan.onAllNodesWithText("Batalkan permintaan PRB-DEMO-0001?").fetchSemanticsNodes().size)
        assertTrue(pesan.isEmpty())
    }

    @Test
    fun `ajukan ke Owner lewat konfirmasi memberi pesan dan memuat ulang detail`() {
        pasang()
        aturan.onNodeWithText("Ajukan ke Owner").performClick()
        aturan.onNodeWithText("Ajukan PRB-DEMO-0001 ke Owner?").assertIsDisplayed()
        aturan.onAllNodesWithText("Ajukan ke Owner")[1].performClick()
        aturan.waitForIdle()
        assertEquals(1, jumlahBerubah)
        assertEquals(1, pesan.size)
    }

    @Test
    fun `tanpa perubahan terbuka - catat permintaan memeriksa isian, tema gelap`() {
        pasang(RepoTanpaAktif(FakePerubahanOrderRepository()), gelap = true)
        aturan.onNodeWithText("Permintaan pelanggan").assertIsDisplayed()
        aturan.onAllNodesWithText("Catat permintaan")[1].performClick()
        aturan.onNodeWithText("Tulis permintaan pelanggan minimal 5 huruf.").performScrollTo().assertIsDisplayed()
        simpan("24-ubah-catat-gelap")
        assertTrue(pesan.isEmpty())
    }

    @Test
    fun `isian belum dikirim - tombol kembali menanyakan dulu`() {
        pasang(RepoTanpaAktif(FakePerubahanOrderRepository()))
        aturan.onAllNodes(hasSetTextAction())[0].performTextInput("Ganti warna jadi biru")
        aturan.onNodeWithContentDescription("Kembali").performClick()
        aturan.waitForIdle()
        assertEquals(0, jumlahKeluar)
        aturan.onNodeWithText("Buang perubahan", substring = true).assertIsDisplayed()
    }

    @Test
    fun `tanpa isian - tombol kembali langsung keluar`() {
        pasang()
        aturan.onNodeWithContentDescription("Kembali").performClick()
        aturan.waitForIdle()
        assertEquals(1, jumlahKeluar)
    }

    @Test
    fun `detail pesanan - lembar aksi membuka layar perubahan order`() {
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
                    onPerubahanOrder = { dibuka++ },
                    model = DetailPesananViewModel(repo, ID) { "kunci-tetap" }
                )
            }
        }
        aturan.waitForIdle()
        aturan.onNodeWithText("Aksi pesanan").performClick()
        aturan.onNodeWithText("Perubahan order").performClick()
        aturan.waitForIdle()
        assertEquals(1, dibuka)
    }

    private companion object {
        const val ID = "psn-demo-0001"
        const val KUALITAS = 100
    }
}
