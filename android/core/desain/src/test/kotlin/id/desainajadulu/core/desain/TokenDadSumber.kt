package id.desainajadulu.core.desain

import androidx.compose.material3.ColorScheme
import androidx.compose.ui.graphics.Color
import java.io.File

/**
 * Membaca sumber tunggal token `docs/desain/token-dad.json` (TASK-005).
 * Tes unit Gradle berjalan dari folder modul `android/core/desain`, jadi akar repositori tiga tingkat di atasnya.
 */
object TokenDadSumber {
    private val berkas = File("../../../docs/desain/token-dad.json")

    val semua: Map<String, String> by lazy {
        require(berkas.exists()) { "Berkas token tidak ditemukan: ${berkas.absolutePath}" }
        Regex(""""([^"]+)"\s*:\s*"([^"]*)"""")
            .findAll(berkas.readText())
            .map { it.groupValues[1] to it.groupValues[2] }
            .filterNot { it.first.startsWith("$") }
            .toMap()
    }

    fun nilai(kunci: String): String = semua[kunci] ?: error("Token $kunci tidak ada di token-dad.json")

    fun angka(kunci: String): Int = nilai(kunci).toInt()

    /** `#RRGGBB` atau `#AARRGGBB` menjadi [Color]. */
    fun warna(kunci: String): Color = keWarna(nilai(kunci))

    fun keWarna(hex: String): Color {
        val tanpaPagar = hex.removePrefix("#")
        val argb = if (tanpaPagar.length == 6) "FF$tanpaPagar" else tanpaPagar
        return Color(argb.toLong(16))
    }

    /** Nama peran warna Material 3 di token, misalnya `primary` dan `onPrimary`, untuk satu mode. */
    fun peranMode(mode: String): List<String> = semua.keys
        .filter { it.startsWith("warna.$mode.") }
        .map { it.removePrefix("warna.$mode.") }
        .filter { it in PERAN_MATERIAL }

    val PERAN_MATERIAL = setOf(
        "primary", "onPrimary", "primaryContainer", "onPrimaryContainer",
        "secondary", "onSecondary", "secondaryContainer", "onSecondaryContainer",
        "tertiary", "onTertiary", "tertiaryContainer", "onTertiaryContainer",
        "error", "onError", "errorContainer", "onErrorContainer",
        "background", "onBackground", "surface", "onSurface", "surfaceVariant", "onSurfaceVariant",
        "surfaceContainerLowest", "surfaceContainerLow", "surfaceContainer",
        "surfaceContainerHigh", "surfaceContainerHighest",
        "inverseSurface", "inverseOnSurface", "inversePrimary", "outline", "outlineVariant", "scrim"
    )
}

/** Mengambil warna peran Material 3 berdasarkan namanya di token. */
@Suppress("CyclomaticComplexMethod")
fun ColorScheme.peran(nama: String): Color = when (nama) {
    "primary" -> primary
    "onPrimary" -> onPrimary
    "primaryContainer" -> primaryContainer
    "onPrimaryContainer" -> onPrimaryContainer
    "secondary" -> secondary
    "onSecondary" -> onSecondary
    "secondaryContainer" -> secondaryContainer
    "onSecondaryContainer" -> onSecondaryContainer
    "tertiary" -> tertiary
    "onTertiary" -> onTertiary
    "tertiaryContainer" -> tertiaryContainer
    "onTertiaryContainer" -> onTertiaryContainer
    "error" -> error
    "onError" -> onError
    "errorContainer" -> errorContainer
    "onErrorContainer" -> onErrorContainer
    "background" -> background
    "onBackground" -> onBackground
    "surface" -> surface
    "onSurface" -> onSurface
    "surfaceVariant" -> surfaceVariant
    "onSurfaceVariant" -> onSurfaceVariant
    "surfaceContainerLowest" -> surfaceContainerLowest
    "surfaceContainerLow" -> surfaceContainerLow
    "surfaceContainer" -> surfaceContainer
    "surfaceContainerHigh" -> surfaceContainerHigh
    "surfaceContainerHighest" -> surfaceContainerHighest
    "inverseSurface" -> inverseSurface
    "inverseOnSurface" -> inverseOnSurface
    "inversePrimary" -> inversePrimary
    "outline" -> outline
    "outlineVariant" -> outlineVariant
    "scrim" -> scrim
    else -> error("Peran warna $nama tidak dikenal")
}
