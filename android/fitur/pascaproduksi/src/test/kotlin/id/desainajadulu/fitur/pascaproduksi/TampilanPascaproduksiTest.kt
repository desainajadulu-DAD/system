package id.desainajadulu.fitur.pascaproduksi

import android.graphics.Bitmap
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.material3.Surface
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.asAndroidBitmap
import androidx.compose.ui.test.assertCountEquals
import androidx.compose.ui.test.assertIsDisplayed
import androidx.compose.ui.test.assertIsEnabled
import androidx.compose.ui.test.assertIsNotEnabled
import androidx.compose.ui.test.captureToImage
import androidx.compose.ui.test.hasContentDescription
import androidx.compose.ui.test.hasSetTextAction
import androidx.compose.ui.test.hasText
import androidx.compose.ui.test.junit4.v2.createComposeRule
import androidx.compose.ui.test.onAllNodesWithText
import androidx.compose.ui.test.onFirst
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.onRoot
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.performScrollTo
import androidx.compose.ui.test.performScrollToNode
import androidx.compose.ui.test.performTextInput
import androidx.compose.ui.test.performTouchInput
import androidx.compose.ui.test.swipe
import androidx.compose.ui.unit.IntSize
import id.desainajadulu.core.data.qc.FakeQcRepository
import id.desainajadulu.core.data.serahterima.FakeSerahTerimaRepository
import id.desainajadulu.core.desain.TemaDad
import id.desainajadulu.core.desain.komponen.TombolUtama
import id.desainajadulu.fitur.pascaproduksi.qc.DetailQcViewModel
import id.desainajadulu.fitur.pascaproduksi.qc.LayarAntreanQc
import id.desainajadulu.fitur.pascaproduksi.qc.LayarDetailQc
import id.desainajadulu.fitur.pascaproduksi.qc.TAG_RINCIAN_QC
import id.desainajadulu.fitur.pascaproduksi.qc.TAG_SIMPAN_QC
import id.desainajadulu.fitur.pascaproduksi.qc.antreanQcViewModel
import id.desainajadulu.fitur.pascaproduksi.serahterima.DetailSerahTerimaViewModel
import id.desainajadulu.fitur.pascaproduksi.serahterima.LayarAntreanSerahTerima
import id.desainajadulu.fitur.pascaproduksi.serahterima.LayarDetailSerahTerima
import id.desainajadulu.fitur.pascaproduksi.serahterima.TAG_PAPAN_TTD
import id.desainajadulu.fitur.pascaproduksi.serahterima.TAG_RINCIAN_SERAH_TERIMA
import id.desainajadulu.fitur.pascaproduksi.serahterima.TAG_SERAHKAN
import id.desainajadulu.fitur.pascaproduksi.serahterima.antreanSerahTerimaViewModel
import id.desainajadulu.fitur.pascaproduksi.serahterima.goresKePng
import java.io.File
import java.util.Base64
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertTrue
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode

/**
 * Uji layar QC dan serah terima (TASK-057) dan pembuat tangkapan layar untuk tinjauan Owner.
 * Gambar disimpan di `fitur/pascaproduksi/build/tangkapan-layar/`.
 */
@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(qualifiers = "w411dp-h891dp")
class TampilanPascaproduksiTest {
    @get:Rule
    val aturan = createComposeRule()

    private val pesan = mutableListOf<Pair<String, Boolean>>()
    private val sekarang = { "2026-12-15T12:00:00+07:00" }

    private fun simpan(nama: String) {
        val folder = File("build/tangkapan-layar").apply { mkdirs() }
        val gambar = aturan.onRoot().captureToImage().asAndroidBitmap()
        File(folder, "$nama.png").outputStream().use { gambar.compress(Bitmap.CompressFormat.PNG, KUALITAS, it) }
    }

    private fun pasang(gelap: Boolean = false, isi: @Composable () -> Unit) {
        aturan.setContent { TemaDad(gelap = gelap) { Surface(Modifier.fillMaxSize()) { isi() } } }
        aturan.waitForIdle()
    }

    private fun kameraPalsu(): @Composable (onFoto: (ByteArray) -> Unit, onTutup: () -> Unit) -> Unit =
        { onFoto, _ -> TombolUtama("Jepret palsu", { onFoto(byteArrayOf(5, 5, 5)) }) }

    private fun rincianQc(
        id: String,
        peran: String = "KEPALA_PRODUKSI",
        skenario: Map<String, String> = emptyMap(),
        gelap: Boolean = false
    ) {
        val model = DetailQcViewModel(FakeQcRepository(peran = peran, skenario = skenario, sekarang = sekarang), id)
        pasang(gelap) {
            LayarDetailQc(id, {}, { t, b -> pesan += t to b }, kamera = kameraPalsu(), model = model)
        }
    }

