package id.desainajadulu.fitur.kasir.layar

import android.graphics.Bitmap
import androidx.compose.ui.graphics.asAndroidBitmap
import androidx.compose.ui.test.assertIsDisplayed
import androidx.compose.ui.test.assertIsNotEnabled
import androidx.compose.ui.test.captureToImage
import androidx.compose.ui.test.junit4.v2.createComposeRule
import androidx.compose.ui.test.onAllNodesWithText
import androidx.compose.ui.test.onNodeWithContentDescription
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.onRoot
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.performScrollTo
import id.desainajadulu.core.data.kasir.FakeVoidKasirRepository
import id.desainajadulu.core.data.kasir.OrangKasir
import id.desainajadulu.core.desain.TemaDad
import java.io.File
import org.junit.Assert.assertEquals
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode

private const val KUALITAS_PNG_VOID = 100

/**
 * Uji layar void kasir (TASK-117) dengan data contoh kontrak, dan tangkapan layar untuk tinjauan Owner di
 * `fitur/kasir/build/tangkapan-layar/`.
 */
@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(qualifiers = "w411dp-h891dp")
class TampilanVoidTest {
    @get:Rule
    val aturan = createComposeRule()

    private val pesan = mutableListOf<String>()
    private var kembali = 0

    private fun pasang(sesiId: String?, gelap: Boolean = false, orang: OrangKasir = OrangKasir("usr-ayura", "Ayura")) {
        val model = VoidViewModel(FakeVoidKasirRepository(), sesiId, orang, if (sesiId == null) "MANAGER" else "ADMIN")
        aturan.setContent {
            TemaDad(gelap = gelap) {
                LayarVoidKasir(
                    sesiId = sesiId,
                    pengguna = PenggunaVoid(orang, null),
                    onPesan = { pesan += it },
                    onKembali = { kembali++ },
                    model = model
                )
            }
        }
        aturan.waitForIdle()
    }

    private fun simpan(nama: String) {
        val folder = File("build/tangkapan-layar").apply { mkdirs() }
        val gambar = aturan.onRoot().captureToImage().asAndroidBitmap()
        File(folder, "$nama.png").outputStream().use {
            gambar.compress(Bitmap.CompressFormat.PNG, KUALITAS_PNG_VOID, it)
        }
    }

    @Test
    fun `transaksi sesi tampil dengan tanda dibatalkan dan tombol void hanya untuk yang boleh`() {
        pasang("ksr-contoh-0001")
        aturan.onNodeWithText("Void transaksi").assertIsDisplayed()
        aturan.onNodeWithText("Data contoh · perubahan hanya di HP ini").assertIsDisplayed()
        aturan.onNodeWithText("Transaksi sesi ini").assertIsDisplayed()
        aturan.onNodeWithText("Perlu persetujuan (1)").assertIsDisplayed()
        aturan.onNodeWithContentDescription("Status: Void ditolak").assertIsDisplayed()
        assertEquals(2, aturan.onAllNodesWithText("Ajukan void").fetchSemanticsNodes().size)
        simpan("void-transaksi-terang")
        aturan.onNodeWithContentDescription("Status: Dibatalkan (void)").performScrollTo().assertIsDisplayed()
    }

    @Test
    fun `ajukan void wajib beralasan lalu transaksi menunggu persetujuan`() {
        pasang("ksr-contoh-0001")
        aturan.onAllNodesWithText("Ajukan void")[0].performClick()
        aturan.onNodeWithText("Batalkan transaksi PSN-2026-00013?").assertIsDisplayed()
        aturan.onNodeWithText("Kirim pengajuan").assertIsNotEnabled()
        aturan.onNodeWithText("Tulis alasan void.").assertIsDisplayed()
        simpan("void-ajukan-terang")
        aturan.onNodeWithText("Batal").performClick()
        aturan.waitForIdle()
        aturan.onNodeWithText("Batalkan transaksi PSN-2026-00013?").assertDoesNotExist()
    }

    @Test
    fun `tab persetujuan menampilkan tombol setujui dan tolak, setujui meminta konfirmasi uang laci`() {
        pasang(sesiId = null, orang = OrangKasir("usr-ananda", "Ananda"))
        aturan.onNodeWithText("Transaksi sesi ini").assertDoesNotExist()
        aturan.onNodeWithText("PSN-2026-00011").assertIsDisplayed()
        aturan.onNodeWithText(
            "Menunggu keputusan Manager. Jangan kembalikan uang sebelum disetujui."
        ).assertIsDisplayed()
        simpan("void-persetujuan-terang")
        aturan.onNodeWithText("Setujui void").performClick()
        aturan.onNodeWithText("Setujui void PSN-2026-00011?").assertIsDisplayed()
        aturan.onNodeWithText(
            "Transaksi ditandai dibatalkan dan tunai Rp 95.000 dikembalikan dari laci ke pelanggan. " +
                "Tindakan ini tidak bisa dibatalkan."
        ).assertIsDisplayed()
        aturan.onNodeWithText("Ya, setujui").performClick()
        aturan.waitForIdle()
        aturan.onNodeWithText("Tidak ada void yang menunggu").assertIsDisplayed()
        assertEquals(listOf("Void disetujui. Transaksi ditandai dibatalkan."), pesan)
    }

    @Test
    fun `mode gelap dan tombol kembali`() {
        pasang("ksr-contoh-0001", gelap = true)
        simpan("void-transaksi-gelap")
        aturan.onNodeWithContentDescription("Kembali").performClick()
        assertEquals(1, kembali)
    }
}
