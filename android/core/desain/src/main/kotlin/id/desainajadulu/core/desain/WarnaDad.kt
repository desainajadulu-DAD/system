package id.desainajadulu.core.desain

import androidx.compose.material3.ColorScheme
import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Immutable
import androidx.compose.runtime.staticCompositionLocalOf
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color

// Semua nilai berasal dari docs/desain/token-dad.json (penjelasan di docs/desain/sistem-desain.md).
// TokenDadTest memastikan nilainya sama persis. Komponen tidak boleh memakai kode warna langsung.

/** Skema warna Material 3 mode terang. */
val SkemaWarnaTerang: ColorScheme =
    lightColorScheme(
        primary = Color(0xFF784FAF),
        onPrimary = Color(0xFFFFFFFF),
        primaryContainer = Color(0xFFE4DCEF),
        onPrimaryContainer = Color(0xFF422B60),
        secondary = Color(0xFF28AAB1),
        onSecondary = Color(0xFF2D3136),
        secondaryContainer = Color(0xFFD4EEEF),
        onSecondaryContainer = Color(0xFF165E61),
        tertiary = Color(0xFFF29F21),
        onTertiary = Color(0xFF2D3136),
        tertiaryContainer = Color(0xFFFCECD3),
        onTertiaryContainer = Color(0xFF855712),
        error = Color(0xFFB3261E),
        onError = Color(0xFFFFFFFF),
        errorContainer = Color(0xFFF9DEDC),
        onErrorContainer = Color(0xFF410E0B),
        background = Color(0xFFFFFFFF),
        onBackground = Color(0xFF2D3136),
        surface = Color(0xFFFFFFFF),
        onSurface = Color(0xFF2D3136),
        surfaceVariant = Color(0xFFEEEFEF),
        onSurfaceVariant = Color(0xFF5F6367),
        surfaceContainerLowest = Color(0xFFFFFFFF),
        surfaceContainerLow = Color(0xFFF4F1F9),
        surfaceContainer = Color(0xFFEEEFEF),
        surfaceContainerHigh = Color(0xFFE4DCEF),
        surfaceContainerHighest = Color(0xFFD5D6D7),
        inverseSurface = Color(0xFF2D3136),
        inverseOnSurface = Color(0xFFEEEFEF),
        inversePrimary = Color(0xFFC9B9DF),
        outline = Color(0xFF76797C),
        outlineVariant = Color(0xFFABADAF),
        scrim = Color(0xFF000000)
    )

/** Skema warna Material 3 mode gelap: latar arang, warna merek nada 200–300. */
val SkemaWarnaGelap: ColorScheme =
    darkColorScheme(
        primary = Color(0xFFC9B9DF),
        onPrimary = Color(0xFF302046),
        primaryContainer = Color(0xFF54377A),
        onPrimaryContainer = Color(0xFFE4DCEF),
        secondary = Color(0xFF73C8CC),
        onSecondary = Color(0xFF104447),
        secondaryContainer = Color(0xFF165E61),
        onSecondaryContainer = Color(0xFFD4EEEF),
        tertiary = Color(0xFFF7C16F),
        onTertiary = Color(0xFF61400D),
        tertiaryContainer = Color(0xFF855712),
        onTertiaryContainer = Color(0xFFFCECD3),
        error = Color(0xFFF2B8B5),
        onError = Color(0xFF601410),
        errorContainer = Color(0xFF8C1D18),
        onErrorContainer = Color(0xFFF9DEDC),
        background = Color(0xFF121416),
        onBackground = Color(0xFFEEEFEF),
        surface = Color(0xFF191B1E),
        onSurface = Color(0xFFEEEFEF),
        surfaceVariant = Color(0xFF202226),
        onSurfaceVariant = Color(0xFFABADAF),
        surfaceContainerLowest = Color(0xFF121416),
        surfaceContainerLow = Color(0xFF191B1E),
        surfaceContainer = Color(0xFF202226),
        surfaceContainerHigh = Color(0xFF262A2E),
        surfaceContainerHighest = Color(0xFF2D3136),
        inverseSurface = Color(0xFFEEEFEF),
        inverseOnSurface = Color(0xFF2D3136),
        inversePrimary = Color(0xFF784FAF),
        outline = Color(0xFF76797C),
        outlineVariant = Color(0xFF262A2E),
        scrim = Color(0xFF000000)
    )

