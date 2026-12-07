package id.desainajadulu.core.desain.komponen

import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.text.input.InputTransformation
import androidx.compose.foundation.text.input.OutputTransformation
import androidx.compose.foundation.text.input.TextFieldBuffer
import androidx.compose.foundation.text.input.insert
import androidx.compose.ui.text.input.KeyboardType

/** Hasil membaca ketikan atau tempelan di kolom rupiah. */
sealed interface MasukanRupiah {
    /** Masukan sah; `null` berarti kolom dikosongkan. */
    data class Diterima(val nilai: Long?) : MasukanRupiah

    /** Masukan bukan bilangan bulat rupiah; nilai lama dipertahankan. */
    data object Ditolak : MasukanRupiah
}

/**
 * Format dan pembacaan rupiah. Uang selalu bilangan bulat rupiah dalam `Long` (CLAUDE.md bagian 6),
 * tidak pernah pecahan.
 */
object FormatRupiah {
    /** Batas digit masukan: 999 triliun, jauh di bawah batas `Long` sehingga tidak bisa meluap. */
    const val DIGIT_MAKSIMAL = 15

    private const val AWALAN = "Rp"
    private const val PEMISAH_RIBUAN = '.'
    private const val PANJANG_KELOMPOK = 3

    /** `1250000` menjadi `1.250.000`. */
    fun ribuan(nilai: Long): String {
        val angka = nilai.toString().removePrefix("-")
        val tanda = if (nilai < 0) "-" else ""
        return tanda + sisipkanPemisah(angka)
    }

    /** `1250000` menjadi `Rp 1.250.000`. */
    fun teks(nilai: Long): String = "$AWALAN ${ribuan(nilai)}"

    /**
     * Membaca ketikan atau tempelan. Awalan `Rp`, spasi, dan titik ribuan dibuang.
     * Koma (pecahan), huruf, tanda minus, atau lebih dari [DIGIT_MAKSIMAL] digit ditolak.
     */
    fun baca(masukan: String): MasukanRupiah {
        val bersih =
            masukan
                .trim()
                .removePrefix(AWALAN)
                .removePrefix(AWALAN.lowercase())
                .filterNot { it.isWhitespace() || it == PEMISAH_RIBUAN }
        val angka = bersih.trimStart('0').ifEmpty { if (bersih.isEmpty()) "" else "0" }
        return when {
            bersih.isEmpty() -> MasukanRupiah.Diterima(null)
            !bersih.all { it in '0'..'9' } -> MasukanRupiah.Ditolak
            angka.length > DIGIT_MAKSIMAL -> MasukanRupiah.Ditolak
            else -> MasukanRupiah.Diterima(angka.toLong())
        }
    }

    private fun sisipkanPemisah(angka: String): String = buildString {
        angka.forEachIndexed { i, c ->
            if (i > 0 && (angka.length - i) % PANJANG_KELOMPOK == 0) append(PEMISAH_RIBUAN)
            append(c)
        }
    }
}

/**
 * Saringan ketikan kolom rupiah: masukan yang bukan bilangan bulat dibatalkan, tempelan berformat dirapikan
 * menjadi angka saja. Isi kolom karena itu selalu angka tanpa pemisah.
 */
internal object SaringanRupiah : InputTransformation {
    override val keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number)

    override fun TextFieldBuffer.transformInput() {
        when (val hasil = FormatRupiah.baca(asCharSequence().toString())) {
            MasukanRupiah.Ditolak -> revertAllChanges()
            is MasukanRupiah.Diterima -> {
                val angka = hasil.nilai?.toString().orEmpty()
                if (angka != asCharSequence().toString()) replace(0, length, angka)
            }
        }
    }
}

/** Menampilkan titik ribuan tanpa mengubah isi kolom; posisi kursor diurus oleh Compose. */
internal object TampilanRibuan : OutputTransformation {
    private const val PANJANG_KELOMPOK = 3

    override fun TextFieldBuffer.transformOutput() {
        // Disisipkan dari belakang agar posisi angka di depannya tidak bergeser.
        var posisi = length - PANJANG_KELOMPOK
        while (posisi > 0) {
            insert(posisi, ".")
            posisi -= PANJANG_KELOMPOK
        }
    }
}
