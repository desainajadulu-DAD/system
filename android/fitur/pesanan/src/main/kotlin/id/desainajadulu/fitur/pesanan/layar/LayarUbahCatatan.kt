package id.desainajadulu.fitur.pesanan.layar

import androidx.activity.compose.BackHandler
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.text.input.rememberTextFieldState
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.stringResource
import id.desainajadulu.core.desain.TokenDad
import id.desainajadulu.core.desain.komponen.BilahAtas
import id.desainajadulu.core.desain.komponen.DialogBuangPerubahan
import id.desainajadulu.core.desain.komponen.KolomTeks
import id.desainajadulu.core.desain.komponen.TombolUtama
import id.desainajadulu.fitur.pesanan.R

/**
 * Formulir ubah catatan pesanan. Bila ada perubahan belum disimpan, tombol kembali (bilah atas maupun HP)
 * membuka dialog "Buang perubahan?" dengan pilihan Simpan draf, Buang, Batal (aturan 3.2).
 */
@Composable
fun LayarUbahCatatan(
    nomor: String,
    isiAwal: String,
    onSimpan: (String) -> Unit,
    onSimpanDraf: (String) -> Unit,
    onKeluar: () -> Unit,
    onAdaPerubahan: (Boolean) -> Unit = {}
) {
    // Nilai pembanding disimpan agar tetap sama setelah putar layar atau aplikasi dimatikan sistem.
    val awal by rememberSaveable { mutableStateOf(isiAwal) }
    val kolom = rememberTextFieldState(isiAwal)
    var dialogTerbuka by rememberSaveable { mutableStateOf(false) }
    val adaPerubahan = kolom.text.toString() != awal
    val kembali = { if (adaPerubahan) dialogTerbuka = true else onKeluar() }
    BackHandler(enabled = adaPerubahan) { dialogTerbuka = true }
    LaunchedEffect(adaPerubahan) { onAdaPerubahan(adaPerubahan) }

    Column(Modifier.fillMaxSize()) {
        BilahAtas(judul = stringResource(R.string.pesanan_ubah_catatan), onKembali = kembali)
        Column(
            modifier = Modifier.fillMaxWidth().padding(TokenDad.Jarak.j4),
            verticalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j4)
        ) {
            Text(stringResource(R.string.pesanan_detail_judul, nomor))
            KolomTeks(
                status = kolom,
                label = stringResource(R.string.pesanan_catatan_label),
                petunjuk = stringResource(R.string.pesanan_catatan_petunjuk)
            )
            TombolUtama(teks = stringResource(R.string.pesanan_simpan), onKlik = { onSimpan(kolom.text.toString()) })
        }
    }
    if (dialogTerbuka) {
        DialogBuangPerubahan(
            onSimpanDraf = {
                dialogTerbuka = false
                onSimpanDraf(kolom.text.toString())
            },
            onBuang = {
                dialogTerbuka = false
                onKeluar()
            },
            onBatal = { dialogTerbuka = false }
        )
    }
}
