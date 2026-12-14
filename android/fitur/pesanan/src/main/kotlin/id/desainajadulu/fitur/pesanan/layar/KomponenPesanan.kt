package id.desainajadulu.fitur.pesanan.layar

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.font.FontWeight
import id.desainajadulu.core.data.pesanan.JalurPesanan
import id.desainajadulu.core.data.pesanan.RingkasBayar
import id.desainajadulu.core.data.pesanan.RingkasPesanan
import id.desainajadulu.core.desain.TokenDad
import id.desainajadulu.core.desain.komponen.ChipStatus
import id.desainajadulu.core.desain.komponen.FormatRupiah
import id.desainajadulu.core.desain.komponen.KartuDad
import id.desainajadulu.fitur.pesanan.R
import id.desainajadulu.fitur.pesanan.model.statusDariKode
import id.desainajadulu.fitur.pesanan.model.tanggalPendek

/** Komponen kecil yang dipakai bersama layar daftar dan detail pesanan (TASK-040). */

/** Penanda data contoh: data DEMO tidak boleh terlihat seperti pesanan sungguhan. */
@Composable
internal fun LabelDemo(modifier: Modifier = Modifier) {
    Row(
        modifier = modifier.fillMaxWidth().padding(horizontal = TokenDad.Jarak.j4, vertical = TokenDad.Jarak.j1),
        horizontalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j2),
        verticalAlignment = Alignment.CenterVertically
    ) {
        Text(
            stringResource(R.string.pesanan_demo),
            style = MaterialTheme.typography.labelMedium,
            fontWeight = FontWeight.Bold,
            color = MaterialTheme.colorScheme.tertiary
        )
        Text(
            stringResource(R.string.pesanan_demo_keterangan),
            style = MaterialTheme.typography.bodySmall,
            color = MaterialTheme.colorScheme.onSurfaceVariant
        )
    }
}

@Composable
internal fun namaJalur(kode: String): String = when (kode) {
    JalurPesanan.CETAK -> stringResource(R.string.pesanan_jalur_cetak)
    JalurPesanan.PROYEK -> stringResource(R.string.pesanan_jalur_proyek)
    JalurPesanan.GABUNGAN -> stringResource(R.string.pesanan_jalur_gabungan)
    else -> kode
}

/** Status dengan nama tampilan; kode yang belum dikenal aplikasi ditampilkan apa adanya. */
@Composable
internal fun ChipStatusKode(kode: String) {
    val status = statusDariKode(kode)
    if (status != null) {
        ChipStatus(status)
    } else {
        Text(kode, style = MaterialTheme.typography.labelMedium)
    }
}

@Composable
internal fun LencanaTerlambat() {
    Text(
        stringResource(R.string.pesanan_terlambat),
        style = MaterialTheme.typography.labelMedium,
        fontWeight = FontWeight.Bold,
        color = MaterialTheme.colorScheme.error
    )
}

@Composable
internal fun KartuPesanan(pesanan: RingkasPesanan, onKlik: () -> Unit) {
    KartuDad(
        modifier = Modifier.fillMaxWidth().padding(horizontal = TokenDad.Jarak.j4, vertical = TokenDad.Jarak.j1),
        onKlik = onKlik
    ) {
        Row(verticalAlignment = Alignment.CenterVertically) {
            Text(pesanan.nomor, style = MaterialTheme.typography.titleMedium, modifier = Modifier.weight(1f))
            if (pesanan.terlambat) LencanaTerlambat()
        }
        StatusKartu(pesanan)
        Text(pesanan.judul, style = MaterialTheme.typography.bodyLarge)
        Text(
            pesanan.pelanggan.nama,
            style = MaterialTheme.typography.bodyMedium,
            color = MaterialTheme.colorScheme.onSurfaceVariant
        )
        Row(horizontalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j3)) {
            Text(
                pesanan.tenggat?.let { stringResource(R.string.pesanan_tenggat, tanggalPendek(it)) }
                    ?: stringResource(R.string.pesanan_tanpa_tenggat),
                style = MaterialTheme.typography.bodySmall,
                color = with(MaterialTheme.colorScheme) { if (pesanan.terlambat) error else onSurface }
            )
            pesanan.penanggungJawab?.let {
                Text(stringResource(R.string.pesanan_pj, it.nama), style = MaterialTheme.typography.bodySmall)
            }
        }
        // Peran tanpa hak pembayaran tidak menerima data uang dari server, jadi baris ini tidak muncul.
        pesanan.pembayaran?.let { TeksBayar(it) }
    }
}

@Composable
private fun StatusKartu(pesanan: RingkasPesanan) {
    FlowRow(
        horizontalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j2),
        verticalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j1),
        itemVerticalAlignment = Alignment.CenterVertically
    ) {
        if (pesanan.pekerjaan.size > 1) {
            // Pesanan gabungan: satu status per jalur, karena keduanya bisa berada di tahap berbeda.
            pesanan.pekerjaan.forEach { p ->
                Row(
                    horizontalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j1),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    TeksJalur(p.jalur)
                    ChipStatusKode(p.status)
                }
            }
        } else {
            TeksJalur(pesanan.jalur)
            ChipStatusKode(pesanan.status)
        }
    }
}

@Composable
internal fun TeksJalur(kode: String) {
    Text(
        namaJalur(kode),
        style = MaterialTheme.typography.labelMedium,
        color = MaterialTheme.colorScheme.onSurfaceVariant
    )
}

@Composable
private fun TeksBayar(bayar: RingkasBayar) {
    Text(
        text = when {
            !bayar.dpTerverifikasi -> stringResource(R.string.pesanan_dp_belum)
            bayar.sisaRp == 0L -> stringResource(R.string.pesanan_lunas)
            else -> stringResource(R.string.pesanan_sisa, FormatRupiah.teks(bayar.sisaRp))
        },
        style = MaterialTheme.typography.labelLarge,
        color = with(MaterialTheme.colorScheme) { if (bayar.dpTerverifikasi) onSurface else error }
    )
}
