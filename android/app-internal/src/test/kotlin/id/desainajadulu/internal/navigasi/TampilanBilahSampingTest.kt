package id.desainajadulu.internal.navigasi

import android.graphics.Bitmap
import androidx.activity.ComponentActivity
import androidx.compose.ui.graphics.asAndroidBitmap
import androidx.compose.ui.test.assertIsDisplayed
import androidx.compose.ui.test.assertIsNotSelected
import androidx.compose.ui.test.assertIsSelected
import androidx.compose.ui.test.captureToImage
import androidx.compose.ui.test.hasAnyAncestor
import androidx.compose.ui.test.hasContentDescription
import androidx.compose.ui.test.hasTestTag
import androidx.compose.ui.test.hasText
import androidx.compose.ui.test.isSelectable
import androidx.compose.ui.test.junit4.v2.createAndroidComposeRule
import androidx.compose.ui.test.onAllNodesWithContentDescription
import androidx.compose.ui.test.onNodeWithContentDescription
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.onRoot
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.performScrollToIndex
import androidx.compose.ui.test.performScrollToNode
import androidx.compose.ui.test.performTextInput
import id.desainajadulu.core.data.akses.Pengguna
import id.desainajadulu.core.desain.TemaDad
import id.desainajadulu.fitur.kasir.layar.TAG_GRID_PRODUK
import id.desainajadulu.internal.NavigasiAplikasi
import java.io.File
import java.time.Instant
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode

/**
 * Bilah samping bermerek DAD di tablet dan tangkapan layar kasir lengkap untuk tinjauan Owner.
 * Gambar disimpan di `app-internal/build/tangkapan-layar/`.
 */
@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(qualifiers = "w1280dp-h800dp")
class TampilanBilahSampingTest {
    @get:Rule
    val aturan = createAndroidComposeRule<ComponentActivity>()

    private fun pasang() {
        val pengguna = Pengguna(id = "contoh-kasir", nama = "Kasir Contoh", peran = "OWNER")
        aturan.setContent {
            TemaDad(internalTim = true) {
                NavigasiAplikasi(sekarang = Instant.parse("2026-12-10T03:00:00Z"), pengguna = pengguna, onKeluarAkun = {
                })
            }
        }
    }

    private fun menu(label: String) = aturan.onNode(hasText(label) and hasAnyAncestor(hasTestTag(TAG_REL_NAVIGASI)))

    private fun simpan(nama: String) {
        val folder = File("build/tangkapan-layar").apply { mkdirs() }
        val gambar = aturan.onRoot().captureToImage().asAndroidBitmap()
        File(folder, "$nama.png").outputStream().use { gambar.compress(Bitmap.CompressFormat.PNG, KUALITAS, it) }
    }

    private fun tambah(label: String) {
        aturan.onNodeWithTag(TAG_GRID_PRODUK).performScrollToNode(hasContentDescription(label))
        aturan.onNodeWithContentDescription(label).performClick()
    }

    @Test
    fun `bilah samping menampilkan merek dan menandai menu aktif`() {
        pasang()
        aturan.onNode(hasText("Desain Aja Dulu") and hasAnyAncestor(hasTestTag(TAG_REL_NAVIGASI))).assertIsDisplayed()
        menu("Kasir").performClick()
        aturan.onNode(isSelectable() and hasAnyAncestor(hasTestTag(TAG_REL_NAVIGASI)) and hasText("Kasir"))
            .assertIsSelected()
        aturan.onNode(isSelectable() and hasAnyAncestor(hasTestTag(TAG_REL_NAVIGASI)) and hasText("Beranda"))
            .assertIsNotSelected()
    }

    @Test
    fun `kasir lengkap di tablet dengan bilah samping bermerek`() {
        transaksi("10-tablet-kasir-lengkap")
    }

    @Test
    @Config(qualifiers = "w1440dp-h900dp")
    fun `layar lebar dan bilah dapat diringkas tanpa kehilangan keranjang`() {
        transaksi("12-lebar")
        aturan.onNodeWithText("Ringkas menu").performClick()
        aturan.onNodeWithText("Bayar Rp 130.000").assertIsDisplayed()
        simpan("24-menu-ringkas")
        aturan.onNodeWithContentDescription("Perluas menu").performClick()
        aturan.onNodeWithText("Ringkas menu").assertIsDisplayed()
    }

    @Test
    @Config(qualifiers = "w1024dp-h768dp")
    fun `dua panel pada tablet kecil`() {
        transaksi("13-tablet-kecil")
        aturan.onNodeWithContentDescription("Perluas menu").performClick()
        aturan.onNodeWithText("Bayar Rp 130.000").assertIsDisplayed()
        aturan.onNodeWithText("Ringkas menu").performClick()
        aturan.onNodeWithText("Bayar Rp 130.000").assertIsDisplayed()
    }

