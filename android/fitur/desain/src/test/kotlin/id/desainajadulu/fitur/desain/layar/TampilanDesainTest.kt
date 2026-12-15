package id.desainajadulu.fitur.desain.layar

import android.graphics.Bitmap
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.material3.Surface
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.asAndroidBitmap
import androidx.compose.ui.test.assertCountEquals
import androidx.compose.ui.test.assertIsDisplayed
import androidx.compose.ui.test.assertIsEnabled
import androidx.compose.ui.test.assertIsNotEnabled
import androidx.compose.ui.test.captureToImage
import androidx.compose.ui.test.hasText
import androidx.compose.ui.test.junit4.v2.createComposeRule
import androidx.compose.ui.test.onAllNodesWithText
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.onRoot
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.performScrollTo
import androidx.compose.ui.test.performScrollToNode
import id.desainajadulu.core.data.desain.FakeDesainRepository
import id.desainajadulu.core.desain.TemaDad
import java.io.File
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode

/**
 * Uji layar desain (TASK-055) dan pembuat tangkapan layar untuk tinjauan Owner.
 * Gambar disimpan di `fitur/desain/build/tangkapan-layar/`.
 */
@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(qualifiers = "w411dp-h891dp")
class TampilanDesainTest {
    @get:Rule
    val aturan = createComposeRule()

    private val pesan = mutableListOf<Pair<String, Boolean>>()

    private fun repo(peran: String = "DESAINER") =
        FakeDesainRepository(peran = peran, sekarang = { "2026-12-14T12:00:00+07:00" })

    private fun simpan(nama: String) {
        val folder = File("build/tangkapan-layar").apply { mkdirs() }
        val gambar = aturan.onRoot().captureToImage().asAndroidBitmap()
        File(folder, "$nama.png").outputStream().use { gambar.compress(Bitmap.CompressFormat.PNG, KUALITAS, it) }
    }

    private fun pasang(gelap: Boolean = false, isi: @Composable () -> Unit) {
        aturan.setContent { TemaDad(gelap = gelap) { Surface(Modifier.fillMaxSize()) { isi() } } }
        aturan.waitForIdle()
    }

    private fun rincian(id: String, peran: String = "DESAINER", hanyaLihat: Boolean = false) {
        val model = DetailDesainViewModel(repo(peran), id)
        pasang {
            LayarDetailDesain(
                id,
                {},
                {},
                { t, b -> pesan += t to b },
                hanyaLihat = hanyaLihat,
                pilihBerkas = { listOf(BerkasTerpilih("stiker-v2.jpg", "image/jpeg", ByteArray(16))) },
                model = model
            )
        }
    }

    @Test
    fun `antrean desain dengan tab, versi, dan jatah revisi`() {
        val model = AntreanDesainViewModel(repo(), hanyaSayaAwal = true)
        pasang { LayarAntreanDesain(onBukaDesain = {}, model = model) }
        aturan.onNodeWithText("Dikerjakan (2)").assertIsDisplayed()
        aturan.onNodeWithText("[DEMO] Stiker label kemasan").assertIsDisplayed()
        aturan.onNodeWithText("Revisi 1 dari 3").assertIsDisplayed()
        aturan.onAllNodesWithText("Rp", substring = true).assertCountEquals(0)
        simpan("1-antrean-desain")
        aturan.onNodeWithText("Revisi masuk (1)").performClick()
        aturan.waitForIdle()
        aturan.onNodeWithText("Revisi melebihi jatah").assertIsDisplayed()
        simpan("2-antrean-revisi")
    }

    @Test
    fun `antrean kosong`() {
        val model = AntreanDesainViewModel(FakeDesainRepository(skenario = mapOf("antreanDesain" to "kosong")))
        pasang { LayarAntreanDesain(onBukaDesain = {}, model = model) }
        aturan.onNodeWithText("Tidak ada desain yang sedang dikerjakan").assertIsDisplayed()
    }

