package id.desainajadulu.fitur.katalog

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TopAppBar
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import id.desainajadulu.core.desain.TokenDad
import id.desainajadulu.core.desain.komponen.TombolIkon

/** Lebar isi maksimal di tablet agar baris teks dan tombol tidak terlalu panjang. */
internal val LEBAR_ISI_MAKSIMAL = 640.dp

/**
 * Bilah atas layar katalog dengan tombol kembali yang berperilaku sama dengan tombol kembali HP
 * (`komponen-dan-navigasi.md` 3.1 butir 1).
 */
@OptIn(ExperimentalMaterial3Api::class)
@Composable
internal fun BilahAtasKatalog(judul: String, onKembali: () -> Unit) {
    TopAppBar(
        title = { Text(judul, maxLines = 1, overflow = TextOverflow.Ellipsis) },
        navigationIcon = {
            TombolIkon(
                ikon = painterResource(R.drawable.katalog_ikon_kembali),
                label = stringResource(R.string.katalog_kembali),
                onKlik = onKembali
            )
        }
    )
}

/** Pesan galat yang aman ditampilkan: pesan server, atau teks cadangan bila galat terjadi di HP. */
@Composable
internal fun teksGalat(kode: String, pesan: String?): String = pesan ?: stringResource(pesanCadangan(kode))

/** Satu baris label dan nilai, dibacakan sekali sebagai satu kesatuan. */
@Composable
internal fun BarisInfo(label: String, nilai: String) {
    Row(
        modifier = Modifier.fillMaxWidth().padding(vertical = TokenDad.Jarak.j1).semantics(mergeDescendants = true) {},
        horizontalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j4)
    ) {
        Text(
            text = label,
            style = MaterialTheme.typography.bodyMedium,
            color = MaterialTheme.colorScheme.onSurfaceVariant,
            modifier = Modifier.weight(1f)
        )
        Text(text = nilai, style = MaterialTheme.typography.bodyMedium, modifier = Modifier.weight(1f))
    }
}

/** Label kecil bergaris, misalnya "Harga lewat penawaran" (MST-08). Hanya teks, tidak bisa ditekan. */
@Composable
internal fun LabelKecil(teks: String, modifier: Modifier = Modifier) {
    Surface(
        modifier = modifier,
        shape = MaterialTheme.shapes.small,
        border = BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant),
        color = MaterialTheme.colorScheme.surface,
        contentColor = MaterialTheme.colorScheme.onSurfaceVariant
    ) {
        Text(
            text = teks,
            style = MaterialTheme.typography.labelMedium,
            modifier = Modifier.padding(horizontal = TokenDad.Jarak.j2, vertical = TokenDad.Jarak.j1)
        )
    }
}
