package id.desainajadulu.core.desain.komponen

import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.RowScope
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.Text
import androidx.compose.material3.TopAppBar
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.res.stringResource
import id.desainajadulu.core.desain.R
import id.desainajadulu.core.desain.TokenDad

/**
 * Bilah atas layar. Tombol kembali hanya muncul bila [onKembali] diisi, dan harus berperilaku
 * sama dengan tombol kembali HP (aturan 3.1 butir 1). Dipakai aplikasi dan semua modul fitur.
 */
@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun BilahAtas(judul: String, onKembali: (() -> Unit)? = null, aksi: @Composable RowScope.() -> Unit = {}) {
    TopAppBar(
        title = { Text(judul) },
        navigationIcon = {
            if (onKembali != null) {
                TombolIkon(
                    ikon = painterResource(R.drawable.dad_ikon_kembali),
                    label = stringResource(R.string.dad_kembali),
                    onKlik = onKembali
                )
            }
        },
        actions = aksi
    )
}

/**
 * Dialog "Buang perubahan?" (katalog komponen bagian 3.2): Simpan draf, Buang, Batal.
 * [onSimpanDraf] `null` menyembunyikan pilihan draf untuk formulir yang tidak punya draf.
 */
@Composable
fun DialogBuangPerubahan(onSimpanDraf: (() -> Unit)?, onBuang: () -> Unit, onBatal: () -> Unit) {
    AlertDialog(
        onDismissRequest = onBatal,
        shape = RoundedCornerShape(TokenDad.Sudut.ekstraBesar),
        title = { Text(stringResource(R.string.dad_buang_judul)) },
        text = { Text(stringResource(R.string.dad_buang_isi)) },
        confirmButton = {
            if (onSimpanDraf != null) {
                TombolTeks(teks = stringResource(R.string.dad_buang_simpan_draf), onKlik = onSimpanDraf)
            } else {
                TombolTeks(teks = stringResource(R.string.dad_buang_buang), onKlik = onBuang)
            }
        },
        dismissButton = {
            Column(horizontalAlignment = Alignment.End) {
                if (onSimpanDraf != null) {
                    TombolTeks(teks = stringResource(R.string.dad_buang_buang), onKlik = onBuang)
                }
                TombolTeks(teks = stringResource(R.string.dad_buang_batal), onKlik = onBatal)
            }
        }
    )
}