    @Test
    fun `transisi menu dan kategori mempertahankan isi keranjang`() {
        transaksi("25-menu-awal")
        val jam = aturan.mainClock
        val rekam = System.getenv("DAD_REKAM_POS") == "1"
        var urutan = 0
        fun gerak(aksi: () -> Unit) {
            jam.autoAdvance = false
            try {
                aksi()
                repeat(16) {
                    jam.advanceTimeBy(32)
                    if (rekam) simpan("frame-${urutan++}")
                }
            } finally {
                jam.autoAdvance = true
            }
            aturan.waitForIdle()
        }
        gerak { aturan.onNodeWithText("Ringkas menu").performClick() }
        aturan.onNodeWithContentDescription("Perluas menu").assertIsDisplayed()
        gerak { aturan.onNodeWithText("Stempel").performClick() }
        aturan.onNodeWithText("Stempel").assertIsSelected()
        gerak { aturan.onNodeWithContentDescription("Tambah Stempel Flash").performClick() }
        aturan.onNodeWithText("Bayar Rp 205.000").assertIsDisplayed()
        simpan("26-kategori")
        gerak { aturan.onNodeWithContentDescription("Kurangi Stempel Flash").performClick() }
        gerak { aturan.onNodeWithText("Semua").performClick() }
        gerak { aturan.onNodeWithContentDescription("Perluas menu").performClick() }
        aturan.onNodeWithText("Bayar Rp 130.000").assertIsDisplayed()
    }

    private fun transaksi(nama: String) {
        pasang()
        menu("Kasir").performClick()
        // Kasir membaca sesi dan draf dari basis data HP lebih dulu (asinkron).
        aturan.waitUntil(BATAS_TUNGGU_MS) {
            aturan.onAllNodesWithContentDescription("Saldo awal (hasil hitung)").fetchSemanticsNodes().isNotEmpty()
        }
        aturan.onNodeWithContentDescription("Saldo awal (hasil hitung)").performTextInput("200000")
        aturan.onNodeWithText("Buka kasir").performClick()
        aturan.onNodeWithText("Halo, Kasir Contoh").assertIsDisplayed()
        tambah("Tambah Stempel Flash Persegi 3×5 cm ke keranjang")
        tambah("Tambah ID Card Instan PVC 0,76 mm, 1 sisi ke keranjang")
        tambah("Tambah ID Card Instan PVC 0,76 mm, 1 sisi ke keranjang")
        tambah("Tambah Stiker Vinyl A3, potong kiss-cut ke keranjang")
        aturan.onNodeWithText("Bayar Rp 130.000").assertIsDisplayed()
        aturan.onNodeWithTag(TAG_GRID_PRODUK).performScrollToIndex(0)
        simpan(nama)
    }

    @Test
    @Config(qualifiers = "w700dp-h1000dp")
    fun `tablet sempit memakai bilah samping ringkas`() {
        pasang()
        menu("Kasir").performClick()
        aturan.onNodeWithContentDescription("Logo Desain Aja Dulu").assertIsDisplayed()
        aturan.waitUntil(BATAS_TUNGGU_MS) {
            aturan.onAllNodesWithContentDescription("Saldo awal (hasil hitung)").fetchSemanticsNodes().isNotEmpty()
        }
        aturan.onNodeWithContentDescription("Saldo awal (hasil hitung)").performTextInput("200000")
        aturan.onNodeWithText("Buka kasir").performClick()
        aturan.onNodeWithText("Halo, Kasir Contoh").assertIsDisplayed()
        simpan("11-tablet-sempit-bilah-ringkas")
    }

    @Test
    fun `navigasi lintas halaman dan submenu owner`() {
        pasang()
        simpan("14-beranda")
        menu("Pesanan").performClick()
        simpan("15-pesanan")
        aturan.onNodeWithText("PSN-DEMO-0003").performClick()
        simpan("20-detail-pesanan")
        aturan.onNodeWithText("Aksi pesanan").performClick()
        aturan.onNodeWithText("Ubah catatan").performClick()
        simpan("21-ubah-catatan")
        menu("Produksi").performClick()
        simpan("22-produksi")
        menu("Lainnya").performClick()
        simpan("16-lainnya")
        menu("Asisten AI").performClick()
        simpan("17-asisten")
    }

    @Test
    @Config(qualifiers = "w390dp-h844dp")
    fun `ponsel menampilkan kasir dengan navigasi bawah`() {
        pasang()
        aturan.onNode(hasText("Kasir") and hasAnyAncestor(hasTestTag(TAG_MENU_BAWAH))).performClick()
        aturan.waitUntil(BATAS_TUNGGU_MS) {
            aturan.onAllNodesWithContentDescription("Saldo awal (hasil hitung)").fetchSemanticsNodes().isNotEmpty()
        }
        aturan.onNodeWithContentDescription("Saldo awal (hasil hitung)").performTextInput("200000")
        aturan.onNodeWithText("Buka kasir").performClick()
        tambah("Tambah Stempel Flash Persegi 3×5 cm ke keranjang")
        aturan.onNodeWithTag(TAG_GRID_PRODUK).performScrollToIndex(0)
        aturan.onNodeWithText("Lihat keranjang").assertIsDisplayed()
        simpan("23-ponsel-lengkap")
    }

    private companion object {
        const val BATAS_TUNGGU_MS = 5_000L

        const val KUALITAS = 100
    }
}
