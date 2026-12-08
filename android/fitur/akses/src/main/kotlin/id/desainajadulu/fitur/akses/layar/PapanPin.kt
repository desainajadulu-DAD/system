package id.desainajadulu.fitur.akses.layar

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.painter.Painter
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.unit.dp
import id.desainajadulu.core.desain.TokenDad
import id.desainajadulu.fitur.akses.R
import id.desainajadulu.fitur.akses.keamanan.HashPin

private val UKURAN_TOMBOL_ANGKA = 72.dp
private val UKURAN_TITIK_PIN = 14.dp

/**
 * Papan PIN: enam titik penanda dan tombol angka besar (area sentuh 72 dp). Setiap tekanan mengirim isi PIN
 * baru lewat [onUbah]; pemanggil yang memutuskan apa yang terjadi saat enam angka terisi. Bila [onBiometrik]
 * diisi, tombol sidik jari muncul di pojok kiri bawah papan seperti layar kunci HP.
 */
@Composable
internal fun PapanPin(
    pin: String,
    onUbah: (String) -> Unit,
    aktif: Boolean,
    modifier: Modifier = Modifier,
    onBiometrik: (() -> Unit)? = null
) {
    val tambah: (String) -> Unit = { angka -> if (pin.length < HashPin.PANJANG_PIN) onUbah(pin + angka) }
    Column(
        modifier = modifier.fillMaxWidth(),
        horizontalAlignment = Alignment.CenterHorizontally,
        verticalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j3)
    ) {
        PenandaPin(pin.length, Modifier.padding(bottom = TokenDad.Jarak.j4))
        listOf(listOf("1", "2", "3"), listOf("4", "5", "6"), listOf("7", "8", "9")).forEach { baris ->
            Row(horizontalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j5)) {
                baris.forEach { angka -> TombolAngka(angka, aktif) { tambah(angka) } }
            }
        }
        Row(horizontalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j5)) {
            if (onBiometrik == null) {
                Box(Modifier.size(UKURAN_TOMBOL_ANGKA))
            } else {
                TombolIkonPin(
                    ikon = painterResource(R.drawable.akses_ikon_sidik_jari),
                    deskripsi = stringResource(R.string.akses_buka_biometrik),
                    aktif = aktif,
                    warnaIkon = MaterialTheme.colorScheme.primary,
                    onKlik = onBiometrik
                )
            }
            TombolAngka("0", aktif) { tambah("0") }
            TombolIkonPin(
                ikon = painterResource(R.drawable.akses_ikon_hapus_angka),
                deskripsi = stringResource(R.string.akses_hapus_angka),
                aktif = aktif && pin.isNotEmpty(),
                warnaIkon = MaterialTheme.colorScheme.onSurface,
                onKlik = { onUbah(pin.dropLast(1)) }
            )
        }
    }
}

@Composable
private fun PenandaPin(terisi: Int, modifier: Modifier = Modifier) {
    val label = stringResource(R.string.akses_pin_terisi, terisi)
    Row(
        modifier = modifier.clearAndSetSemantics { contentDescription = label },
        horizontalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j3)
    ) {
        repeat(HashPin.PANJANG_PIN) { i ->
            val warna = MaterialTheme.colorScheme.onSurface
            val titik = Modifier.size(UKURAN_TITIK_PIN).border(2.dp, warna, CircleShape)
            Box(if (i < terisi) titik.background(warna, CircleShape) else titik)
        }
    }
}

@Composable
private fun TombolAngka(angka: String, aktif: Boolean, onKlik: () -> Unit) {
    Surface(
        onClick = onKlik,
        enabled = aktif,
        modifier = Modifier.size(UKURAN_TOMBOL_ANGKA),
        shape = CircleShape,
        color = MaterialTheme.colorScheme.surfaceContainer
    ) {
        Box(contentAlignment = Alignment.Center) {
            Text(angka, style = MaterialTheme.typography.headlineSmall, color = MaterialTheme.colorScheme.onSurface)
        }
    }
}

@Composable
private fun TombolIkonPin(ikon: Painter, deskripsi: String, aktif: Boolean, warnaIkon: Color, onKlik: () -> Unit) {
    Surface(
        onClick = onKlik,
        enabled = aktif,
        modifier = Modifier.size(UKURAN_TOMBOL_ANGKA),
        shape = CircleShape,
        color = Color.Transparent,
        contentColor = warnaIkon
    ) {
        Box(contentAlignment = Alignment.Center) {
            Icon(painter = ikon, contentDescription = deskripsi, modifier = Modifier.size(UKURAN_IKON_DALAM))
        }
    }
}