    private fun rincianSrt(id: String, peran: String = "ADMIN", hanyaLihat: Boolean = false, gelap: Boolean = false) {
        val model = DetailSerahTerimaViewModel(FakeSerahTerimaRepository(peran = peran, sekarang = sekarang), id)
        pasang(gelap) {
            LayarDetailSerahTerima(
                id,
                {},
                { t, b -> pesan += t to b },
                hanyaLihat = hanyaLihat,
                kamera = kameraPalsu(),
                model = model
            )
        }
    }

    private fun gulirQc(teks: String) =
        aturan.onNodeWithTag(TAG_RINCIAN_QC).performScrollToNode(hasText(teks, substring = true))

    private fun gulirSrt(teks: String) =
        aturan.onNodeWithTag(TAG_RINCIAN_SERAH_TERIMA).performScrollToNode(hasText(teks, substring = true))

    private fun kolom(label: String) =
        aturan.onNode(hasContentDescription(label, substring = true) and hasSetTextAction()).performScrollTo()

    private fun tandaTangan() {
        aturan.onNodeWithTag(TAG_PAPAN_TTD).performScrollTo().performTouchInput {
            swipe(Offset(width * 0.2f, height * 0.6f), Offset(width * 0.8f, height * 0.4f), 300)
        }
        aturan.waitForIdle()
    }

    @Test
    fun `antrean QC Kepala Produksi`() {
        val repo = FakeQcRepository(peran = "KEPALA_PRODUKSI", sekarang = sekarang)
        pasang { LayarAntreanQc(onBukaQc = {}, model = antreanQcViewModel(repo)) }
        aturan.onNodeWithText("SPK-DEMO-0009").assertIsDisplayed()
        aturan.onNodeWithText("SPK-DEMO-0004").assertDoesNotExist()
        simpan("1-antrean-qc")
    }

    @Test
    fun `QC proyek tanpa foto, simpan nonaktif dengan alasan`() {
        rincianQc("qc-demo-0009", skenario = mapOf("detailQc" to "tanpa-foto"))
        aturan.onNodeWithText("Daftar cek QC").assertIsDisplayed()
        aturan.onNodeWithText("Simpan hasil QC").assertIsNotEnabled()
        aturan.onNodeWithText("Ambil minimal satu foto bukti QC dulu.").assertIsDisplayed()
        simpan("2-rincian-qc-tanpa-foto")
    }

    @Test
    fun `QC isi checklist, perbaikan dengan penanggung jawab, lalu tersimpan`() {
        rincianQc("qc-demo-0009")
        aturan.onNodeWithText("Nilai semua butir checklist dulu.").assertIsDisplayed()
        repeat(BUTIR_0009) { i ->
            aturan.onAllNodesWithText("Sesuai")[i].performScrollTo().performClick()
        }
        aturan.waitForIdle()
        aturan.onNodeWithText("8/8 sesuai").assertExists()
        aturan.onAllNodesWithText("Tidak sesuai")[FINISHING].performScrollTo().performClick()
        aturan.waitForIdle()
        kolom("Catatan Finishing").performTextInput("Laminasi HPL mengelupas di sudut")
        gulirQc("Perbaikan")
        aturan.onNodeWithText("Perbaikan").performClick()
        kolom("Alasan perbaikan").performTextInput("Rapikan edging HPL sudut kiri")
        gulirQc("Andi (DEMO)")
        aturan.onNodeWithText("Andi (DEMO)").performClick()
        aturan.waitForIdle()
        simpan("3-rincian-qc-perbaikan")
        aturan.onNodeWithText("Simpan hasil QC").assertIsEnabled()
        aturan.onNodeWithTag(TAG_SIMPAN_QC).performClick()
        aturan.waitForIdle()
        assertTrue(pesan.contains("Hasil perbaikan tersimpan. Penanggung jawab diberi tahu." to true))
        aturan.onAllNodesWithText("Perbaikan").onFirst().assertExists()
    }

    @Test
    fun `foto bukti QC dari kamera langsung terkirim`() {
        rincianQc("qc-demo-0004", peran = "ADMIN")
        gulirQc("Ambil foto bukti")
        aturan.onNodeWithText("Ambil foto bukti").performClick()
        aturan.onNodeWithText("Jepret palsu").performClick()
        aturan.waitForIdle()
        assertTrue(pesan.contains("Foto bukti terkirim." to true))
    }

