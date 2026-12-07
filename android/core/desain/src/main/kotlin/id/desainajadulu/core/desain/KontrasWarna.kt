package id.desainajadulu.core.desain

import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.toArgb
import kotlin.math.max
import kotlin.math.min
import kotlin.math.pow

private const val BATAS_LINEAR = 0.03928
private const val PEMBAGI_LINEAR = 12.92
private const val GESER_GAMMA = 0.055
private const val PEMBAGI_GAMMA = 1.055
private const val PANGKAT_GAMMA = 2.4
private const val BOBOT_MERAH = 0.2126
private const val BOBOT_HIJAU = 0.7152
private const val BOBOT_BIRU = 0.0722
private const val TAMBAHAN_KONTRAS = 0.05
private const val MAKS_KANAL = 255.0
private const val TOPENG_KANAL = 0xFF
private const val GESER_MERAH = 16
private const val GESER_HIJAU = 8
private const val GESER_BIRU = 0

/** Luminans relatif menurut rumus WCAG 2.x. Keburaman diabaikan; campur dulu dengan latar bila perlu. */
fun luminansRelatif(warna: Color): Double {
    val argb = warna.toArgb()
    fun kanal(geser: Int): Double {
        val nilai = ((argb shr geser) and TOPENG_KANAL) / MAKS_KANAL
        return if (nilai <= BATAS_LINEAR) {
            nilai / PEMBAGI_LINEAR
        } else {
            ((nilai + GESER_GAMMA) / PEMBAGI_GAMMA).pow(PANGKAT_GAMMA)
        }
    }
    return BOBOT_MERAH * kanal(GESER_MERAH) + BOBOT_HIJAU * kanal(GESER_HIJAU) + BOBOT_BIRU * kanal(GESER_BIRU)
}

/** Rasio kontras WCAG antara dua warna padat (1 sampai 21). Teks biasa wajib minimal 4,5. */
fun rasioKontras(a: Color, b: Color): Double {
    val la = luminansRelatif(a)
    val lb = luminansRelatif(b)
    return (max(la, lb) + TAMBAHAN_KONTRAS) / (min(la, lb) + TAMBAHAN_KONTRAS)
}
