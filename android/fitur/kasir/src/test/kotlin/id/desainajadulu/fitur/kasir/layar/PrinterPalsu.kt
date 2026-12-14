package id.desainajadulu.fitur.kasir.layar

import id.desainajadulu.core.printer.HasilCetak
import id.desainajadulu.core.printer.PerangkatPrinter
import id.desainajadulu.core.printer.PrinterStruk

/** Printer uji: mencatat byte yang dikirim dan menjawab sesuai [jawaban]. */
class PrinterPalsu(
    var jawaban: HasilCetak = HasilCetak.Berhasil,
    var terpasang: List<PerangkatPrinter> = listOf(PerangkatPrinter("RPP02N", "00:11:22:33:44:55"))
) : PrinterStruk {
    val terkirim = mutableListOf<Pair<String?, ByteArray>>()

    override fun perangkatTerpasang(): List<PerangkatPrinter> = terpasang

    override suspend fun cetak(alamat: String?, data: ByteArray): HasilCetak {
        terkirim += alamat to data
        return jawaban
    }
}
