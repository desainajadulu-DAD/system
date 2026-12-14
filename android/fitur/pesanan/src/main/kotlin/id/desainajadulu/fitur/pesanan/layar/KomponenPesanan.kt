package id.desainajadulu.fitur.pesanan.layar

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import id.desainajadulu.core.data.pesanan.RingkasanPesanan
import id.desainajadulu.core.desain.TokenDad
import id.desainajadulu.core.desain.WarnaStatus
import id.desainajadulu.core.desain.WarnaStatusDad
import id.desainajadulu.core.desain.komponen.ChipStatus
import id.desainajadulu.core.desain.komponen.KartuDad
import id.desainajadulu.core.umum.formatRupiah
import id.desainajadulu.fitur.pesanan.R

private val LEBAR_GARIS_TERLAMBAT = 4.dp

/** Lencana kecil berwarna; dipakai untuk jalur dan tanda terlambat. */
@Composable
internal fun Lencana(teks: String, warna: WarnaStatus, modifier: Modifier = Modifier) {
    Surface(
        modifier = modifier,
        shape = RoundedCornerShape(TokenDad.Sudut.kecil),
        color = warna.latar,
        contentColor = warna.teks,
        border = BorderStroke(1.dp, warna.garis)
    ) {
        Text(
            teks,
            style = MaterialTheme.typography.labelMedium,
            modifier = Modifier.padding(horizontal = TokenDad.Jarak.j2, vertical = TokenDad.Jarak.j1)
        )
    }
}

@Composable
internal fun LencanaTerlambat(hari: Int) =
    Lencana(stringResource(R.string.psn_terlambat_hari, hari), WarnaStatusDad.bermasalah)

@Composable
internal fun LencanaJalur(jalur: String) = Lencana(stringResource(labelJalur(jalur)), WarnaStatusDad.draf)

/** Chip status dari kode server; kode yang belum dikenal ditampilkan sebagai teks. */
@Composable
internal fun ChipStatusKode(kode: String) {
    val status = statusDari(kode)
    if (status != null) ChipStatus(status) else Lencana(kode, WarnaStatusDad.draf)
}

/**
 * Kartu satu pesanan: nomor, pelanggan, chip status dan jalur, tenggat, penanggung jawab, dan total. Pesanan
 * terlambat diberi lencana merah dan garis kiri merah (PSN-05). Kartu dibacakan sebagai satu kalimat.
 */
@Composable
internal fun KartuPesanan(p: RingkasanPesanan, tampilkanTotal: Boolean, onKlik: () -> Unit) {
    val bacaan = stringResource(R.string.psn_baris_bacaan, p.nomor, p.pelanggan, labelStatus(p.status))
    Box(
        Modifier
            .fillMaxWidth()
            .padding(horizontal = TokenDad.Jarak.j4, vertical = TokenDad.Jarak.j1)
            .semantics { contentDescription = bacaan }
    ) {
        KartuDad(onKlik = onKlik, modifier = Modifier.fillMaxWidth()) {
            Column(verticalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j2)) {
                Text(
                    p.nomor,
                    style = MaterialTheme.typography.titleMedium,
                    fontWeight = FontWeight.Bold,
                    maxLines = 1
                )
                Row(
                    horizontalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j2),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    if (p.terlambat) LencanaTerlambat(p.hariTerlambat)
                    LencanaJalur(p.jalur)
                    ChipStatusKode(p.status)
                }
                Text(
                    p.pelanggan,
                    style = MaterialTheme.typography.bodyLarge,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis
                )
                HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant)
                BarisBawahKartu(p, tampilkanTotal)
            }
        }
        if (p.terlambat) {
            val merah = MaterialTheme.colorScheme.error
            Box(
                Modifier
                    .matchParentSize()
                    .clip(RoundedCornerShape(TokenDad.Sudut.sedang))
                    .drawBehind { drawRect(merah, size = Size(LEBAR_GARIS_TERLAMBAT.toPx(), size.height)) }
            )
        }
    }
}

@Composable
private fun BarisBawahKartu(p: RingkasanPesanan, tampilkanTotal: Boolean) {
    Row(verticalAlignment = Alignment.CenterVertically) {
        Column(Modifier.weight(1f)) {
            Text(
                p.tenggat?.let { stringResource(R.string.psn_tenggat, tanggalPendek(it)) }
                    ?: stringResource(R.string.psn_tanpa_tenggat),
                style = MaterialTheme.typography.bodyMedium,
                color = MaterialTheme.colorScheme.onSurfaceVariant
            )
            Text(
                p.penanggungJawab?.nama ?: stringResource(R.string.psn_tanpa_pj),
                style = MaterialTheme.typography.bodyMedium,
                color = MaterialTheme.colorScheme.onSurfaceVariant
            )
        }
        val total = p.totalRp
        if (tampilkanTotal && total != null) {
            Text(formatRupiah(total), style = MaterialTheme.typography.titleMedium)
        }
    }
}