    @Test
    fun `Manager melihat QC tanpa tombol`() {
        rincianQc("qc-demo-0009", peran = "MANAGER")
        aturan.onNodeWithTag(TAG_SIMPAN_QC).assertDoesNotExist()
        aturan.onNodeWithText("Checklist hanya bisa diisi saat QC menunggu pemeriksaan.").assertIsDisplayed()
    }

    @Test
    fun `antrean serah terima menandai yang terkunci`() {
        val repo = FakeSerahTerimaRepository(peran = "ADMIN", sekarang = sekarang)
        pasang { LayarAntreanSerahTerima(onBuka = {}, model = antreanSerahTerimaViewModel(repo)) }
        aturan.onAllNodesWithText("Terkunci saldo").onFirst().assertIsDisplayed()
        simpan("4-antrean-serah-terima")
    }

    @Test
    fun `Tombol serah terima nonaktif dengan alasan saat saldo belum nol`() {
        rincianSrt("srt-demo-0005")
        // Alasan tampil dua kali: di kartu status pembayaran dan di bawah tombol yang nonaktif.
        aturan.onAllNodesWithText(FakeSerahTerimaRepository.ALASAN_TERKUNCI).assertCountEquals(2)
        aturan.onNodeWithText("Serahkan ke pelanggan").assertIsNotEnabled()
        aturan.onNodeWithText("Rp", substring = true).assertDoesNotExist()
        simpan("5-serah-terima-terkunci")
    }

    @Test
    fun `serah terima cetak ditandatangani lalu tersimpan`() {
        rincianSrt("srt-demo-0003")
        kolom("Nama penerima").performTextInput("Raka")
        aturan.onNodeWithText("Serahkan ke pelanggan").assertIsNotEnabled()
        aturan.onNodeWithText("Minta pelanggan tanda tangan di layar.").assertIsDisplayed()
        tandaTangan()
        aturan.onNodeWithText("Serahkan ke pelanggan").assertIsEnabled()
        simpan("6-serah-terima-tanda-tangan")
        aturan.onNodeWithTag(TAG_SERAHKAN).performClick()
        aturan.waitForIdle()
        assertTrue(pesan.contains("Serah terima tersimpan." to true))
        gulirSrt("Riwayat penyerahan")
        aturan.onNodeWithText("Riwayat penyerahan").assertIsDisplayed()
    }

    @Test
    fun `instalasi proyek dengan jadwal, Maps, dan foto sesudah`() {
        rincianSrt("srt-demo-0007", peran = "KEPALA_PRODUKSI")
        aturan.onNodeWithText("Buka di Google Maps").assertIsDisplayed()
        aturan.onNodeWithText("Jadwal instalasi").assertIsDisplayed()
        aturan.onNodeWithText("Lunas, serah terima boleh dilakukan.").assertIsDisplayed()
        simpan("7-instalasi-proyek")
        gulirSrt("Ambil foto sesudah")
        aturan.onNodeWithText("Ambil foto sesudah").performClick()
        aturan.onNodeWithText("Jepret palsu").performClick()
        aturan.waitForIdle()
        assertTrue(pesan.contains("Foto terkirim." to true))
        gulirSrt("Garansi mulai tercatat")
        aturan.onNodeWithText("Garansi mulai tercatat saat serah terima disimpan.").assertIsDisplayed()
    }

    @Test
    @Config(qualifiers = "w1280dp-h800dp")
    fun `instalasi di tablet`() {
        rincianSrt("srt-demo-0007", peran = "KEPALA_PRODUKSI")
        aturan.onNodeWithText("Buka di Google Maps").assertIsDisplayed()
        simpan("8-instalasi-tablet")
    }

    @Test
    fun `QC mode gelap`() {
        rincianQc("qc-demo-0011", gelap = true)
        aturan.onNodeWithText(
            "Pekerjaan sedang diperbaiki. QC dibuka lagi setelah perbaikan selesai."
        ).assertIsDisplayed()
        simpan("9-qc-perbaikan-gelap")
    }

    @Test
    fun `goresan menjadi PNG base64 yang sah`() {
        val png = goresKePng(listOf(listOf(Offset(10f, 10f), Offset(200f, 80f))), IntSize(1200, 400))
        assertNotNull(png)
        val isi = Base64.getDecoder().decode(png)
        assertEquals(0x89.toByte(), isi[0])
        assertEquals('P'.code.toByte(), isi[1])
        val gambar = android.graphics.BitmapFactory.decodeByteArray(isi, 0, isi.size)
        assertEquals(LEBAR_PNG, gambar.width)
        assertEquals(null, goresKePng(emptyList(), IntSize(10, 10)))
    }

    private companion object {
        const val KUALITAS = 100
        const val BUTIR_0009 = 8
        const val FINISHING = 3
        const val LEBAR_PNG = 600
    }
}