/** Warna DAD di luar peran Material 3: tautan, latar gradasi, dan kartu kaca. */
@Immutable
data class WarnaTambahanDad(
    val tautan: Color,
    val latarGradasiAwal: Color,
    val latarGradasiAkhir: Color,
    val kacaIsi: Color,
    val kacaGaris: Color
)

val WarnaTambahanTerang =
    WarnaTambahanDad(
        tautan = Color(0xFF1C777C),
        latarGradasiAwal = Color(0xFFF4F1F9),
        latarGradasiAkhir = Color(0xFFEEF8F9),
        kacaIsi = Color(0xB8FFFFFF),
        kacaGaris = Color(0x99FFFFFF)
    )

val WarnaTambahanGelap =
    WarnaTambahanDad(
        tautan = Color(0xFF73C8CC),
        latarGradasiAwal = Color(0xFF121416),
        latarGradasiAkhir = Color(0xFF191B1E),
        kacaIsi = Color(0xB8191B1E),
        kacaGaris = Color(0x14FFFFFF)
    )

/** Warna tambahan sesuai mode tema yang aktif; diisi oleh [TemaDad]. */
val LocalWarnaTambahanDad = staticCompositionLocalOf { WarnaTambahanTerang }

/** Satu kelompok warna chip status pesanan. */
@Immutable
data class WarnaStatus(val latar: Color, val teks: Color, val garis: Color)

/** Warna status pesanan dari docs/desain/arah-visual.md bagian 2, sama di mode terang dan gelap. */
object WarnaStatusDad {
    /** `INQUIRY`, `DIBATALKAN`. */
    val draf = WarnaStatus(Color(0xFFEEEFEF), Color(0xFF2D3136), Color(0xFFABADAF))

    /** `PENAWARAN_TERKIRIM`, `MENUNGGU_DP`, `MENUNGGU_PERSETUJUAN_DESAIN`, `MENUNGGU_PELUNASAN`. */
    val menunggu = WarnaStatus(Color(0xFFFEF7ED), Color(0xFF855712), Color(0xFFF29F21))

    /** `PROSES_DESAIN`, `PRODUKSI`, `QC`. */
    val dikerjakan = WarnaStatus(Color(0xFFEEF8F9), Color(0xFF165E61), Color(0xFF28AAB1))

    /** `PERBAIKAN` dan tanda Terlambat. */
    val bermasalah = WarnaStatus(Color(0xFFFCEBEB), Color(0xFFA32D2D), Color(0xFFE24B4A))

    /** `SIAP_DISERAHKAN`, `SELESAI`. */
    val selesai = WarnaStatus(Color(0xFFEAF3DE), Color(0xFF27500A), Color(0xFF639922))
}

/** Palet operasional aplikasi tim. Palet aplikasi member tetap terpisah. */
internal val SkemaTim = SkemaWarnaTerang.copy(
    primary = Color(0xFF630ED4),
    primaryContainer = Color(0xFFEDE5FF),
    onPrimaryContainer = Color(0xFF260654),
    background = Color(0xFFF6F5FC),
    onBackground = Color(0xFF1A1B22),
    onSurface = Color(0xFF1A1B22),
    onSurfaceVariant = Color(0xFF605B72),
    outlineVariant = Color(0xFFE1DEED),
    surfaceContainerLow = Color(0xFFF5F2FC),
    surfaceContainer = Color(0xFFF1EDF9),
    secondaryContainer = Color(0xFFEAE1FF),
    onSecondaryContainer = Color(0xFF481995)
)

/** Warna aksi dari ekspor Google Stitch DAD Tim. */
val GradasiTim = Brush.linearGradient(listOf(Color(0xFF7C3AED), Color(0xFF5B21B6)))
