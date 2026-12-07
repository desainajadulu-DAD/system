package id.desainajadulu.core.desain

import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Color

// Warna nada 500 dari docs/desain/arah-visual.md (warna asli logo DAD).
// Palet lengkap, huruf, dan mode gelap menyusul di TASK-005 (sistem desain).
private val Ungu500 = Color(0xFF784FAF)
private val Ungu50 = Color(0xFFF4F1F9)
private val Teal500 = Color(0xFF28AAB1)
private val Oranye500 = Color(0xFFF29F21)
private val Arang500 = Color(0xFF2D3136)
private val Putih = Color(0xFFFFFFFF)

private val SkemaWarnaTerang =
    lightColorScheme(
        primary = Ungu500,
        onPrimary = Putih,
        primaryContainer = Ungu50,
        onPrimaryContainer = Arang500,
        secondary = Teal500,
        onSecondary = Arang500,
        tertiary = Oranye500,
        onTertiary = Arang500,
        background = Putih,
        onBackground = Arang500,
        surface = Putih,
        onSurface = Arang500
    )

/** Tema dasar semua aplikasi Android DAD. */
@Composable
fun TemaDad(isi: @Composable () -> Unit) {
    MaterialTheme(colorScheme = SkemaWarnaTerang, content = isi)
}
