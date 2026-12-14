package id.desainajadulu.core.umum

import java.net.URI
import java.net.URISyntaxException
import java.net.URLDecoder
import kotlin.math.abs
import kotlin.math.roundToLong

/**
 * Membaca titik lokasi (lintang, bujur) dari tautan Google Maps yang ditempel staf (PLG-01, TASK-025b).
 *
 * Salinan aturan `server/src/umum/titik-maps.ts` untuk pratinjau di HP; server tetap yang menghitung titik
 * yang disimpan. Tidak ada panggilan jaringan: tautan pendek tidak dibuka, jadi staf diminta menempel tautan
 * lengkap bila ingin titiknya tersimpan.
 */

/** Titik lokasi dalam derajat. */
data class Titik(val lintang: Double, val bujur: Double)

enum class AlasanTanpaTitik {
    /** Teks bukan alamat web http/https. */
    BUKAN_TAUTAN,

    /** Alamat web, tetapi bukan Google Maps (termasuk situs yang meniru namanya). */
    BUKAN_GOOGLE_MAPS,

    /** Tautan pendek yang baru berisi titik setelah dibuka di browser. */
    TAUTAN_PENDEK,

    /** Tautan Google Maps tanpa koordinat yang bisa dibaca. */
    TITIK_TIDAK_ADA
}

sealed interface HasilTitikMaps {
    data class Ada(val titik: Titik) : HasilTitikMaps

    data class TanpaTitik(val alasan: AlasanTanpaTitik) : HasilTitikMaps
}

/** Enam angka desimal ≈ 11 cm, lebih dari cukup untuk alamat pemasangan. */
private const val FAKTOR_DESIMAL = 1_000_000.0
private const val BATAS_LINTANG = 90.0
private const val BATAS_BUJUR = 180.0
private const val ANGKA = """(-?\d{1,3}(?:\.\d+)?)"""
private val POLA_PIN = Regex("""!3d$ANGKA!4d$ANGKA""")
private val POLA_PUSAT = Regex("""@$ANGKA,$ANGKA""")
private val POLA_PASANGAN = Regex("""^\s*$ANGKA\s*,\s*$ANGKA\s*$""")
private val POLA_GOOGLE = Regex("""^(?:[a-z0-9-]+\.)*google\.(?:com|[a-z]{2}|com\.[a-z]{2}|co\.[a-z]{2})$""")
private val POLA_SKEMA = Regex("""^[a-z][a-z0-9+.-]*:""", RegexOption.IGNORE_CASE)
private val PARAMETER_TITIK = listOf("q", "query", "ll", "center", "destination")

private fun bulatkan(n: Double): Double = (n * FAKTOR_DESIMAL).roundToLong() / FAKTOR_DESIMAL

private fun titikSah(cocok: MatchResult): Titik? {
    // Pola hanya menerima angka desimal biasa, jadi hasil konversinya selalu bilangan terhingga.
    val lintang = cocok.groupValues[1].toDoubleOrNull()
    val bujur = cocok.groupValues[2].toDoubleOrNull()
    if (lintang == null || bujur == null) return null
    return Titik(bulatkan(lintang), bulatkan(bujur)).takeIf {
        abs(lintang) <= BATAS_LINTANG && abs(bujur) <= BATAS_BUJUR
    }
}

private fun bacaUrl(teks: String): URI? {
    val bersih = teks.trim()
    if (bersih.isEmpty() || bersih.any { it.isWhitespace() }) return null
    val dengan = if (POLA_SKEMA.containsMatchIn(bersih)) bersih else "https://$bersih"
    return try {
        URI(dengan).takeIf { (it.scheme == "https" || it.scheme == "http") && !it.host.isNullOrEmpty() }
    } catch (_: URISyntaxException) {
        null
    }
}

private fun parameter(url: URI): Map<String, String> = url.rawQuery.orEmpty()
    .split('&')
    .filter { it.isNotEmpty() }
    .associate { bagian ->
        val nama = bagian.substringBefore('=')
        val nilai = bagian.substringAfter('=', "")
        URLDecoder.decode(nama, Charsets.UTF_8) to URLDecoder.decode(nilai, Charsets.UTF_8)
    }

private fun tautanPendek(host: String, jalur: String): Boolean =
    host == "maps.app.goo.gl" || (host == "goo.gl" && jalur.startsWith("/maps"))

private fun halamanGoogleMaps(host: String, jalur: String): Boolean =
    POLA_GOOGLE.matches(host) && (host.startsWith("maps.") || jalur == "/maps" || jalur.startsWith("/maps/"))

/** Pin tempat lebih tepat daripada pusat tampilan peta, jadi dibaca lebih dulu; lalu parameter alamat. */
private fun cariTitik(jalur: String, kueri: Map<String, String>): HasilTitikMaps {
    val cocok = POLA_PIN.find(jalur)
        ?: POLA_PUSAT.find(jalur)
        ?: PARAMETER_TITIK.firstNotNullOfOrNull { nama -> kueri[nama]?.let { POLA_PASANGAN.find(it) } }
    val titik = cocok?.let(::titikSah)
    return titik?.let { HasilTitikMaps.Ada(it) } ?: HasilTitikMaps.TanpaTitik(AlasanTanpaTitik.TITIK_TIDAK_ADA)
}

fun bacaTitikMaps(tautan: String): HasilTitikMaps {
    val url = bacaUrl(tautan)
    val host = url?.host?.lowercase().orEmpty()
    val jalur = url?.path.orEmpty()
    return when {
        url == null -> HasilTitikMaps.TanpaTitik(AlasanTanpaTitik.BUKAN_TAUTAN)
        tautanPendek(host, jalur) -> HasilTitikMaps.TanpaTitik(AlasanTanpaTitik.TAUTAN_PENDEK)
        !halamanGoogleMaps(host, jalur) -> HasilTitikMaps.TanpaTitik(AlasanTanpaTitik.BUKAN_GOOGLE_MAPS)
        else -> cariTitik(jalur, parameter(url))
    }
}

/** Tautan yang boleh disimpan: dari Google Maps, walaupun titiknya belum terbaca (tautan pendek). */
fun tautanMapsBolehDisimpan(tautan: String): Boolean = when (val hasil = bacaTitikMaps(tautan)) {
    is HasilTitikMaps.Ada -> true
    is HasilTitikMaps.TanpaTitik ->
        hasil.alasan == AlasanTanpaTitik.TAUTAN_PENDEK || hasil.alasan == AlasanTanpaTitik.TITIK_TIDAK_ADA
}

/** Tautan untuk membuka titik di Google Maps (tombol "Buka di Google Maps"). */
fun tautanBukaTitik(titik: Titik): String =
    "https://www.google.com/maps/search/?api=1&query=${angka(titik.lintang)}%2C${angka(titik.bujur)}"

/** `3.0` ditulis `3`, sama dengan `String(3)` di server. */
private fun angka(n: Double): String = if (n == n.toLong().toDouble()) n.toLong().toString() else n.toString()
