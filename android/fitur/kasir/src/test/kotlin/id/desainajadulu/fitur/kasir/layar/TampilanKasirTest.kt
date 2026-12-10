package id.desainajadulu.fitur.kasir.layar

import android.graphics.Bitmap
import androidx.compose.ui.graphics.asAndroidBitmap
import androidx.compose.ui.test.assertIsDisplayed
import androidx.compose.ui.test.assertIsEnabled
import androidx.compose.ui.test.assertIsNotEnabled
import androidx.compose.ui.test.captureToImage
import androidx.compose.ui.test.hasContentDescription
import androidx.compose.ui.test.junit4.v2.createComposeRule
import androidx.compose.ui.test.onNodeWithContentDescription
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.onRoot
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.performScrollToIndex
import androidx.compose.ui.test.performScrollToNode
import androidx.compose.ui.test.performTextInput
import id.desainajadulu.core.desain.TemaDad
import java.io.File
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode

/**
 * Uji layar kasir (TASK-071a) dan pembuat tangkapan layar untuk tinjauan Owner.
 * Gambar disimpan di `fitur/kasir/build/tangkapan-layar/`.
 */
@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(qualifiers = "w411dp-h891dp")
class TampilanKasirTest {
    @get:Rule
    val aturan = createComposeRule()

    private val model = KasirViewModel()

    private fun pasang(bukaKasir: Boolean = true, gelap: Boolean = false) {
        if (bukaKasir) model.bukaKasir(200_000)
        aturan.setContent { TemaDad(gelap = gelap) { LayarKasir(onPesan = {}, model = model) } }
        aturan.waitForIdle()
    }

    private fun isiKeranjangContoh() {
        tambah("Tambah Stempel Flash Persegi 3×5 cm ke keranjang")
        tambah("Tambah ID Card Instan PVC 0,76 mm, 1 sisi ke keranjang")
        tambah("Tambah ID Card Instan PVC 0,76 mm, 1 sisi ke keranjang")
        // Kembali ke atas agar tangkapan layar memperlihatkan kepala, spanduk, dan kategori.
        aturan.onNodeWithTag(TAG_GRID_PRODUK).performScrollToIndex(0)
        aturan.waitForIdle()
    }

    /** Kisi produk bergulir bersama spanduk dan kategori, jadi kartu digulir ke layar dulu sebelum diketuk. */
    private fun tambah(label: String) {
        aturan.onNodeWithTag(TAG_GRID_PRODUK).performScrollToNode(hasContentDescription(label))
        aturan.onNodeWithContentDescription(label).performClick()
    }

    private fun simpan(nama: String) {
        val folder = File("build/tangkapan-layar").apply { mkdirs() }
        val gambar = aturan.onRoot().captureToImage().asAndroidBitmap()
        File(folder, "$nama.png").outputStream().use { gambar.compress(Bitmap.CompressFormat.PNG, KUALITAS, it) }
    }

    @Test
    fun `kasir tertutup meminta saldo awal sebelum transaksi`() {
        pasang(bukaKasir = false)
        aturan.onNodeWithText("Kasir belum dibuka").assertIsDisplayed()
        aturan.onNodeWithText("Buka kasir").assertIsNotEnabled()
        simpan("01-hp-buka-kasir")
    }

    @Test
    fun `hp menambah produk lalu bayar tunai sampai tercatat`() {
        pasang()
        isiKeranjangContoh()
        aturan.onNodeWithText("3 barang").assertIsDisplayed()
        simpan("02-hp-daftar-produk")

        aturan.onNodeWithText("Lihat keranjang").performClick()
        aturan.onNodeWithText("Bayar Rp 105.000").assertIsEnabled()
        simpan("03-hp-keranjang")

        aturan.onNodeWithText("Bayar Rp 105.000").performClick()
        aturan.onNodeWithText("Rp 150.000").performClick()
        aturan.onNodeWithText("Rp 45.000").assertIsDisplayed()
        simpan("04-hp-pembayaran")

        aturan.onNodeWithText("Selesaikan pembayaran").performClick()
        aturan.onNodeWithText("Pembayaran tercatat").assertIsDisplayed()
        simpan("05-hp-selesai")
    }

    @Test
    fun `uang kurang menampilkan pesan dan tombol selesai nonaktif`() {
        pasang()
        isiKeranjangContoh()
        aturan.onNodeWithText("Lihat keranjang").performClick()
        aturan.onNodeWithText("Bayar Rp 105.000").performClick()
        aturan.onNodeWithContentDescription("Uang diterima").performTextInput("100000")
        aturan.onNodeWithText("Uang diterima kurang Rp 5.000").assertIsDisplayed()
        aturan.onNodeWithText("Selesaikan pembayaran").assertIsNotEnabled()
    }

    @Test
    @Config(qualifiers = "w1280dp-h800dp")
    fun `tablet menampilkan produk dan keranjang berdampingan`() {
        pasang()
        isiKeranjangContoh()
        aturan.onNodeWithTag(TAG_PANEL_KERANJANG).assertIsDisplayed()
        aturan.onNodeWithText("Bayar Rp 105.000").assertIsDisplayed()
        simpan("06-tablet-kasir")
    }

    @Test
    @Config(qualifiers = "w411dp-h891dp-night")
    fun `mode gelap daftar produk`() {
        pasang(gelap = true)
        isiKeranjangContoh()
        simpan("07-hp-gelap")
    }

    private companion object {
        const val KUALITAS = 100
    }
}
