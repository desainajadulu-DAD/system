package id.desainajadulu.fitur.pelanggan.layar

import android.graphics.Bitmap
import androidx.compose.ui.graphics.asAndroidBitmap
import androidx.compose.ui.test.assertCountEquals
import androidx.compose.ui.test.assertIsDisplayed
import androidx.compose.ui.test.assertIsNotEnabled
import androidx.compose.ui.test.captureToImage
import androidx.compose.ui.test.hasText
import androidx.compose.ui.test.junit4.v2.createComposeRule
import androidx.compose.ui.test.onAllNodesWithText
import androidx.compose.ui.test.onNodeWithContentDescription
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.onRoot
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.performScrollTo
import androidx.compose.ui.test.performScrollToNode
import androidx.compose.ui.test.performTextInput
import id.desainajadulu.core.data.pelanggan.FakePelangganRepository
import id.desainajadulu.core.desain.TemaDad
import java.io.File
import org.junit.Assert.assertEquals
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode

/**
 * Uji layar pelanggan (TASK-025b) dan pembuat tangkapan layar untuk tinjauan Owner.
 * Gambar disimpan di `fitur/pelanggan/build/tangkapan-layar/`.
 */
@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(qualifiers = "w411dp-h891dp")
class TampilanPelangganTest {
    @get:Rule
    val aturan = createComposeRule()

    private val repo = FakePelangganRepository { "2026-12-13T09:30:00+07:00" }

    private fun simpan(nama: String) {
        val folder = File("build/tangkapan-layar").apply { mkdirs() }
        val gambar = aturan.onRoot().captureToImage().asAndroidBitmap()
        File(folder, "$nama.png").outputStream().use { gambar.compress(Bitmap.CompressFormat.PNG, KUALITAS, it) }
    }

    private fun pasangDaftar(bolehKelola: Boolean, gelap: Boolean = false, onBuka: (String) -> Unit = {}) {
        val model = DaftarPelangganViewModel(repo, jedaCariMs = 0)
        aturan.setContent {
            TemaDad(gelap = gelap) {
                LayarDaftarPelanggan(
                    bolehKelola = bolehKelola,
                    onKembali = {},
                    onBukaPelanggan = onBuka,
                    onTambah = {},
                    model = model
                )
            }
        }
        aturan.waitForIdle()
    }

    private fun pasangFormulir(id: String? = null, onTersimpan: (String) -> Unit = {}, onKeluar: () -> Unit = {}) {
        val model = FormulirPelangganViewModel(repo, id, jedaCekMs = 0) { "kunci-tetap" }
        aturan.setContent {
            TemaDad {
                LayarFormulirPelanggan(
                    id = id,
                    onKeluar = onKeluar,
                    onTersimpan = onTersimpan,
                    onBukaPelanggan = {},
                    model = model
                )
            }
        }
        aturan.waitForIdle()
    }

    @Test
    fun `daftar menampilkan pelanggan, saldo, dan tombol tambah untuk Admin`() {
        var dibuka = ""
        pasangDaftar(bolehKelola = true) { dibuka = it }
        aturan.onNodeWithText("Sari Wulandari").assertIsDisplayed()
        simpan("01-hp-daftar")
        aturan.onNodeWithText("Saldo Rp 25.000", substring = true).assertExists()
        aturan.onNodeWithText("Tambah pelanggan", useUnmergedTree = true).assertExists()
        aturan.onNodeWithText("Sari Wulandari").performClick()
        assertEquals("plg-contoh-01", dibuka)
    }

    @Test
    fun `Manager hanya melihat, tanpa tombol tambah`() {
        pasangDaftar(bolehKelola = false)
        aturan.onNodeWithText("Sari Wulandari").assertIsDisplayed()
        aturan.onAllNodesWithText("Tambah pelanggan", useUnmergedTree = true).assertCountEquals(0)
    }

    @Test
    fun `pencarian tanpa hasil menawarkan hapus pencarian`() {
        pasangDaftar(bolehKelola = true, gelap = true)
        aturan.onNodeWithContentDescription("Cari nama, usaha, atau nomor").performTextInput("zzzz")
        aturan.waitForIdle()
        aturan.onNodeWithText("Tidak ada pelanggan yang cocok").assertIsDisplayed()
        simpan("02-hp-daftar-kosong-gelap")
        aturan.onNodeWithText("Hapus pencarian").performClick()
        aturan.waitForIdle()
        aturan.onNodeWithText("Sari Wulandari").assertIsDisplayed()
    }

