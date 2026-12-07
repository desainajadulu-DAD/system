package id.desainajadulu.core.umum

import java.time.Instant
import java.time.ZoneId
import java.time.format.DateTimeFormatter
import java.util.Locale

/** Locale Indonesia untuk nama bulan dan hari. */
val LocaleIndonesia: Locale = Locale.forLanguageTag("id-ID")

/** Zona waktu operasional DAD: Waktu Indonesia Barat (UTC+7). */
val ZonaWib: ZoneId = ZoneId.of("Asia/Jakarta")

private val formatTanggalPanjang: DateTimeFormatter =
    DateTimeFormatter.ofPattern("d MMMM yyyy", LocaleIndonesia).withZone(ZonaWib)

// Jam ditulis dengan titik (14.05) sesuai kaidah penulisan waktu bahasa Indonesia.
private val formatTanggalDenganJam: DateTimeFormatter =
    DateTimeFormatter.ofPattern("d MMMM yyyy, HH.mm 'WIB'", LocaleIndonesia).withZone(ZonaWib)

/** Contoh: `7 Desember 2026`. Selalu dihitung dalam WIB, apa pun zona waktu perangkat. */
fun formatTanggal(waktu: Instant): String = formatTanggalPanjang.format(waktu)

/** Contoh: `7 Desember 2026, 14.05 WIB`. */
fun formatTanggalJam(waktu: Instant): String = formatTanggalDenganJam.format(waktu)
