package id.desainajadulu.fitur.kasir.layar

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.input.InputTransformation
import androidx.compose.foundation.text.input.maxLengthTrim
import androidx.compose.foundation.text.input.rememberTextFieldState
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import id.desainajadulu.core.desain.TokenDad
import id.desainajadulu.core.desain.komponen.KolomTeks
import id.desainajadulu.core.desain.komponen.LembarBawahDad
import id.desainajadulu.core.desain.komponen.TombolTeks
import id.desainajadulu.core.desain.komponen.TombolUtama
import id.desainajadulu.fitur.kasir.R
import id.desainajadulu.fitur.kasir.model.BarisKeranjang

private const val BARIS_PRATINJAU = 3

/**
 * Catatan satu baris keranjang (TASK-115): pratinjau catatan dan tombol ubah, atau tombol tambah catatan. Produk
 * wajib catatan yang belum diisi menampilkan pesan galat, dan tombol bayar tetap nonaktif sampai terisi.
 */
@Composable
internal fun CatatanBarisKeranjang(baris: BarisKeranjang, onBuka: () -> Unit) {
    val nama = baris.produk.nama
    val catatan = baris.catatan
    if (catatan == null) {
        val wajib = baris.produk.wajibCatatan
        val label =
            if (wajib) {
                stringResource(
                    R.string.kasir_catatan_isi_wajib
                )
            } else {
                stringResource(R.string.kasir_catatan_tambah)
            }
        val deskripsi = stringResource(R.string.kasir_catatan_tambah_untuk, nama)
        Column {
            TombolTeks(teks = label, modifier = Modifier.semantics { contentDescription = deskripsi }, onKlik = onBuka)
            if (wajib) {
                Text(
                    stringResource(R.string.kasir_catatan_wajib_pesan),
                    style = MaterialTheme.typography.bodySmall,
                    color = MaterialTheme.colorScheme.error
                )
            }
        }
        return
    }
    val deskripsiUbah = stringResource(R.string.kasir_catatan_ubah_untuk, nama)
    Surface(
        shape = RoundedCornerShape(TokenDad.Sudut.sedang),
        color = MaterialTheme.colorScheme.surfaceContainerLow,
        modifier = Modifier.fillMaxWidth().padding(top = TokenDad.Jarak.j1)
    ) {
        Row(
            modifier = Modifier.padding(start = TokenDad.Jarak.j3),
            verticalAlignment = Alignment.CenterVertically
        ) {
            Column(Modifier.weight(1f).padding(vertical = TokenDad.Jarak.j2)) {
                Text(
                    stringResource(R.string.kasir_catatan_label),
                    style = MaterialTheme.typography.labelMedium,
                    color = MaterialTheme.colorScheme.onSurfaceVariant
                )
                Text(
                    catatan,
                    style = MaterialTheme.typography.bodyMedium,
                    maxLines = BARIS_PRATINJAU,
                    overflow = TextOverflow.Ellipsis
                )
            }
            TombolTeks(
                teks = stringResource(R.string.kasir_catatan_ubah),
                modifier = Modifier.semantics { contentDescription = deskripsiUbah },
                onKlik = onBuka
            )
        }
    }
}

/** Lembar bawah isi catatan baris. Catatan kosong yang disimpan menghapus catatan (kecuali produk wajib catatan). */
@Composable
internal fun LembarCatatanBaris(baris: BarisKeranjang, onSimpan: (String?) -> Unit, onTutup: () -> Unit) {
    val teks = rememberTextFieldState(baris.catatan.orEmpty())
    val wajib = baris.produk.wajibCatatan
    val kosong = teks.text.isBlank()
    LembarBawahDad(judul = stringResource(R.string.kasir_catatan_judul, baris.produk.nama), onTutup = onTutup) {
        Column(verticalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j3)) {
            Text(
                "${baris.produk.varian} · ${stringResource(
                    R.string.kasir_jumlah_satuan,
                    baris.jumlah,
                    baris.produk.satuan
                )}",
                style = MaterialTheme.typography.bodyMedium,
                color = MaterialTheme.colorScheme.onSurfaceVariant
            )
            KolomTeks(
                status = teks,
                label = stringResource(R.string.kasir_catatan_label),
                petunjuk =
                stringResource(
                    R.string.kasir_catatan_petunjuk,
                    teks.text.length,
                    BarisKeranjang.PANJANG_CATATAN_MAKS
                ),
                saringanMasukan = InputTransformation.maxLengthTrim(BarisKeranjang.PANJANG_CATATAN_MAKS),
                satuBaris = false,
                modifier = Modifier.fillMaxWidth()
            )
            if (wajib) {
                Text(
                    stringResource(R.string.kasir_catatan_wajib_keterangan),
                    style = MaterialTheme.typography.bodySmall,
                    fontWeight = FontWeight.Medium,
                    color = MaterialTheme.colorScheme.onSurfaceVariant
                )
            }
            TombolUtama(
                teks = stringResource(R.string.kasir_catatan_simpan),
                onKlik = {
                    onSimpan(teks.text.toString())
                    onTutup()
                },
                aktif = !(wajib && kosong),
                alasanNonaktif = if (wajib && kosong) stringResource(R.string.kasir_catatan_wajib_pesan) else null,
                modifier = Modifier.fillMaxWidth()
            )
            TextButton(onClick = onTutup, modifier = Modifier.fillMaxWidth()) {
                Text(stringResource(R.string.kasir_catatan_batal))
            }
        }
    }
}
