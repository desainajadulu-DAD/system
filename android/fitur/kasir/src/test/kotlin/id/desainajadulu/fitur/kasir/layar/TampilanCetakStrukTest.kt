package id.desainajadulu.fitur.kasir.layar

import android.Manifest
import android.graphics.Bitmap
import androidx.compose.ui.graphics.asAndroidBitmap
import androidx.compose.ui.test.assertIsDisplayed
import androidx.compose.ui.test.captureToImage
import androidx.compose.ui.test.isDialog
import androidx.compose.ui.test.junit4.v2.createComposeRule
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.onRoot
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.performScrollTo
import id.desainajadulu.core.desain.TemaDad
import id.desainajadulu.core.printer.GagalCetak
import id.desainajadulu.core.printer.HasilCetak
import id.desainajadulu.core.printer.PenyimpanPrinterMemori
import id.desainajadulu.core.printer.PerangkatPrinter
import id.desainajadulu.core.printer.PilihanPrinter
import id.desainajadulu.fitur.kasir.model.Keranjang
import id.desainajadulu.fitur.kasir.model.MetodeBayar
import id.desainajadulu.fitur.kasir.model.ProdukKasir
import java.io.File
import org.junit.Assert.assertEquals
import org.junit.Before
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.RuntimeEnvironment
import org.robolectric.Shadows
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode

/** Uji cetak struk di layar selesai (TASK-072) dan tangkapan layar untuk tinjauan Owner. */
@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(qualifiers = "w411dp-h891dp")
class TampilanCetakStrukTest {
    @get:Rule
    val aturan = createComposeRule()

    private val printer = PerangkatPrinter("RPP02N", "00:11:22:33:44:55")

    private val transaksi = TransaksiSelesai(
        nomor = "KSR-CONTOH-0001",
        keranjang = Keranjang()
            .tambah(ProdukKasir("CTH-STP-01", "Stempel Flash", "Persegi 3×5 cm", "Stempel", "pcs", 75_000))
            .tambah(ProdukKasir("CTH-IDC-01", "ID Card Instan", "PVC 0,76 mm, 1 sisi", "ID Card", "pcs", 15_000))
            .tambah(ProdukKasir("CTH-IDC-01", "ID Card Instan", "PVC 0,76 mm, 1 sisi", "ID Card", "pcs", 15_000)),
        metode = MetodeBayar.TUNAI,
        diterimaRp = 150_000,
        kembalianRp = 45_000,
        dibuatPada = 1_796_868_720_000
    )

    @Before
    fun izinkanBluetooth() {
        Shadows.shadowOf(RuntimeEnvironment.getApplication()).grantPermissions(Manifest.permission.BLUETOOTH_CONNECT)
    }

    private fun pasang(model: CetakStrukViewModel, pesan: MutableList<String> = mutableListOf()) {
        aturan.setContent {
            TemaDad {
                BagianSelesai(
                    transaksi,
                    onTransaksiBaru = {},
                    onPesan = { pesan += it },
                    namaKasir = "Ayura",
                    cetak = model
                )
            }
        }
        aturan.waitForIdle()
    }

    private fun simpan(nama: String, dialog: Boolean = false) {
        val folder = File("build/tangkapan-layar").apply { mkdirs() }
        val simpul = if (dialog) aturan.onNode(isDialog()) else aturan.onRoot()
        val gambar = simpul.captureToImage().asAndroidBitmap()
        File(folder, "$nama.png").outputStream().use { gambar.compress(Bitmap.CompressFormat.PNG, KUALITAS, it) }
    }

    @Test
    fun `gagal cetak menampilkan alasan dan cetak ulang, transaksi tetap tersimpan`() {
        val palsu = PrinterPalsu(jawaban = HasilCetak.Gagal(GagalCetak.TIDAK_TERSAMBUNG))
        val pesan = mutableListOf<String>()
        pasang(CetakStrukViewModel(palsu, PenyimpanPrinterMemori(PilihanPrinter(printer))), pesan)
        aturan.onNodeWithText("Cetak struk").performScrollTo().performClick()
        aturan.onNodeWithText("Cetak ulang").performScrollTo().assertIsDisplayed()
        aturan.onNodeWithText("Printer tidak tersambung. Pastikan printer menyala, dekat, dan kertasnya ada.")
            .performScrollTo().assertIsDisplayed()
        simpan("07-hp-cetak-gagal")

        palsu.jawaban = HasilCetak.Berhasil
        aturan.onNodeWithText("Cetak ulang").performScrollTo().performClick()
        aturan.waitForIdle()
        assertEquals(listOf("Struk tercetak."), pesan)
        assertEquals(2, palsu.terkirim.size)
    }

    @Test
    fun `belum ada printer, kasir memilih printer dan lebar kertas`() {
        pasang(CetakStrukViewModel(PrinterPalsu(), PenyimpanPrinterMemori()))
        aturan.onNodeWithText("Printer belum dipilih").performScrollTo().assertIsDisplayed()
        aturan.onNodeWithText("Cetak struk").performScrollTo().performClick()
        aturan.onNodeWithText("Printer struk").assertIsDisplayed()
        aturan.onNodeWithText("RPP02N").performClick()
        aturan.onNodeWithText("80 mm").performClick()
        simpan("08-hp-pilih-printer", dialog = true)
        aturan.onNodeWithText("Simpan").performClick()
        aturan.onNodeWithText("Printer: RPP02N · 80 mm").performScrollTo().assertIsDisplayed()
    }

    private companion object {
        const val KUALITAS = 100
    }
}
