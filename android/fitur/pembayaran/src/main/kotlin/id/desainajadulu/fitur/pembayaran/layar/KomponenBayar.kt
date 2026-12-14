package id.desainajadulu.fitur.pembayaran.layar

import androidx.annotation.StringRes
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.hideFromAccessibility
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import id.desainajadulu.core.data.pembayaran.BuktiTertunda
import id.desainajadulu.core.data.pembayaran.RingkasPembayaran
import id.desainajadulu.core.data.pembayaran.RingkasRefund
import id.desainajadulu.core.desain.TokenDad
import id.desainajadulu.core.desain.WarnaStatus
import id.desainajadulu.core.desain.komponen.FormatRupiah
import id.desainajadulu.core.desain.komponen.KartuDad
import id.desainajadulu.core.desain.komponen.TombolTeks
import id.desainajadulu.fitur.pembayaran.R
import id.desainajadulu.fitur.pembayaran.model.namaJenis
import id.desainajadulu.fitur.pembayaran.model.namaMetode
import id.desainajadulu.fitur.pembayaran.model.namaStatusBayar
import id.desainajadulu.fitur.pembayaran.model.namaStatusRefund
import id.desainajadulu.fitur.pembayaran.model.tanggalBayar
import id.desainajadulu.fitur.pembayaran.model.waktuBayar
import id.desainajadulu.fitur.pembayaran.model.warnaStatusBayar
import id.desainajadulu.fitur.pembayaran.model.warnaStatusRefund

/** Komponen kecil yang dipakai bersama layar pembayaran (TASK-041). */

/** Penanda data contoh: rekening, QRIS, dan nominal DEMO tidak boleh terlihat seperti data asli. */
@Composable
internal fun LabelDemo(modifier: Modifier = Modifier) {
    Row(
        modifier = modifier.fillMaxWidth().padding(horizontal = TokenDad.Jarak.j4, vertical = TokenDad.Jarak.j1),
        horizontalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j2),
        verticalAlignment = Alignment.CenterVertically
    ) {
        Text(
            stringResource(R.string.bayar_demo),
            style = MaterialTheme.typography.labelMedium,
            fontWeight = FontWeight.Bold,
            color = MaterialTheme.colorScheme.tertiary
        )
        Text(
            stringResource(R.string.bayar_demo_keterangan),
            style = MaterialTheme.typography.bodySmall,
            color = MaterialTheme.colorScheme.onSurfaceVariant
        )
    }
}

@Composable
internal fun JudulBagian(teks: String, modifier: Modifier = Modifier) {
    Text(teks, style = MaterialTheme.typography.titleMedium, modifier = modifier.semantics { heading() })
}

@Composable
internal fun BarisNilai(label: String, nilai: String, penting: Boolean = false) {
    Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.Top) {
        Text(
            label,
            style = MaterialTheme.typography.bodyMedium,
            color = MaterialTheme.colorScheme.onSurfaceVariant,
            modifier = Modifier.weight(1f)
        )
        Text(
            nilai,
            style = if (penting) MaterialTheme.typography.titleSmall else MaterialTheme.typography.bodyMedium,
            fontWeight = if (penting) FontWeight.Bold else null
        )
    }
}

/** Chip status pembayaran atau refund; hanya penanda, dibacakan "Status: <nama>". */
@Composable
internal fun ChipBayar(@StringRes nama: Int, warna: WarnaStatus, modifier: Modifier = Modifier) {
    val teks = stringResource(nama)
    val bacaan = stringResource(R.string.bayar_status_pembacaan, teks)
    Surface(
        modifier = modifier.semantics { contentDescription = bacaan },
        shape = RoundedCornerShape(TokenDad.Sudut.kecil),
        color = warna.latar,
        contentColor = warna.teks,
        border = BorderStroke(1.dp, warna.garis)
    ) {
        Text(
            text = teks,
            style = MaterialTheme.typography.labelMedium,
            modifier =
            Modifier
                .padding(horizontal = TokenDad.Jarak.j3, vertical = TokenDad.Jarak.j1)
                .semantics { hideFromAccessibility() }
        )
    }
}

