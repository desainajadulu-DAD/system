package id.desainajadulu.core.desain.komponen

import androidx.compose.foundation.interaction.FocusInteraction
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.interaction.PressInteraction
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ColumnScope
import androidx.compose.foundation.layout.padding
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.remember
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import id.desainajadulu.core.desain.TemaDad
import id.desainajadulu.core.desain.TokenDad

// Pembantu pratinjau (preview) Android Studio. Setiap berkas komponen punya pratinjau terang dan gelap
// yang memperlihatkan semua keadaan relevan dengan label namanya.

/** Latar pratinjau: tema DAD dan susunan kolom berjarak. Mode gelap mengikuti `uiMode` pratinjau. */
@Composable
internal fun LatarPratinjau(isi: @Composable ColumnScope.() -> Unit) {
    TemaDad {
        Surface(color = MaterialTheme.colorScheme.background) {
            Column(
                modifier = Modifier.padding(TokenDad.Jarak.j4),
                verticalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j3),
                content = isi
            )
        }
    }
}

/** Satu keadaan di pratinjau beserta labelnya. */
@Composable
internal fun KeadaanPratinjau(keadaan: KeadaanKomponen, isi: @Composable () -> Unit) {
    Column(verticalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j1)) {
        Text(
            text = keadaan.name,
            style = MaterialTheme.typography.labelSmall,
            color = MaterialTheme.colorScheme.onSurfaceVariant
        )
        isi()
    }
}

/** Sumber interaksi yang langsung dalam keadaan ditekan, agar keadaan Ditekan terlihat di pratinjau. */
@Composable
internal fun interaksiDitekanPratinjau(): MutableInteractionSource {
    val sumber = remember { MutableInteractionSource() }
    LaunchedEffect(sumber) { sumber.emit(PressInteraction.Press(Offset.Zero)) }
    return sumber
}

/** Sumber interaksi yang langsung dalam keadaan fokus, agar keadaan Fokus terlihat di pratinjau. */
@Composable
internal fun interaksiFokusPratinjau(): MutableInteractionSource {
    val sumber = remember { MutableInteractionSource() }
    LaunchedEffect(sumber) { sumber.emit(FocusInteraction.Focus()) }
    return sumber
}
