package id.desainajadulu.fitur.kasir.layar

import android.graphics.Bitmap
import androidx.compose.ui.graphics.asAndroidBitmap
import androidx.compose.ui.test.assertIsDisplayed
import androidx.compose.ui.test.assertIsEnabled
import androidx.compose.ui.test.assertIsNotEnabled
import androidx.compose.ui.test.assertIsSelected
import androidx.compose.ui.test.captureToImage
import androidx.compose.ui.test.filterToOne
import androidx.compose.ui.test.hasAnyAncestor
import androidx.compose.ui.test.hasClickAction
import androidx.compose.ui.test.hasContentDescription
import androidx.compose.ui.test.hasText
import androidx.compose.ui.test.isDialog
import androidx.compose.ui.test.junit4.v2.createComposeRule
import androidx.compose.ui.test.onAllNodesWithText
import androidx.compose.ui.test.onNodeWithContentDescription
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.onRoot
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.performScrollTo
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
 * Uji layar kasir (TASK-071a, TASK-071b) dan pembuat tangkapan layar untuk tinjauan Owner.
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
        aturan.setContent { TemaDad(gelap = gelap, internalTim = true) { LayarKasir(onPesan = {}, model = model) } }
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

    @Test
    fun `indikator siap diambil dan jatuh tempo tampil di daftar produk`() {
        pasang()
        aturan.onNodeWithTag(TAG_GRID_PRODUK).performScrollToNode(hasText("Siap diambil"))
        aturan.onNodeWithText("Jatuh tempo hari ini").assertIsDisplayed()
    }

    @Test
    fun `tutup kasir dengan selisih wajib beralasan lalu menunggu verifikasi`() {
        pasang()
        aturan.onNodeWithText("Tutup kasir").performClick()
        aturan.onNodeWithTag(TAG_LAYAR_TUTUP_KASIR).assertIsDisplayed()
        aturan.onNodeWithText("Seharusnya di laci").assertExists()
        aturan.onNodeWithContentDescription("Tambah Rp 100.000").performClick()
        aturan.onNodeWithContentDescription("Tambah Rp 50.000").performClick()
        aturan.onNodeWithContentDescription("Jumlah Rp 20.000").performTextInput("2")
        aturan.onNodeWithText("Kurang Rp 10.000").assertExists()
        simpan("08-hp-tutup-kasir")

        aturan.onAllNodesWithText("Tutup kasir").filterToOne(hasClickAction()).performScrollTo().performClick()
        aturan.onNodeWithText("Alasan selisih wajib diisi").assertExists()

        aturan.onNodeWithContentDescription("Alasan selisih").performTextInput("Kembalian salah hitung")
        aturan.onAllNodesWithText("Tutup kasir").filterToOne(hasClickAction()).performScrollTo().performClick()
        aturan.onNodeWithText("Tutup kasir sekarang?").assertIsDisplayed()
        simpan("09-hp-tutup-konfirmasi")
        aturan.onAllNodesWithText("Tutup kasir").filterToOne(hasClickAction() and hasAnyAncestor(isDialog()))
            .performClick()
        aturan.onNodeWithTag(TAG_HASIL_TUTUP_KASIR).assertIsDisplayed()
        aturan.onNodeWithText("Menunggu verifikasi Manager").assertIsDisplayed()
        simpan("10-hp-tutup-hasil")

        aturan.onNodeWithText("Buka kasir baru").performClick()
        aturan.onNodeWithText("Kasir belum dibuka").assertIsDisplayed()
    }

    @Test
    @Config(qualifiers = "w1280dp-h800dp")
    fun `tablet tutup kasir dua kolom`() {
        pasang()
        aturan.onNodeWithText("Tutup kasir").performClick()
        aturan.onNodeWithContentDescription("Tambah Rp 100.000").performClick()
        aturan.onNodeWithContentDescription("Tambah Rp 100.000").performClick()
        aturan.onNodeWithText("Pas").assertIsDisplayed()
        simpan("11-tablet-tutup-kasir")
    }

    @Test
    @Config(qualifiers = "w320dp-h640dp")
    fun `ponsel kecil tetap bisa mencari dan membuka keranjang`() {
        pasang()
        aturan.onNodeWithContentDescription("Cari produk").performTextInput("Flash")
        simpan("18-ponsel-kecil")
        tambah("Tambah Stempel Flash Persegi 3×5 cm ke keranjang")
        aturan.onNodeWithText("Lihat keranjang").performClick()
        aturan.onNodeWithText("Bayar Rp 75.000").assertIsEnabled()
        simpan("19-keranjang-kecil")
        aturan.onNodeWithText("Bayar Rp 75.000").performClick()
        aturan.onNodeWithText("QRIS").performClick().assertIsSelected()
        simpan("20-qris-kecil")
        aturan.onNodeWithText("Transfer").performClick().assertIsSelected()
        aturan.onNodeWithText("Tunai").performClick().assertIsSelected()
    }

    @Test
    fun `hapus pencarian mempertahankan kategori dan isi keranjang`() {
        pasang()
        tambah("Tambah Stempel Flash Persegi 3×5 cm ke keranjang")
        aturan.onNodeWithTag(TAG_GRID_PRODUK).performScrollToIndex(0)
        aturan.onNodeWithText("Stempel").performClick()
        aturan.onNodeWithContentDescription("Cari produk").performTextInput("Flash")
        aturan.onNodeWithText("2 produk").assertIsDisplayed()
        aturan.onNodeWithContentDescription("Hapus pencarian").performClick()
        aturan.onNodeWithText("3 produk").assertIsDisplayed()
        aturan.onNodeWithText("Lihat keranjang").performClick()
        aturan.onNodeWithText("Bayar Rp 75.000").assertIsEnabled()
    }

    private companion object {
        const val KUALITAS = 100
    }
}
