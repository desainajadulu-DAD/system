package id.desainajadulu.fitur.pembayaran.model

import id.desainajadulu.core.umum.LocaleIndonesia
import id.desainajadulu.core.umum.ZonaWib
import java.time.LocalDate
import java.time.OffsetDateTime
import java.time.format.DateTimeFormatter
import java.time.format.DateTimeParseException

private val formatTanggal: DateTimeFormatter = DateTimeFormatter.ofPattern("d MMM yyyy", LocaleIndonesia)
private val formatWaktu: DateTimeFormatter =
    DateTimeFormatter.ofPattern("d MMM yyyy, HH.mm", LocaleIndonesia).withZone(ZonaWib)

/** Titik singkatan setelah huruf ("Des.") dibuang; titik jam ("15.10") tidak tersentuh. */
private val titikSingkatan = Regex("""(?<=\p{L})\.""")

private fun rapikan(teks: String) = teks.replace(titikSingkatan, "")

/** `2026-12-13` menjadi `13 Des 2026`. Teks yang bukan tanggal dikembalikan apa adanya. */
fun tanggalBayar(iso: String): String = try {
    tanggalBayar(LocalDate.parse(iso))
} catch (_: DateTimeParseException) {
    iso
}

fun tanggalBayar(tanggal: LocalDate): String = rapikan(tanggal.format(formatTanggal))

/** Waktu server (ISO dengan zona) menjadi `13 Des 2026, 15.10` WIB. */
fun waktuBayar(iso: String): String = try {
    rapikan(formatWaktu.format(OffsetDateTime.parse(iso)))
} catch (_: DateTimeParseException) {
    iso
}

/** Ukuran berkas untuk dibaca orang: `240 KB`, `1,2 MB`. */
fun ukuranBerkas(byte: Long): String = when {
    byte < KB -> "$byte B"
    byte < KB * KB -> "${byte / KB} KB"
    else -> String.format(LocaleIndonesia, "%.1f MB", byte.toDouble() / (KB * KB))
}

private const val KB = 1024L
