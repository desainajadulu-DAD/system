package id.desainajadulu.fitur.penawaran.layar

import android.graphics.Bitmap
import androidx.compose.ui.graphics.asAndroidBitmap
import androidx.compose.ui.test.assertIsDisplayed
import androidx.compose.ui.test.assertIsNotEnabled
import androidx.compose.ui.test.captureToImage
import androidx.compose.ui.test.junit4.v2.createComposeRule
import androidx.compose.ui.test.onAllNodesWithTag
import androidx.compose.ui.test.onNodeWithContentDescription
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.onRoot
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.performScrollTo
import androidx.compose.ui.test.performTextInput
import id.desainajadulu.core.data.katalog.FakeKatalogRepository
import id.desainajadulu.core.data.pelanggan.FakePelangganRepository
import id.desainajadulu.core.data.penawaran.FakePenawaranRepository
import id.desainajadulu.core.data.penawaran.PenyimpanDrafMemori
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
 * Uji layar inquiry dan penawaran (TASK-039) dan pembuat tangkapan layar untuk tinjauan Owner.
 * Gambar disimpan di `fitur/penawaran/build/tangkapan-layar/`.
 */
@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(qualifiers = "w411dp-h891dp")
class TampilanPenawaranTest {
    @get:Rule
    val aturan = createComposeRule()

    private val repo = FakePenawaranRepository(sekarang = { "2026-12-14T10:00:00+07:00" })
    private val penyimpan = PenyimpanDrafMemori()

    private fun simpan(nama: String) {
        val folder = File("build/tangkapan-layar").apply { mkdirs() }
        val gambar = aturan.onRoot().captureToImage().asAndroidBitmap()
        File(folder, "$nama.png").outputStream().use { gambar.compress(Bitmap.CompressFormat.PNG, KUALITAS, it) }
    }

    private fun pasangInquiry(onTutup: (Boolean) -> Unit = {}, onSelesai: (String) -> Unit = {}) {
        val model = InquiryViewModel(
            repo,
            FakePelangganRepository(),
            FakeKatalogRepository(),
            penyimpan,
            jedaCariMs = 0
        ) { "kunci-tetap" }
        aturan.setContent {
            TemaDad {
                LayarInquiryBaru(onTutup = onTutup, onSelesai = onSelesai, onTambahPelanggan = {}, model = model)
            }
        }
        aturan.waitForIdle()
    }

    private fun pasangPenawaran(
        id: String?,
        idInquiry: String? = null,
        bolehKelola: Boolean = true,
        gelap: Boolean = false
    ) {
        val model = PenawaranViewModel(repo, id, idInquiry) { "kunci-tetap" }
        aturan.setContent {
            TemaDad(gelap = gelap) {
                LayarPenawaran(idPenawaran = id, idInquiry = idInquiry, bolehKelola = bolehKelola, onKembali = {
                }, model = model)
            }
        }
        aturan.waitForIdle()
    }

    private fun isiKolom(label: String, teks: String) {
        aturan.onNodeWithContentDescription(label).performScrollTo().performTextInput(teks)
    }

    @Test
    fun `inquiry tiga langkah sampai tersimpan`() {
        var selesai: String? = null
        pasangInquiry(onSelesai = { selesai = it })
        simpan("inquiry-1-pelanggan")
        aturan.onNodeWithTag(TAG_LANJUT_INQUIRY).performClick()
        aturan.onNodeWithText("Pilih pelanggan dulu.").assertIsDisplayed()

        aturan.onNodeWithText("Sari Wulandari").performScrollTo().performClick()
        aturan.onNodeWithText("Pelanggan terpilih").assertIsDisplayed()
        aturan.onNodeWithTag(TAG_LANJUT_INQUIRY).performClick()

        aturan.onNodeWithText("WhatsApp").performClick()
        aturan.onNodeWithText("Jalur Proyek").performClick()
        isiKolom("Ringkasan kebutuhan", "Neon box 200×80 cm untuk fasad ruko lantai 2 (DEMO).")
        simpan("inquiry-2-kebutuhan")
        aturan.onNodeWithTag(TAG_LANJUT_INQUIRY).performClick()

        aturan.onNodeWithTag(TAG_TAMBAH_CUSTOM).performClick()
        aturan.waitForIdle()
        aturan.onNodeWithContentDescription(
            "Nama atau deskripsi item"
        ).performTextInput("Huruf timbul stainless (DEMO)")
        aturan.onNodeWithContentDescription("Jumlah").performTextInput("2")
        aturan.onNodeWithTag(TAG_TAMBAH_KE_INQUIRY).performScrollTo().performClick()
        aturan.waitForIdle()
        aturan.onNodeWithText("Huruf timbul stainless (DEMO)").assertIsDisplayed()
        simpan("inquiry-3-item")

        aturan.onNodeWithTag(TAG_LANJUT_INQUIRY).performClick()
        aturan.waitForIdle()
        assertTrue(selesai != null)
    }

    @Test
    fun `kembali di langkah pertama menutup layar dan draf tetap ada`() {
        var ditutup: Boolean? = null
        pasangInquiry(onTutup = { ditutup = it })
        aturan.onNodeWithText("Sari Wulandari").performScrollTo().performClick()
        aturan.onNodeWithContentDescription("Kembali").performClick()
        assertEquals(true, ditutup)
        assertEquals("Sari Wulandari", penyimpan.baca()?.pelanggan?.nama)
    }

    @Test
    fun `penawaran menunggu persetujuan tidak bisa dikirim dan alasannya tertulis`() {
        pasangPenawaran("pnw-contoh-12")
        aturan.onNodeWithText("PNW-2026-0012 · Versi 1").assertIsDisplayed()
        aturan.onNodeWithText("Menunggu persetujuan internal").assertIsDisplayed()
        simpan("penawaran-menunggu")
        aturan.onNodeWithText("Kirim dan salin tautan").assertIsNotEnabled()
        aturan.onNodeWithTag(TAG_PRATINJAU).performClick()
        aturan.onNodeWithTag(TAG_DOKUMEN_PENAWARAN).assertIsDisplayed()
        simpan("penawaran-pratinjau")
    }

    @Test
    fun `penawaran gelap`() {
        pasangPenawaran("pnw-contoh-12", gelap = true)
        simpan("penawaran-menunggu-gelap")
    }

    @Test
    fun `manager hanya membaca penawaran sebagai dokumen`() {
        pasangPenawaran("pnw-contoh-12", bolehKelola = false)
        aturan.onNodeWithTag(TAG_DOKUMEN_PENAWARAN).assertIsDisplayed()
        assertEquals(0, aturan.onAllNodesWithTag(TAG_SIMPAN_PENAWARAN).fetchSemanticsNodes().size)
        assertEquals(0, aturan.onAllNodesWithTag(TAG_KIRIM_PENAWARAN).fetchSemanticsNodes().size)
        simpan("penawaran-manager")
    }

    @Test
    fun `penawaran baru dari inquiry meminta harga dan termin`() {
        pasangPenawaran(null, idInquiry = "inq-contoh-01")
        aturan.onNodeWithText("Penawaran baru").assertIsDisplayed()
        simpan("penawaran-baru")
        aturan.onNodeWithTag(TAG_SIMPAN_PENAWARAN).performClick()
        aturan.onNodeWithText("Total termin harus 100%.").performScrollTo().assertIsDisplayed()
    }

    private companion object {
        const val KUALITAS = 100
    }
}
