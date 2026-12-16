package id.desainajadulu.fitur.absensi.layar

import id.desainajadulu.core.umum.LocaleIndonesia
import id.desainajadulu.core.umum.ZonaWib
import java.time.LocalDate
import java.time.LocalTime
import java.time.OffsetDateTime
import java.time.YearMonth
import java.time.format.DateTimeFormatter
import java.time.format.DateTimeParseException

private val FORMAT_TANGGAL_PANJANG = DateTimeFormatter.ofPattern("EEEE, d MMMM yyyy", LocaleIndonesia)
private val FORMAT_TANGGAL_PENDEK = DateTimeFormatter.ofPattern("EEEE, d MMM yyyy", LocaleIndonesia)
private val FORMAT_JAM = DateTimeFormatter.ofPattern("HH.mm", LocaleIndonesia)
private val FORMAT_BULAN = DateTimeFormatter.ofPattern("MMMM yyyy", LocaleIndonesia)

/** "2026-12-15" → "Selasa, 15 Desember 2026". Hari dihitung dari tanggal, tidak diambil dari teks lain. */
internal fun tanggalPanjang(iso: String): String = bacaTanggal(iso)?.format(FORMAT_TANGGAL_PANJANG) ?: iso

/** "2026-12-15" → "Selasa, 15 Des 2026". */
internal fun tanggalPendek(iso: String): String = bacaTanggal(iso)?.format(FORMAT_TANGGAL_PENDEK) ?: iso

/** Waktu ISO dengan zona → jam WIB "07.58"; jam tanpa zona ("07:58") dianggap sudah WIB. */
internal fun jamWib(iso: String): String = try {
    OffsetDateTime.parse(iso).atZoneSameInstant(ZonaWib).format(FORMAT_JAM)
} catch (_: DateTimeParseException) {
    jamKerja(iso)
}

/** Jam kerja "08:00" → "08.00". */
internal fun jamKerja(teks: String): String = try {
    LocalTime.parse(teks).format(FORMAT_JAM)
} catch (_: DateTimeParseException) {
    teks
}

/** Desember 2026. */
internal fun namaBulan(bulan: YearMonth): String = bulan.format(FORMAT_BULAN)

private fun bacaTanggal(iso: String): LocalDate? = try {
    LocalDate.parse(iso)
} catch (_: DateTimeParseException) {
    null
}