    @Test
    fun `detail menampilkan alamat dengan titik, izin, dan riwayat`() {
        val model = DetailPelangganViewModel(repo, "plg-contoh-01")
        aturan.setContent {
            TemaDad {
                LayarDetailPelanggan(
                    id = "plg-contoh-01",
                    bolehKelola = true,
                    onKembali = {},
                    onUbah = {},
                    onPesan = {},
                    model = model
                )
            }
        }
        aturan.waitForIdle()
        aturan.onNodeWithText("Kedai Kopi Sari").assertIsDisplayed()
        aturan.onNodeWithText("Ubah data pelanggan").assertIsDisplayed()
        simpan("03-hp-detail")
        aturan.onNodeWithText("Buka di Google Maps").performScrollTo().assertIsDisplayed()
        aturan.onNodeWithText("Belum ada titik lokasi.").performScrollTo().assertIsDisplayed()
        aturan.onNodeWithText("Belum ditanyakan").performScrollTo().assertIsDisplayed()
        aturan.onNodeWithText("Pembayaran DEMO-BYR-0044").performScrollTo().assertIsDisplayed()
        simpan("04-hp-detail-bawah")
    }

    @Test
    fun `detail untuk Manager menggantikan tombol ubah dengan keterangan`() {
        val model = DetailPelangganViewModel(repo, "plg-contoh-02")
        aturan.setContent {
            TemaDad {
                LayarDetailPelanggan(
                    id = "plg-contoh-02",
                    bolehKelola = false,
                    onKembali = {},
                    onUbah = {},
                    onPesan = {},
                    model = model
                )
            }
        }
        aturan.waitForIdle()
        aturan.onAllNodesWithText("Ubah data pelanggan").assertCountEquals(0)
        aturan.onNodeWithText(
            "Peran Anda hanya melihat data pelanggan. Penambahan dan perubahan dilakukan Admin atau Owner."
        ).assertIsDisplayed()
    }

    @Test
    fun `nomor terdaftar memunculkan peringatan dan menonaktifkan simpan (PLG-02)`() {
        pasangFormulir()
        aturan.onNodeWithContentDescription("Nomor WhatsApp").performTextInput("0812-0000-1001")
        aturan.waitForIdle()
        aturan.onNodeWithText("Nomor ini sudah terdaftar atas nama Sari Wulandari.").assertIsDisplayed()
        aturan.onNodeWithText("Buka data pelanggan Sari Wulandari").assertIsDisplayed()
        simpan("05-hp-formulir-nomor-ganda")
        aturan.onNodeWithTag(TAG_FORMULIR_PELANGGAN).performScrollToNode(hasText("Simpan pelanggan"))
        aturan.onNodeWithText("Simpan pelanggan").assertIsNotEnabled()
    }

    @Test
    fun `isian kosong menandai kolom wajib setelah simpan`() {
        pasangFormulir()
        aturan.onNodeWithTag(TAG_FORMULIR_PELANGGAN).performScrollToNode(hasText("Simpan pelanggan"))
        aturan.onNodeWithText("Simpan pelanggan").performClick()
        aturan.onNodeWithText("Perbaiki isian yang ditandai dulu.").performScrollTo().assertIsDisplayed()
        aturan.onNodeWithTag(TAG_FORMULIR_PELANGGAN).performScrollToNode(hasText("Nama wajib diisi."))
        aturan.onNodeWithText("Nama wajib diisi.").assertIsDisplayed()
    }

    @Test
    fun `pelanggan baru dengan tautan Maps tersimpan dan titiknya terbaca`() {
        var tersimpan = ""
        pasangFormulir(onTersimpan = { tersimpan = it })
        aturan.onNodeWithContentDescription("Nama pelanggan").performTextInput("Andi Pratama")
        aturan.onNodeWithContentDescription("Nomor WhatsApp").performTextInput("081299990001")
        aturan.onNodeWithText("UMKM").performClick()
        aturan.onNodeWithText("Facebook").performScrollTo().performClick()
        aturan.onNodeWithText("Tambah alamat").performScrollTo().performClick()
        aturan.onNodeWithContentDescription("Alamat lengkap").performScrollTo().performTextInput("Jl. Contoh No. 7")
        aturan.onNodeWithContentDescription("Tautan Google Maps (opsional)").performScrollTo()
            .performTextInput("https://www.google.com/maps/@3.33015,99.15502,18z")
        aturan.waitForIdle()
        aturan.onNodeWithText("Titik terbaca: 3.33015, 99.15502").performScrollTo().assertIsDisplayed()
        simpan("06-hp-formulir-alamat")
        aturan.onNodeWithText("Simpan pelanggan").performScrollTo().performClick()
        aturan.waitForIdle()
        assertEquals("plg-baru-1", tersimpan)
    }

    @Test
    fun `kembali dengan perubahan belum disimpan membuka dialog buang perubahan`() {
        var keluar = false
        pasangFormulir(id = "plg-contoh-02", onKeluar = { keluar = true })
        aturan.onNodeWithContentDescription("Nama usaha (opsional)").performTextInput("Fotokopi")
        aturan.onNodeWithContentDescription("Kembali").performClick()
        aturan.onNodeWithText("Buang perubahan?").assertIsDisplayed()
        simpan("07-hp-formulir-buang")
        aturan.onNodeWithText("Buang").performClick()
        assertEquals(true, keluar)
    }

    private companion object {
        const val KUALITAS = 100
    }
}
