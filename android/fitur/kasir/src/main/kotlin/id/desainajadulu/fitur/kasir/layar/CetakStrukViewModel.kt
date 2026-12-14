package id.desainajadulu.fitur.kasir.layar

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import id.desainajadulu.core.printer.GagalCetak
import id.desainajadulu.core.printer.HasilCetak
import id.desainajadulu.core.printer.LebarKertas
import id.desainajadulu.core.printer.PenyimpanPrinter
import id.desainajadulu.core.printer.PerangkatPrinter
import id.desainajadulu.core.printer.PilihanPrinter
import id.desainajadulu.core.printer.PrinterStruk
import id.desainajadulu.core.printer.Struk
import id.desainajadulu.core.printer.TataLetakStruk
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch

data class KeadaanCetak(
    val pilihan: PilihanPrinter = PilihanPrinter(),
    val mencetak: Boolean = false,
    /** `null` sebelum cetak pertama. */
    val hasil: HasilCetak? = null,
    /** Terisi selama dialog pengaturan printer terbuka. */
    val atur: AturPrinter? = null
)

/** Isian dialog pengaturan printer; baru disimpan saat kasir menekan Simpan. */
data class AturPrinter(val perangkat: List<PerangkatPrinter>, val terpilih: PerangkatPrinter?, val lebar: LebarKertas)

/**
 * Cetak struk Bluetooth (KSR-04, TASK-072). Gagal cetak tidak pernah membatalkan transaksi: transaksi sudah
 * tersimpan sebelum layar ini tampil, dan kasir bisa cetak ulang atau kirim lewat WhatsApp.
 */
class CetakStrukViewModel(private val printer: PrinterStruk, private val penyimpan: PenyimpanPrinter) : ViewModel() {
    private val _keadaan = MutableStateFlow(KeadaanCetak(pilihan = penyimpan.baca()))
    val keadaan: StateFlow<KeadaanCetak> = _keadaan.asStateFlow()

    fun cetak(struk: Struk) {
        val sekarang = _keadaan.value
        if (sekarang.mencetak) return
        val perangkat = sekarang.pilihan.perangkat
        if (perangkat == null) {
            _keadaan.update { it.copy(hasil = HasilCetak.Gagal(GagalCetak.BELUM_DIPILIH)) }
            bukaPengaturan()
            return
        }
        val lebar = sekarang.pilihan.lebar
        val data = TataLetakStruk.keEscPos(TataLetakStruk.susun(struk, lebar), lebar)
        _keadaan.update { it.copy(mencetak = true) }
        viewModelScope.launch {
            val hasil = printer.cetak(perangkat.alamat, data)
            _keadaan.update { it.copy(mencetak = false, hasil = hasil) }
        }
    }

    /** Teks struk untuk WhatsApp, selebar kertas yang dipilih agar sama dengan cetakan. */
    fun teks(struk: Struk): String {
        val lebar = _keadaan.value.pilihan.lebar
        return TataLetakStruk.keTeks(TataLetakStruk.susun(struk, lebar), lebar)
    }

    fun bukaPengaturan() = _keadaan.update {
        it.copy(atur = AturPrinter(printer.perangkatTerpasang(), it.pilihan.perangkat, it.pilihan.lebar))
    }

    /** Dipanggil setelah izin diberikan atau kasir kembali dari pengaturan Bluetooth. */
    fun segarkanPerangkat() = _keadaan.update { k ->
        k.copy(atur = k.atur?.copy(perangkat = printer.perangkatTerpasang()))
    }

    fun pilihPerangkat(perangkat: PerangkatPrinter) = _keadaan.update { k ->
        k.copy(atur = k.atur?.copy(terpilih = perangkat))
    }

    fun pilihLebar(lebar: LebarKertas) = _keadaan.update { k -> k.copy(atur = k.atur?.copy(lebar = lebar)) }

    fun simpanPengaturan() {
        val atur = _keadaan.value.atur ?: return
        val pilihan = PilihanPrinter(atur.terpilih, atur.lebar)
        penyimpan.simpan(pilihan)
        _keadaan.update { it.copy(pilihan = pilihan, atur = null, hasil = null) }
    }

    fun tutupPengaturan() = _keadaan.update { it.copy(atur = null) }
}