/** Satu pembayaran di ringkasan pesanan atau antrean verifikasi. [tampilkanPesanan] untuk antrean lintas pesanan. */
@Composable
internal fun KartuRingkasBayar(p: RingkasPembayaran, onKlik: () -> Unit, tampilkanPesanan: Boolean = false) {
    KartuDad(Modifier.fillMaxWidth(), onKlik = onKlik) {
        Row(verticalAlignment = Alignment.CenterVertically) {
            Column(Modifier.weight(1f)) {
                if (tampilkanPesanan) {
                    Text(
                        stringResource(R.string.bayar_pesanan_pelanggan, p.pesanan.nomor, p.pesanan.pelanggan.nama),
                        style = MaterialTheme.typography.labelLarge,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis
                    )
                }
                Text(
                    stringResource(R.string.bayar_jenis_metode, stringResource(namaJenis(p.jenis)), stringResource(namaMetode(p.metode))),
                    style = MaterialTheme.typography.bodyMedium
                )
            }
            Text(FormatRupiah.teks(p.nominalRp), style = MaterialTheme.typography.titleSmall, fontWeight = FontWeight.Bold)
        }
        Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j2)) {
            ChipBayar(namaStatusBayar(p.status, p.dibalik), warnaStatusBayar(p.status, p.dibalik))
            Text(
                stringResource(R.string.bayar_dicatat_ringkas, tanggalBayar(p.tanggalBayar), p.dicatatOleh.nama, p.jumlahBukti),
                style = MaterialTheme.typography.bodySmall,
                color = MaterialTheme.colorScheme.onSurfaceVariant,
                modifier = Modifier.weight(1f)
            )
        }
        if (tampilkanPesanan && !p.bolehVerifikasi && p.alasanTidakBolehVerifikasi != null) {
            Text(
                p.alasanTidakBolehVerifikasi.orEmpty(),
                style = MaterialTheme.typography.bodySmall,
                color = MaterialTheme.colorScheme.onSurfaceVariant
            )
        }
    }
}

@Composable
internal fun KartuRingkasRefund(r: RingkasRefund, onKlik: () -> Unit) {
    KartuDad(Modifier.fillMaxWidth(), onKlik = onKlik) {
        Row(verticalAlignment = Alignment.CenterVertically) {
            Text(stringResource(R.string.refund_judul_kartu), style = MaterialTheme.typography.bodyMedium, modifier = Modifier.weight(1f))
            Text(
                FormatRupiah.teks(r.nominalDisetujuiRp ?: r.nominalUsulanRp),
                style = MaterialTheme.typography.titleSmall,
                fontWeight = FontWeight.Bold
            )
        }
        Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j2)) {
            ChipBayar(namaStatusRefund(r.status), warnaStatusRefund(r.status))
            Text(
                stringResource(R.string.refund_diajukan_ringkas, waktuBayar(r.diajukanPada), r.diajukanOleh.nama),
                style = MaterialTheme.typography.bodySmall,
                color = MaterialTheme.colorScheme.onSurfaceVariant,
                modifier = Modifier.weight(1f)
            )
        }
    }
}

/**
 * Foto bukti yang masih di HP. Yang ditolak server ditandai dan bisa dibuang; sisanya dikirim otomatis saat ada
 * sinyal. Bukti unggahan bukan bukti dana diterima.
 */
@Composable
internal fun KartuBuktiTertunda(daftar: List<BuktiTertunda>, onBuang: ((String) -> Unit)? = null) {
    if (daftar.isEmpty()) return
    KartuDad(Modifier.fillMaxWidth()) {
        Text(
            stringResource(R.string.bayar_bukti_tertunda_judul, daftar.size),
            style = MaterialTheme.typography.labelLarge
        )
        daftar.forEachIndexed { i, b ->
            Row(verticalAlignment = Alignment.CenterVertically) {
                Column(Modifier.weight(1f)) {
                    Text(stringResource(R.string.bayar_foto_ke, i + 1), style = MaterialTheme.typography.bodyMedium)
                    Text(
                        b.galatPermanen ?: stringResource(R.string.bayar_bukti_tertunda_keterangan),
                        style = MaterialTheme.typography.bodySmall,
                        color = if (b.galatPermanen != null) MaterialTheme.colorScheme.error else MaterialTheme.colorScheme.onSurfaceVariant
                    )
                }
                if (b.galatPermanen != null && onBuang != null) {
                    TombolTeks(teks = stringResource(R.string.bayar_buang_foto), onKlik = { onBuang(b.idLokal) })
                }
            }
        }
    }
}
