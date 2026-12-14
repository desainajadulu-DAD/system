package id.desainajadulu.core.desain

import androidx.compose.foundation.isSystemInDarkTheme
import androidx.compose.material3.MaterialTheme
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider

/**
 * Tema dasar semua aplikasi Android DAD (sistem desain TASK-005, `docs/desain/sistem-desain.md`).
 * Mode gelap mengikuti pengaturan HP kecuali [gelap] diisi.
 */
@Composable
fun TemaDad(gelap: Boolean = isSystemInDarkTheme(), internalTim: Boolean = false, isi: @Composable () -> Unit) {
    CompositionLocalProvider(LocalWarnaTambahanDad provides if (gelap) WarnaTambahanGelap else WarnaTambahanTerang) {
        MaterialTheme(
            colorScheme = when {
                gelap -> SkemaWarnaGelap
                internalTim -> SkemaTim
                else -> SkemaWarnaTerang
            },
            typography = TipografiDad,
            shapes = BentukDad,
            content = isi
        )
    }
}
