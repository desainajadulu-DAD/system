package id.desainajadulu.core.desain.komponen

import android.content.res.Configuration
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ColumnScope
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.sizeIn
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.remember
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.hideFromAccessibility
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.tooling.preview.Preview
import androidx.compose.ui.unit.dp
import id.desainajadulu.core.desain.R
import id.desainajadulu.core.desain.TokenDad

/**
 * Kartu padat `surfaceContainerLowest` dengan sudut sedang dan bayangan level 1 (level 2 saat ditekan).
 * Bila [onKlik] diisi, kartu bisa ditekan dengan area sentuh minimal 48 dp.
 *
 * Keadaan relevan: Normal, Ditekan, Fokus, Nonaktif, Memuat (kerangka menggantikan isi).
 * Galat, Kosong, dan Berhasil ditampilkan oleh isi kartu atau layar di sekitarnya.
 */
@Composable
fun KartuDad(
    modifier: Modifier = Modifier,
    onKlik: (() -> Unit)? = null,
    aktif: Boolean = true,
    memuat: Boolean = false,
    sumberInteraksi: MutableInteractionSource? = null,
    jarakIsi: androidx.compose.ui.unit.Dp = TokenDad.Jarak.j4,
    isi: @Composable ColumnScope.() -> Unit
) {
    val sumber = sumberInteraksi ?: remember { MutableInteractionSource() }
    val keadaan = tentukanKeadaan(sumber, aktif, memuat = memuat)
    val bentuk = RoundedCornerShape(TokenDad.Sudut.sedang)
    val warna =
        CardDefaults.cardColors(
            containerColor = MaterialTheme.colorScheme.surfaceContainerLowest,
            contentColor = MaterialTheme.colorScheme.onSurface
        )
    val elevasi =
        CardDefaults.cardElevation(
            defaultElevation = TokenDad.Bayangan.level1,
            pressedElevation = TokenDad.Bayangan.level2,
            focusedElevation = TokenDad.Bayangan.level1,
            disabledElevation = 0.dp
        )
    val garis = BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant)
    val modKartu =
        modifier
            .sizeIn(minWidth = TokenDad.Jarak.areaSentuhMinimal, minHeight = TokenDad.Jarak.areaSentuhMinimal)
            .efekInteraksi(sumber, keadaan, TokenDad.Sudut.sedang)
    val isiKartu: @Composable ColumnScope.() -> Unit = {
        Column(modifier = Modifier.padding(jarakIsi)) {
            if (memuat) KerangkaMemuat(jumlahBaris = 2) else isi()
        }
    }

    if (onKlik != null) {
        Card(
            onClick = { if (!memuat) onKlik() },
            modifier = modKartu,
            enabled = aktif,
            shape = bentuk,
            colors = warna,
            elevation = elevasi,
            border = garis,
            interactionSource = sumber,
            content = isiKartu
        )
    } else {
        Card(
            modifier = modKartu,
            shape = bentuk,
            colors = warna,
            elevation = elevasi,
            border = garis,
            content = isiKartu
        )
    }
}

/**
 * Chip status pesanan dengan latar, teks, dan garis dari [StatusPesanan.warna].
 * Warnanya sama di mode terang dan gelap (keputusan terbuka I3). Chip hanya penanda, tidak bisa ditekan,
 * dan dibacakan "Status: <nama status>".
 */
@Composable
fun ChipStatus(status: StatusPesanan, modifier: Modifier = Modifier) {
    val warna = status.warna
    val nama = stringResource(status.label)
    val bacaan = stringResource(R.string.dad_status_pembacaan, nama)
    Surface(
        modifier =
        modifier.semantics {
            contentDescription = bacaan
            keadaanKomponen = KeadaanKomponen.NORMAL
        },
        shape = RoundedCornerShape(TokenDad.Sudut.kecil),
        color = warna.latar,
        contentColor = warna.teks,
        border = BorderStroke(1.dp, warna.garis)
    ) {
        Text(
            text = nama,
            style = MaterialTheme.typography.labelMedium,
            modifier =
            Modifier
                .padding(horizontal = TokenDad.Jarak.j3, vertical = TokenDad.Jarak.j1)
                .semantics { hideFromAccessibility() }
        )
    }
}

@Preview(name = "Kartu - terang", showBackground = true)
@Preview(name = "Kartu - gelap", showBackground = true, uiMode = Configuration.UI_MODE_NIGHT_YES)
@Composable
private fun PratinjauKartu() {
    LatarPratinjau {
        KeadaanPratinjau(KeadaanKomponen.NORMAL) { KartuDad(onKlik = {}) { Text("DAD-0012 · Budi") } }
        KeadaanPratinjau(KeadaanKomponen.DITEKAN) {
            KartuDad(onKlik = {}, sumberInteraksi = interaksiDitekanPratinjau()) { Text("DAD-0012 · Budi") }
        }
        KeadaanPratinjau(KeadaanKomponen.FOKUS) {
            KartuDad(onKlik = {}, sumberInteraksi = interaksiFokusPratinjau()) { Text("DAD-0012 · Budi") }
        }
        KeadaanPratinjau(KeadaanKomponen.NONAKTIF) {
            KartuDad(onKlik = {}, aktif = false) { Text("DAD-0012 · Budi") }
        }
        KeadaanPratinjau(KeadaanKomponen.MEMUAT) { KartuDad(memuat = true) { Text("DAD-0012 · Budi") } }
    }
}

@Preview(name = "Chip status - terang", showBackground = true)
@Preview(name = "Chip status - gelap", showBackground = true, uiMode = Configuration.UI_MODE_NIGHT_YES)
@Composable
private fun PratinjauChipStatus() {
    LatarPratinjau {
        StatusPesanan.entries.forEach { ChipStatus(it) }
    }
}
