package id.desainajadulu.fitur.pesanan.layar

import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.stringResource
import id.desainajadulu.core.data.pesanan.PembayaranPesanan
import id.desainajadulu.core.data.pesanan.RincianBayar
import id.desainajadulu.core.desain.komponen.FormatRupiah
import id.desainajadulu.core.desain.komponen.KartuDad
import id.desainajadulu.fitur.pesanan.R
import id.desainajadulu.fitur.pesanan.model.waktuRiwayat

/**
 * Ringkasan pembayaran di detail pesanan. Hanya tampil bila server mengirim data uang (peran dengan hak BYR).
 * Pembayaran yang menunggu verifikasi tidak dihitung lunas: bukti unggahan bukan bukti dana diterima.
 */

@Composable
internal fun KartuPembayaran(bayar: RincianBayar) {
    KartuDad(Modifier.fillMaxWidth()) {
        JudulBagian(stringResource(R.string.pesanan_pembayaran))
        BarisNilai(stringResource(R.string.pesanan_total), FormatRupiah.teks(bayar.totalRp))
        BarisNilai(stringResource(R.string.pesanan_terverifikasi), FormatRupiah.teks(bayar.terverifikasiRp))
        if (bayar.menungguVerifikasiRp > 0) {
            BarisNilai(
                stringResource(R.string.pesanan_menunggu_verifikasi),
                FormatRupiah.teks(bayar.menungguVerifikasiRp)
            )
            Text(
                stringResource(R.string.pesanan_menunggu_keterangan),
                style = MaterialTheme.typography.bodySmall,
                color = MaterialTheme.colorScheme.onSurfaceVariant
            )
        }
        BarisNilai(stringResource(R.string.pesanan_sisa_label), FormatRupiah.teks(bayar.sisaRp), penting = true)
        Text(
            if (bayar.dpTerverifikasi) {
                stringResource(R.string.pesanan_dp_terverifikasi)
            } else {
                stringResource(R.string.pesanan_dp_belum)
            },
            style = MaterialTheme.typography.labelLarge,
            color = if (bayar.dpTerverifikasi) MaterialTheme.colorScheme.onSurface else MaterialTheme.colorScheme.error
        )
        HorizontalDivider()
        Text(stringResource(R.string.pesanan_riwayat_bayar), style = MaterialTheme.typography.labelLarge)
        if (bayar.riwayat.isEmpty()) {
            Text(stringResource(R.string.pesanan_belum_ada_bayar), style = MaterialTheme.typography.bodySmall)
        }
        bayar.riwayat.forEach { BarisBayar(it) }
    }
}

@Composable
private fun BarisBayar(p: PembayaranPesanan) {
    Row(Modifier.fillMaxWidth()) {
        Column(Modifier.weight(1f)) {
            Text(
                stringResource(R.string.pesanan_jenis_metode, namaJenisBayar(p.jenis), namaMetode(p.metode)),
                style = MaterialTheme.typography.bodyMedium
            )
            Text(
                waktuRiwayat(p.dicatatPada) + " · " + namaStatusBayar(p.status),
                style = MaterialTheme.typography.bodySmall,
                color = if (p.status ==
                    "DITOLAK"
                ) {
                    MaterialTheme.colorScheme.error
                } else {
                    MaterialTheme.colorScheme.onSurfaceVariant
                }
            )
        }
        Text(FormatRupiah.teks(p.nominalRp), style = MaterialTheme.typography.bodyMedium)
    }
}

@Composable
private fun namaJenisBayar(kode: String) = when (kode) {
    "DP" -> stringResource(R.string.pesanan_bayar_dp)
    "TERMIN" -> stringResource(R.string.pesanan_bayar_termin)
    "PELUNASAN" -> stringResource(R.string.pesanan_bayar_pelunasan)
    else -> kode
}

@Composable
private fun namaMetode(kode: String) = when (kode) {
    "TUNAI" -> stringResource(R.string.pesanan_metode_tunai)
    "QRIS" -> stringResource(R.string.pesanan_metode_qris)
    "TRANSFER" -> stringResource(R.string.pesanan_metode_transfer)
    else -> kode
}

@Composable
private fun namaStatusBayar(kode: String) = when (kode) {
    "MENUNGGU_VERIFIKASI" -> stringResource(R.string.pesanan_bayar_menunggu)
    "TERVERIFIKASI" -> stringResource(R.string.pesanan_bayar_terverifikasi)
    "DITOLAK" -> stringResource(R.string.pesanan_bayar_ditolak)
    else -> kode
}
