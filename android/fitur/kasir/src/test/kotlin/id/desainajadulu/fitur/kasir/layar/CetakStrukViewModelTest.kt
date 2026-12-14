package id.desainajadulu.fitur.kasir.layar

import id.desainajadulu.core.printer.GagalCetak
import id.desainajadulu.core.printer.HasilCetak
import id.desainajadulu.core.printer.LebarKertas
import id.desainajadulu.core.printer.PenyimpanPrinterMemori
import id.desainajadulu.core.printer.PerangkatPrinter
import id.desainajadulu.core.printer.PilihanPrinter
import id.desainajadulu.fitur.kasir.model.Keranjang
import id.desainajadulu.fitur.kasir.model.LabelStruk
import id.desainajadulu.fitur.kasir.model.MetodeBayar
import id.desainajadulu.fitur.kasir.model.ProdukKasir
import id.desainajadulu.fitur.kasir.model.keStruk
import java.io.File
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.test.UnconfinedTestDispatcher
import kotlinx.coroutines.test.resetMain
import kotlinx.coroutines.test.setMain
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test

@OptIn(ExperimentalCoroutinesApi::class)
class CetakStrukViewModelTest {
    private val printer = PerangkatPrinter("RPP02N", "00:11:22:33:44:55")

    private val struk = TransaksiSelesai(
        nomor = "KSR-CONTOH-0001",
        keranjang = Keranjang()
            .tambah(ProdukKasir("CTH-STP-01", "Stempel Flash", "Persegi 3×5 cm", "Stempel", "pcs", 75_000)),
        metode = MetodeBayar.TUNAI,
        diterimaRp = 100_000,
        kembalianRp = 25_000,
        dibuatPada = 1_796_868_720_000
    ).keStruk("Ayura", LabelStruk("Tunai", "Kembalian", "LUNAS", "Terima kasih."))

    @Before
    fun siapkan() = Dispatchers.setMain(UnconfinedTestDispatcher())

    @After
    fun bersihkan() = Dispatchers.resetMain()

    @Test
    fun `tanpa printer terpilih, cetak membuka pengaturan dan tidak mengirim apa pun`() {
        val palsu = PrinterPalsu()
        val model = CetakStrukViewModel(palsu, PenyimpanPrinterMemori())
        model.cetak(struk)
        assertEquals(HasilCetak.Gagal(GagalCetak.BELUM_DIPILIH), model.keadaan.value.hasil)
        assertNotNull(model.keadaan.value.atur)
        assertTrue(palsu.terkirim.isEmpty())
    }

    @Test
    fun `pilihan printer dan lebar kertas disimpan lalu dipakai mencetak`() {
        val palsu = PrinterPalsu()
        val penyimpan = PenyimpanPrinterMemori()
        val model = CetakStrukViewModel(palsu, penyimpan)
        model.bukaPengaturan()
        model.pilihPerangkat(printer)
        model.pilihLebar(LebarKertas.MM80)
        model.simpanPengaturan()
        assertEquals(PilihanPrinter(printer, LebarKertas.MM80), penyimpan.baca())
        assertNull(model.keadaan.value.atur)

        model.cetak(struk)
        assertEquals(HasilCetak.Berhasil, model.keadaan.value.hasil)
        assertEquals(printer.alamat, palsu.terkirim.single().first)
        // Garis pemisah 80 mm berisi 48 tanda minus.
        assertTrue(String(palsu.terkirim.single().second, Charsets.US_ASCII).contains("-".repeat(48)))
    }

    @Test
    fun `gagal cetak bisa dicetak ulang`() {
        val palsu = PrinterPalsu(jawaban = HasilCetak.Gagal(GagalCetak.TIDAK_TERSAMBUNG))
        val model = CetakStrukViewModel(palsu, PenyimpanPrinterMemori(PilihanPrinter(printer)))
        model.cetak(struk)
        assertEquals(HasilCetak.Gagal(GagalCetak.TIDAK_TERSAMBUNG), model.keadaan.value.hasil)
        palsu.jawaban = HasilCetak.Berhasil
        model.cetak(struk)
        assertEquals(HasilCetak.Berhasil, model.keadaan.value.hasil)
        assertEquals(2, palsu.terkirim.size)
    }

    @Test
    fun `teks WhatsApp memuat nomor, total, dan kasir`() {
        val model = CetakStrukViewModel(PrinterPalsu(), PenyimpanPrinterMemori())
        val teks = model.teks(struk)
        assertTrue(teks.contains("KSR-CONTOH-0001"))
        assertTrue(teks.contains("Rp75.000"))
        assertTrue(teks.contains("Ayura"))
        assertTrue(teks.contains("10-12-2026 09.12 WIB"))
        assertTrue(teks.contains("Kembalian"))
        // Pratinjau isi struk 58 mm untuk tinjauan Owner, disimpan bersama tangkapan layar.
        File("build/tangkapan-layar").apply { mkdirs() }.resolve("struk-58mm.txt").writeText(teks)
    }
}
