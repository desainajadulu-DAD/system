package id.desainajadulu.internal.layar

import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.unit.dp
import id.desainajadulu.core.desain.TokenDad
import id.desainajadulu.core.desain.komponen.BilahAtas
import id.desainajadulu.internal.R

/** Lebar daftar menu di tablet, sama dengan menu Lainnya. */
private val LEBAR_MENU_MAKS = 560.dp

/**
 * Akar menu Produksi: pintu ke antrean desain (TASK-055), antrean SPK (TASK-056), dan antrean pesanan kasir. Pintu
 * yang tidak boleh untuk peran dikirim `null` dan tidak ditampilkan; QC menyusul di TASK-057.
 */
@Composable
fun LayarProduksi(onBukaDesain: (() -> Unit)?, onBukaAntreanKasir: (() -> Unit)?, onBukaSpk: (() -> Unit)? = null) {
    Column(Modifier.fillMaxSize().verticalScroll(rememberScrollState())) {
        BilahAtas(judul = stringResource(R.string.menu_produksi))
        Column(Modifier.padding(horizontal = TokenDad.Jarak.j4).widthIn(max = LEBAR_MENU_MAKS)) {
            onBukaDesain?.let {
                BarisMenu(R.drawable.ikon_produksi, stringResource(R.string.produksi_desain), it)
                Keterangan(stringResource(R.string.produksi_desain_keterangan))
            }
            onBukaSpk?.let {
                BarisMenu(R.drawable.ikon_produksi, stringResource(R.string.produksi_spk), it)
                Keterangan(stringResource(R.string.produksi_spk_keterangan))
            }
            onBukaAntreanKasir?.let {
                BarisMenu(R.drawable.ikon_kasir, stringResource(R.string.produksi_antrean_kasir), it)
                Keterangan(stringResource(R.string.produksi_antrean_kasir_keterangan))
            }
            if (onBukaDesain == null && onBukaAntreanKasir == null && onBukaSpk == null) {
                Keterangan(stringResource(R.string.produksi_kosong))
            }
        }
    }
}

@Composable
private fun Keterangan(teks: String) {
    Text(
        teks,
        style = MaterialTheme.typography.bodySmall,
        color = MaterialTheme.colorScheme.onSurfaceVariant,
        modifier = Modifier.padding(start = TokenDad.Jarak.j3, bottom = TokenDad.Jarak.j3)
    )
}
