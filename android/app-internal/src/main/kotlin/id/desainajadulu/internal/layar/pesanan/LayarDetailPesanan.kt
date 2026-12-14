package id.desainajadulu.internal.layar.pesanan

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.unit.dp
import id.desainajadulu.core.desain.TokenDad
import id.desainajadulu.core.desain.komponen.ChipStatus
import id.desainajadulu.core.desain.komponen.LayarKosong
import id.desainajadulu.core.desain.komponen.LembarBawahDad
import id.desainajadulu.core.desain.komponen.TombolKedua
import id.desainajadulu.core.desain.komponen.TombolTeks
import id.desainajadulu.internal.R
import id.desainajadulu.internal.contoh.DataContohPesanan
import id.desainajadulu.internal.contoh.PesananContoh
import id.desainajadulu.internal.layar.BilahAtas

/**
 * Detail pesanan. [catatan] dan [draf] datang dari formulir ubah catatan lewat `SavedStateHandle`
 * entri layar ini, sehingga ikut pulih bila aplikasi dimatikan sistem.
 */
@Composable
fun LayarDetailPesanan(
    nomor: String,
    catatan: String,
    draf: String?,
    onKembali: () -> Unit,
    onUbahCatatan: () -> Unit
) {
    val pesanan = DataContohPesanan.cari(nomor)
    var lembarTerbuka by rememberSaveable { mutableStateOf(false) }
    Column(Modifier.fillMaxSize()) {
        BilahAtas(judul = stringResource(R.string.pesanan_detail_judul, nomor), onKembali = onKembali)
        if (pesanan == null) {
            LayarKosong(
                judul = stringResource(R.string.pesanan_tidak_ditemukan),
                keterangan = stringResource(R.string.pesanan_tidak_ditemukan_keterangan, nomor)
            )
        } else {
            IsiDetail(pesanan, catatan, draf, onBukaAksi = { lembarTerbuka = true })
        }
    }
    // Aturan 3.2: tombol kembali saat bottom sheet terbuka hanya menutup bottom sheet.
    if (lembarTerbuka) {
        LembarBawahDad(judul = stringResource(R.string.pesanan_aksi), onTutup = { lembarTerbuka = false }) {
            TombolTeks(
                teks = stringResource(R.string.pesanan_ubah_catatan),
                onKlik = {
                    lembarTerbuka = false
                    onUbahCatatan()
                },
                modifier = Modifier.padding(horizontal = TokenDad.Jarak.j4)
            )
        }
    }
}

@Composable
private fun IsiDetail(pesanan: PesananContoh, catatan: String, draf: String?, onBukaAksi: () -> Unit) {
    Column(
        modifier = Modifier.widthIn(max = 680.dp).fillMaxWidth().verticalScroll(rememberScrollState())
            .padding(TokenDad.Jarak.j4)
            .background(MaterialTheme.colorScheme.surfaceContainerLowest, MaterialTheme.shapes.medium)
            .padding(TokenDad.Jarak.j4),
        verticalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j3)
    ) {
        Text(stringResource(R.string.pesanan_pelanggan, pesanan.pelanggan), style = MaterialTheme.typography.bodyLarge)
        ChipStatus(pesanan.status)
        Text(
            text =
            if (catatan.isEmpty()) {
                stringResource(R.string.pesanan_catatan_kosong)
            } else {
                stringResource(R.string.pesanan_catatan, catatan)
            },
            style = MaterialTheme.typography.bodyMedium
        )
        if (draf != null) Text(stringResource(R.string.pesanan_draf, draf), style = MaterialTheme.typography.bodyMedium)
        Text(stringResource(R.string.data_contoh), style = MaterialTheme.typography.bodySmall)
        TombolKedua(teks = stringResource(R.string.pesanan_aksi), onKlik = onBukaAksi)
    }
}
