package id.desainajadulu.fitur.kasir.layar

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import id.desainajadulu.core.desain.R as RDesain
import id.desainajadulu.core.desain.TokenDad
import id.desainajadulu.core.desain.WarnaStatusDad
import id.desainajadulu.core.desain.komponen.FormatRupiah
import id.desainajadulu.core.desain.komponen.KartuDad
import id.desainajadulu.core.desain.komponen.TombolUtama
import id.desainajadulu.fitur.kasir.R
import id.desainajadulu.fitur.kasir.model.MetodeBayar

private val LEBAR_MAKSIMAL_STRUK = 480.dp
private val UKURAN_LINGKARAN = 64.dp
private val UKURAN_IKON = 36.dp

/**
 * Transaksi berhasil dicatat: ringkasan seperti struk, lalu cetak struk atau mulai transaksi baru.
 * Struk dicetak ke printer Bluetooth (TASK-072); gagal cetak tidak membatalkan transaksi yang sudah tersimpan.
 */
@Composable
fun BagianSelesai(
    transaksi: TransaksiSelesai?,
    onTransaksiBaru: () -> Unit,
    onPesan: (String) -> Unit,
    namaKasir: String? = null,
    cetak: CetakStrukViewModel = modelCetak()
) {
    if (transaksi == null) return
    Box(Modifier.fillMaxSize().verticalScroll(rememberScrollState()), contentAlignment = Alignment.TopCenter) {
        Column(
            modifier = Modifier.widthIn(max = LEBAR_MAKSIMAL_STRUK).padding(TokenDad.Jarak.j4),
            horizontalAlignment = Alignment.CenterHorizontally,
            verticalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j3)
        ) {
            TandaBerhasil()
            Text(
                stringResource(R.string.kasir_selesai_judul),
                style = MaterialTheme.typography.headlineSmall,
                fontWeight = FontWeight.Bold
            )
            val menunggu = transaksi.metode != MetodeBayar.TUNAI
            val warna = if (menunggu) WarnaStatusDad.menunggu else WarnaStatusDad.selesai
            Surface(color = warna.latar, shape = CircleShape) {
                Text(
                    if (menunggu) {
                        stringResource(R.string.kasir_selesai_menunggu)
                    } else {
                        stringResource(R.string.kasir_selesai_lunas)
                    },
                    style = MaterialTheme.typography.labelLarge,
                    color = warna.teks,
                    modifier = Modifier.padding(horizontal = TokenDad.Jarak.j3, vertical = TokenDad.Jarak.j1)
                )
            }
            transaksi.nomorAmbil?.let { NomorAmbil(it, transaksi.perluDikerjakan) }
            RingkasanStruk(transaksi)
            TombolUtama(
                teks = stringResource(R.string.kasir_transaksi_baru),
                onKlik = onTransaksiBaru,
                modifier = Modifier.fillMaxWidth()
            )
            KontrolCetakStruk(transaksi, namaKasir, onPesan, cetak)
        }
    }
}

@Composable
private fun TandaBerhasil() {
    Surface(shape = CircleShape, color = WarnaStatusDad.selesai.latar, modifier = Modifier.size(UKURAN_LINGKARAN)) {
        Box(contentAlignment = Alignment.Center) {
            Icon(
                painter = painterResource(RDesain.drawable.dad_ikon_centang),
                contentDescription = null,
                tint = WarnaStatusDad.selesai.teks,
                modifier = Modifier.size(UKURAN_IKON)
            )
        }
    }
}

/** Nomor pendek yang disebut pelanggan saat mengambil barang; sama dengan yang tercetak di struk. */
@Composable
private fun NomorAmbil(nomor: String, perluDikerjakan: Boolean) {
    KartuDad(modifier = Modifier.fillMaxWidth().testTag("nomor-ambil")) {
        Column(Modifier.fillMaxWidth(), horizontalAlignment = Alignment.CenterHorizontally) {
            Text(stringResource(R.string.kasir_selesai_nomor_ambil), style = MaterialTheme.typography.labelLarge)
            Text(
                nomor,
                style = MaterialTheme.typography.displaySmall,
                fontWeight = FontWeight.Bold,
                color = MaterialTheme.colorScheme.primary
            )
            Text(
                stringResource(
                    if (perluDikerjakan) R.string.kasir_selesai_masuk_antrean else R.string.kasir_selesai_ambil_nanti
                ),
                style = MaterialTheme.typography.bodyMedium
            )
        }
    }
}

@Composable
private fun RingkasanStruk(transaksi: TransaksiSelesai) {
    KartuDad(modifier = Modifier.fillMaxWidth()) {
        Text(transaksi.nomor, style = MaterialTheme.typography.titleSmall, color = MaterialTheme.colorScheme.primary)
        transaksi.keranjang.baris.forEach { baris ->
            val produk = baris.produk
            BarisStruk(
                kiri = "${produk.nama} ${produk.varian}\n${baris.jumlah} × ${FormatRupiah.teks(produk.hargaRp)}",
                kanan = FormatRupiah.teks(baris.subtotalRp)
            )
        }
        HorizontalDivider(Modifier.padding(vertical = TokenDad.Jarak.j2))
        BarisStruk(stringResource(R.string.kasir_total), FormatRupiah.teks(transaksi.keranjang.totalRp), tebal = true)
        BarisStruk(labelMetode(transaksi.metode), FormatRupiah.teks(transaksi.diterimaRp))
        if (transaksi.metode == MetodeBayar.TUNAI) {
            BarisStruk(stringResource(R.string.kasir_kembalian), FormatRupiah.teks(transaksi.kembalianRp))
        }
    }
}

@Composable
private fun BarisStruk(kiri: String, kanan: String, tebal: Boolean = false) {
    val berat = if (tebal) FontWeight.Bold else FontWeight.Normal
    Row(Modifier.fillMaxWidth().padding(vertical = TokenDad.Jarak.j1)) {
        Text(kiri, style = MaterialTheme.typography.bodyMedium, fontWeight = berat, modifier = Modifier.weight(1f))
        Text(kanan, style = MaterialTheme.typography.bodyMedium, fontWeight = berat)
    }
}
