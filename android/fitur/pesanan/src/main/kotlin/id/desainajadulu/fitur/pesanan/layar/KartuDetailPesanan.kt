package id.desainajadulu.fitur.pesanan.layar

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import id.desainajadulu.core.data.pesanan.DetailPesanan
import id.desainajadulu.core.data.pesanan.ItemPekerjaan
import id.desainajadulu.core.data.pesanan.Pekerjaan
import id.desainajadulu.core.data.pesanan.TindakanPesanan
import id.desainajadulu.core.desain.TokenDad
import id.desainajadulu.core.desain.komponen.FormatRupiah
import id.desainajadulu.core.desain.komponen.KartuDad
import id.desainajadulu.core.desain.komponen.TombolKedua
import id.desainajadulu.fitur.pesanan.R
import id.desainajadulu.fitur.pesanan.model.garisWaktu
import id.desainajadulu.fitur.pesanan.model.tanggalPanjang
import id.desainajadulu.fitur.pesanan.model.waktuRiwayat

/** Kartu-kartu isi detail pesanan (TASK-040): kepala, pekerjaan per jalur, garis waktu, dan catatan. */

@Composable
internal fun JudulBagian(teks: String) {
    Text(teks, style = MaterialTheme.typography.titleMedium, modifier = Modifier.semantics { heading() })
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

@Composable
internal fun KartuKepala(pesanan: DetailPesanan) {
    KartuDad(Modifier.fillMaxWidth()) {
        Row(verticalAlignment = Alignment.CenterVertically) {
            Text(pesanan.judul, style = MaterialTheme.typography.titleLarge, modifier = Modifier.weight(1f))
            if (pesanan.terlambat) LencanaTerlambat()
        }
        Row(
            horizontalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j2),
            verticalAlignment = Alignment.CenterVertically
        ) {
            Text(
                namaJalur(pesanan.jalur),
                style = MaterialTheme.typography.labelMedium,
                color = MaterialTheme.colorScheme.onSurfaceVariant
            )
            ChipStatusKode(pesanan.status)
        }
        BarisNilai(stringResource(R.string.pesanan_pelanggan), pesanan.pelanggan.nama)
        BarisNilai(
            stringResource(R.string.pesanan_tenggat_label),
            pesanan.tenggat?.let(::tanggalPanjang) ?: stringResource(R.string.pesanan_tanpa_tenggat)
        )
        BarisNilai(
            stringResource(R.string.pesanan_pj_label),
            pesanan.penanggungJawab?.nama ?: stringResource(R.string.pesanan_belum_ada)
        )
        Text(
            pesanan.penawaran?.let { stringResource(R.string.pesanan_dari_penawaran, it.nomor, it.versi) }
                ?: stringResource(R.string.pesanan_dari_kasir),
            style = MaterialTheme.typography.bodySmall,
            color = MaterialTheme.colorScheme.onSurfaceVariant
        )
    }
}

@Composable
internal fun KartuPekerjaan(
    pekerjaan: Pekerjaan,
    tindakan: List<TindakanPesanan>,
    tindakanBerjalan: TindakanPesanan?,
    onPilihTindakan: (TindakanPesanan) -> Unit
) {
    KartuDad(Modifier.fillMaxWidth()) {
        Row(verticalAlignment = Alignment.CenterVertically) {
            Text(
                stringResource(R.string.pesanan_jalur_kartu, namaJalur(pekerjaan.jalur)),
                style = MaterialTheme.typography.titleSmall,
                modifier = Modifier.weight(1f)
            )
            ChipStatusKode(pekerjaan.status)
        }
        pekerjaan.penanggungJawab?.let {
            Text(stringResource(R.string.pesanan_pj, it.nama), style = MaterialTheme.typography.bodySmall)
        }
        pekerjaan.item.forEach { BarisItem(it) }
        tindakan.forEach { t -> TombolTindakan(t, tindakanBerjalan, onPilihTindakan) }
    }
}

@Composable
private fun BarisItem(item: ItemPekerjaan) {
    HorizontalDivider()
    Row(Modifier.fillMaxWidth()) {
        Column(Modifier.weight(1f)) {
            Text(item.nama, style = MaterialTheme.typography.bodyMedium)
            item.spesifikasi?.let {
                Text(it, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
            }
            Text(item.jumlah, style = MaterialTheme.typography.bodySmall)
        }
        item.subtotalRp?.let { Text(FormatRupiah.teks(it), style = MaterialTheme.typography.bodyMedium) }
    }
}

@Composable
internal fun TombolTindakan(
    t: TindakanPesanan,
    tindakanBerjalan: TindakanPesanan?,
    onPilih: (TindakanPesanan) -> Unit,
    modifier: Modifier = Modifier
) {
    TombolKedua(
        teks = t.label,
        onKlik = { onPilih(t) },
        modifier = modifier.fillMaxWidth(),
        aktif = t.boleh,
        memuat = tindakanBerjalan == t,
        alasanNonaktif = t.alasanTidakBoleh
    )
}

@Composable
internal fun KartuGarisWaktu(pesanan: DetailPesanan) {
    KartuDad(Modifier.fillMaxWidth()) {
        JudulBagian(stringResource(R.string.pesanan_garis_waktu))
        garisWaktu(pesanan.riwayat).forEach { r ->
            Column {
                Row(
                    horizontalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j2),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    ChipStatusKode(r.status)
                    val jalur = r.jalur
                    if (pesanan.pekerjaan.size > 1 && jalur != null) {
                        Text(namaJalur(jalur), style = MaterialTheme.typography.labelMedium)
                    }
                }
                Text(
                    r.oleh?.let { stringResource(R.string.pesanan_waktu_oleh, waktuRiwayat(r.pada), it.nama) }
                        ?: waktuRiwayat(r.pada),
                    style = MaterialTheme.typography.bodySmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant
                )
                r.catatan?.let { Text(it, style = MaterialTheme.typography.bodySmall) }
            }
        }
    }
}

@Composable
internal fun KartuCatatan(catatan: String?, draf: String?) {
    KartuDad(Modifier.fillMaxWidth()) {
        JudulBagian(stringResource(R.string.pesanan_catatan))
        Text(
            catatan ?: stringResource(R.string.pesanan_catatan_kosong),
            style = MaterialTheme.typography.bodyMedium,
            color = if (catatan ==
                null
            ) {
                MaterialTheme.colorScheme.onSurfaceVariant
            } else {
                MaterialTheme.colorScheme.onSurface
            }
        )
        if (draf != null) Text(stringResource(R.string.pesanan_draf, draf), style = MaterialTheme.typography.bodySmall)
    }
}