    @Test
    fun `unggah draf lalu kirim ke pelanggan`() {
        rincian("dsn-demo-0004-cetak")
        aturan.onNodeWithText("Warna logo lebih gelap dan tulisan komposisi diperbesar.").performScrollTo()
            .assertIsDisplayed()
        aturan.onNodeWithText("Tandai siap ditinjau pelanggan").assertIsNotEnabled()
        simpan("3-rincian-desain")
        aturan.onNodeWithText("Unggah draf versi 2").performClick()
        aturan.waitForIdle()
        aturan.onNodeWithText("Pilih berkas").performClick()
        aturan.waitForIdle()
        aturan.onNodeWithText("1 berkas dipilih").assertIsDisplayed()
        simpan("4-unggah-draf")
        aturan.onNodeWithTag(TAG_KIRIM_UNGGAH).performClick()
        aturan.waitForIdle()
        assertEquals("Draf versi 2 terunggah." to true, pesan.last())
        aturan.onNodeWithText("Tandai siap ditinjau pelanggan").assertIsEnabled().performClick()
        aturan.waitForIdle()
        aturan.onNodeWithText("Persetujuan atau permintaan revisi", substring = true).assertIsDisplayed()
        aturan.onAllNodesWithText("Tandai siap ditinjau pelanggan").assertCountEquals(0)
    }

    @Test
    fun `revisi di atas jatah tidak bisa dimulai dan alasannya tampil`() {
        rincian("dsn-demo-0009-cetak")
        aturan.onNodeWithText("Mulai kerjakan revisi").assertIsNotEnabled()
        aturan.onAllNodesWithText("melebihi jatah 3", substring = true).fetchSemanticsNodes().let {
            assertTrue(it.isNotEmpty())
        }
        aturan.onNodeWithText("Menunggu persetujuan biaya tambahan dari pelanggan").assertIsDisplayed()
        simpan("5-revisi-melebihi-jatah")
    }

    @Test
    fun `peran lihat saja tidak melihat tombol`() {
        rincian("dsn-demo-0004-cetak", peran = "ADMIN", hanyaLihat = true)
        aturan.onNodeWithText("Anda hanya bisa melihat pekerjaan desain ini.").assertIsDisplayed()
        aturan.onAllNodesWithText("Unggah draf", substring = true).assertCountEquals(0)
    }

    @Test
    fun `cek siap cetak aktif setelah semua butir dicentang`() {
        val model = DetailDesainViewModel(repo(), "dsn-demo-0010-cetak")
        var selesai = false
        pasang {
            LayarSiapCetak("dsn-demo-0010-cetak", {}, { selesai = true }, { t, b -> pesan += t to b }, model = model)
        }
        val tombol = "Tandai file final siap cetak"
        aturan.onNodeWithText(tombol).assertIsNotEnabled()
        simpan("6-cek-siap-cetak")
        listOf(
            "Ukuran sesuai pesanan",
            "Resolusi cukup untuk ukuran cetak",
            "Mode warna sesuai mesin cetak",
            "Batas potong (bleed) ada"
        ).forEach {
            aturan.onNodeWithTag(TAG_SIAP_CETAK).performScrollToNode(hasText(it))
            aturan.onNodeWithText(it).performClick()
        }
        aturan.onNodeWithText(tombol).assertIsEnabled()
        simpan("7-cek-siap-cetak-lengkap")
        aturan.onNodeWithText(tombol).performClick()
        aturan.waitForIdle()
        assertTrue(selesai)
        assertEquals("File final ditandai siap cetak." to true, pesan.last())
    }

    @Test
    fun `rincian final dalam mode gelap`() {
        val model = DetailDesainViewModel(repo(), "dsn-demo-0003-cetak")
        pasang(gelap = true) { LayarDetailDesain("dsn-demo-0003-cetak", {}, {}, { _, _ -> }, model = model) }
        aturan.onNodeWithText("File final versi 1").assertIsDisplayed()
        simpan("8-rincian-final-gelap")
    }

    private companion object {
        const val KUALITAS = 100
    }
}
