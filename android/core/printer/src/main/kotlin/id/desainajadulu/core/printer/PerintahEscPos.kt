package id.desainajadulu.core.printer

import java.io.ByteArrayOutputStream
import java.text.Normalizer

/** Perataan teks di kertas struk. */
enum class Rata(internal val kode: Int) { KIRI(0), TENGAH(1), KANAN(2) }

/**
 * Pembentuk perintah ESC/POS (bahasa perintah printer struk) menjadi deretan byte. Hanya perintah dasar yang
 * didukung hampir semua printer thermal 58/80 mm: inisialisasi, rata, tebal, ukuran ganda, baris, kode QR,
 * umpan kertas, dan potong. Teks diubah ke ASCII agar tidak muncul huruf acak di printer berkode halaman lain.
 */
// Angka di kelas ini adalah kode byte perintah ESC/POS baku yang dijelaskan di komentar tiap fungsi;
// memberi nama konstanta untuk tiap byte justru membuat urutannya sulit dicocokkan dengan dokumentasi printer.
@Suppress("MagicNumber")
class PerintahEscPos {
    private val keluaran = ByteArrayOutputStream()

    private fun tulis(vararg b: Int) = b.forEach { keluaran.write(it) }

    /** `ESC @`: kembalikan printer ke keadaan awal. */
    fun inisialisasi() = apply { tulis(ESC, 0x40) }

    /** `ESC a n`. */
    fun rata(rata: Rata) = apply { tulis(ESC, 0x61, rata.kode) }

    /** `ESC E n`. */
    fun tebal(aktif: Boolean) = apply { tulis(ESC, 0x45, if (aktif) 1 else 0) }

    /** `GS ! n`: lebar dan tinggi dua kali lipat, atau normal. */
    fun besar(aktif: Boolean) = apply { tulis(GS, 0x21, if (aktif) UKURAN_GANDA else 0) }

    fun teks(isi: String) = apply { keluaran.write(keAscii(isi).toByteArray(Charsets.US_ASCII)) }

    /** `LF`. */
    fun baris() = apply { tulis(LF) }

    /** `ESC d n`: umpan kertas n baris. */
    fun umpan(jumlahBaris: Int) = apply { tulis(ESC, 0x64, jumlahBaris.coerceIn(0, BYTE_MAKS)) }

    /** `GS V 66 0`: umpan lalu potong sebagian; printer tanpa pisau mengabaikannya. */
    fun potong() = apply { tulis(GS, 0x56, 0x42, 0) }

    /**
     * Kode QR model 2 (`GS ( k`): pilih model, ukuran modul, koreksi galat M, simpan data, lalu cetak.
     * [ukuranModul] 1–16 titik.
     */
    fun kodeQr(data: String, ukuranModul: Int = UKURAN_MODUL_QR) = apply {
        val isi = keAscii(data).toByteArray(Charsets.US_ASCII)
        require(isi.size <= DATA_QR_MAKS) { "Data kode QR terlalu panjang." }
        tulis(GS, 0x28, 0x6B, 4, 0, 0x31, 0x41, 0x32, 0)
        tulis(GS, 0x28, 0x6B, 3, 0, 0x31, 0x43, ukuranModul.coerceIn(1, UKURAN_MODUL_MAKS))
        tulis(GS, 0x28, 0x6B, 3, 0, 0x31, 0x45, KOREKSI_M)
        val panjang = isi.size + 3
        tulis(GS, 0x28, 0x6B, panjang and BYTE_MAKS, panjang shr BIT_PER_BYTE, 0x31, 0x50, 0x30)
        keluaran.write(isi)
        tulis(GS, 0x28, 0x6B, 3, 0, 0x31, 0x51, 0x30)
    }

    fun hasil(): ByteArray = keluaran.toByteArray()

    companion object {
        private const val ESC = 0x1B
        private const val GS = 0x1D
        private const val LF = 0x0A
        private const val UKURAN_GANDA = 0x11
        private const val BYTE_MAKS = 0xFF
        private const val BIT_PER_BYTE = 8
        private const val UKURAN_MODUL_QR = 6
        private const val UKURAN_MODUL_MAKS = 16
        private const val KOREKSI_M = 0x31
        private const val DATA_QR_MAKS = 700

        private val GANTI = mapOf(
            '×' to "x", 'Ø' to "diameter", '–' to "-", '—' to "-", '²' to "2", '·' to "-",
            '’' to "'", '“' to "\"", '”' to "\""
        )

        /**
         * Teks menjadi ASCII yang bisa dicetak: tanda khusus yang umum diganti padanannya, huruf beraksen dilepas
         * aksennya, sisanya menjadi `?`.
         */
        fun keAscii(isi: String): String {
            val ganti = buildString { isi.forEach { append(GANTI[it] ?: it.toString()) } }
            val tanpaAksen = Normalizer.normalize(ganti, Normalizer.Form.NFD).replace(Regex("\\p{Mn}+"), "")
            return tanpaAksen.map { if (it.code in ASCII_CETAK || it == '\n') it else '?' }.joinToString("")
        }

        private val ASCII_CETAK = 0x20..0x7E
    }
}
