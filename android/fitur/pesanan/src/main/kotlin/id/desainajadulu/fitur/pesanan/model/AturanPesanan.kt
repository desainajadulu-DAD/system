package id.desainajadulu.fitur.pesanan.model

import id.desainajadulu.core.data.pesanan.RiwayatStatus
import id.desainajadulu.core.desain.komponen.StatusPesanan
import id.desainajadulu.core.umum.LocaleIndonesia
import id.desainajadulu.core.umum.ZonaWib
import java.time.LocalDate
import java.time.OffsetDateTime
import java.time.format.DateTimeFormatter
import java.time.format.DateTimeParseException

/**
 * Aturan tampilan pesanan tanpa Compose, agar bisa dites sebagai fungsi biasa (TASK-040).
 * Data uang, status, dan tanda terlambat datang dari server; berkas ini hanya menyusun tampilannya.
 */

/** Status dari kode server, atau `null` bila kodenya belum dikenal versi aplikasi ini. */
fun statusDariKode(kode: String): StatusPesanan? = StatusPesanan.entries.firstOrNull { it.name == kode }

private val formatTanggalPendek: DateTimeFormatter = DateTimeFormatter.ofPattern("d MMM", LocaleIndonesia)
private val formatTanggalPanjang: DateTimeFormatter = DateTimeFormatter.ofPattern("d MMM yyyy", LocaleIndonesia)
private val formatWaktuRiwayat: DateTimeFormatter =
    DateTimeFormatter.ofPattern("d MMM, HH.mm", LocaleIndonesia).withZone(ZonaWib)

/** Titik singkatan setelah huruf, misalnya "Des." dari sebagian versi Java. Titik jam ("15.10") tidak tersentuh. */
private val titikSingkatan = Regex("""(?<=\p{L})\.""")

/** Nama bulan singkat bahasa Indonesia tanpa titik: "Des", bukan "Des.". */
private fun rapikan(teks: String): String = teks.replace(titikSingkatan, "")

/** `2026-12-18` menjadi `18 Des`. Teks yang bukan tanggal dikembalikan apa adanya. */
fun tanggalPendek(iso: String): String = try {
    rapikan(LocalDate.parse(iso).format(formatTanggalPendek))
} catch (_: DateTimeParseException) {
    iso
}

/** `2026-12-18` menjadi `18 Des 2026`. */
fun tanggalPanjang(iso: String): String = try {
    rapikan(LocalDate.parse(iso).format(formatTanggalPanjang))
} catch (_: DateTimeParseException) {
    iso
}

/** Waktu server (ISO dengan zona) menjadi `13 Des, 15.10` dalam WIB. */
fun waktuRiwayat(iso: String): String = try {
    rapikan(formatWaktuRiwayat.format(OffsetDateTime.parse(iso)))
} catch (_: DateTimeParseException) {
    iso
}

/**
 * Garis waktu ditampilkan terbaru di atas; server mengirimnya urut lama ke baru. Diurutkan menurut waktunya,
 * bukan teksnya, karena zona waktu bisa ditulis berbeda (`Z` atau `+07:00`).
 */
fun garisWaktu(riwayat: List<RiwayatStatus>): List<RiwayatStatus> = riwayat.withIndex()
    .sortedWith(
        compareByDescending<IndexedValue<RiwayatStatus>> {
            waktu(it.value.pada)
        }.thenByDescending { it.index }
    )
    .map { it.value }

private fun waktu(iso: String) = try {
    OffsetDateTime.parse(iso).toInstant()
} catch (_: DateTimeParseException) {
    null
}
