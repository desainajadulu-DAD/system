package id.desainajadulu.core.desain

import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Shapes
import androidx.compose.material3.Typography
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.Font
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.TextUnit
import androidx.compose.ui.unit.sp

// Ukuran dalam sp agar mengikuti pengaturan ukuran huruf HP. Semua gaya memakai angka sama lebar (tnum).

/**
 * Plus Jakarta Sans (SIL Open Font License 1.1, lisensi di `core/desain/lisensi/`).
 * Hanya tiga ketebalan yang dipakai: 400, 500, 600.
 */
val KeluargaHurufDad =
    FontFamily(
        Font(R.font.plus_jakarta_sans_regular, FontWeight(400)),
        Font(R.font.plus_jakarta_sans_medium, FontWeight(500)),
        Font(R.font.plus_jakarta_sans_semibold, FontWeight(600))
    )

private fun gaya(ukuran: TextUnit, tebal: Int, tinggiBaris: TextUnit) = TextStyle(
    fontFamily = KeluargaHurufDad,
    fontSize = ukuran,
    fontWeight = FontWeight(tebal),
    lineHeight = tinggiBaris,
    fontFeatureSettings = "tnum"
)

/** Omzet, total. */
private val AngkaPenting = gaya(28.sp, 600, 40.sp)

/** Judul layar. */
private val JudulLayar = gaya(22.sp, 600, 32.sp)

/** Tombol dan label. */
private val Label = gaya(16.sp, 500, 24.sp)

/** Label pendek dan chip. */
private val LabelKecil = gaya(14.sp, 500, 21.sp)

/** Isi utama. */
private val Isi = gaya(16.sp, 400, 24.sp)

/** Keterangan. */
private val Keterangan = gaya(14.sp, 400, 21.sp)

/** Tipografi Material 3 DAD: hanya ketebalan 400, 500, 600 dan ukuran minimal 14. */
val TipografiDad =
    Typography(
        displayLarge = AngkaPenting,
        displayMedium = AngkaPenting,
        displaySmall = AngkaPenting,
        headlineLarge = AngkaPenting,
        headlineMedium = AngkaPenting,
        headlineSmall = JudulLayar,
        titleLarge = JudulLayar,
        titleMedium = Label,
        titleSmall = LabelKecil,
        bodyLarge = Isi,
        bodyMedium = Keterangan,
        bodySmall = Keterangan,
        labelLarge = Label,
        labelMedium = LabelKecil,
        labelSmall = LabelKecil
    )

/** Bentuk Material 3 DAD dari token sudut. */
val BentukDad =
    Shapes(
        extraSmall = RoundedCornerShape(TokenDad.Sudut.kecil),
        small = RoundedCornerShape(TokenDad.Sudut.kecil),
        medium = RoundedCornerShape(TokenDad.Sudut.sedang),
        large = RoundedCornerShape(TokenDad.Sudut.besar),
        extraLarge = RoundedCornerShape(TokenDad.Sudut.ekstraBesar)
    )
