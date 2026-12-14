package id.desainajadulu.fitur.pesanan.layar

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ColumnScope
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import id.desainajadulu.core.data.pesanan.DetailPesanan
import id.desainajadulu.core.data.pesanan.PembayaranPesanan
import id.desainajadulu.core.desain.TokenDad
import id.desainajadulu.core.desain.WarnaStatusDad
import id.desainajadulu.core.desain.komponen.KartuDad
import id.desainajadulu.core.umum.formatRupiah
import id.desainajadulu.fitur.pesanan.R

private val UKURAN_TITIK = 14.dp
private val UKURAN_TITIK_SEKARANG = 20.dp

/**
 * Urutan langkah yang ditampilkan sebagai "belum" di garis waktu (PRD 5.2, jalur utama tanpa cabang). Hanya untuk
 * tampilan: perpindahan sebenarnya diputuskan server.
 */
private val LANGKAH_TAMPIL = listOf(
    "MENUNGGU_DP",
    "PROSES_DESAIN",
    "MENUNGGU_PERSETUJUAN_DESAIN",
    "PRODUKSI",
    "QC",
    "MENUNGGU_PELUNASAN",
    "SIAP_DISERAHKAN",
    "SELESAI"
)

/** Langkah yang belum dilalui sesudah [status]; perbaikan kembali ke QC, status akhir tidak punya langkah lagi. */
internal fun langkahBerikutnya(status: String, sisaRp: Long?): List<String> {
    val acuan = if (status == "PERBAIKAN") "PRODUKSI" else status
    val indeks = LANGKAH_TAMPIL.indexOf(acuan)
    if (indeks < 0) return emptyList()
    return LANGKAH_TAMPIL.drop(indeks + 1).filterNot { it == "MENUNGGU_PELUNASAN" && sisaRp == 0L }
}

@Composable
private fun KartuBagian(judul: String?, isi: @Composable ColumnScope.() -> Unit) {
    KartuDad(modifier = Modifier.fillMaxWidth()) {
        Column(verticalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j3)) {
            if (judul != null) {
                Text(judul, style = MaterialTheme.typography.titleMedium, modifier = Modifier.semantics { heading() })
            }
            isi()
        }
    }
}

@Composable
internal fun KartuKepala(p: DetailPesanan, draf: String?) = KartuBagian(judul = null) {
    Text(p.pelanggan, style = MaterialTheme.typography.headlineSmall)
    FlowRow(
        horizontalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j2),
        verticalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j2)
    ) {
        ChipStatusKode(p.status)
        LencanaJalur(p.jalur)
        if (p.terlambat) LencanaTerlambat(p.hariTerlambat)
    }
    HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant)
    Row(horizontalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j4)) {
        Nilai(
            stringResource(R.string.psn_tenggat_label),
            p.tenggat?.let(::tanggalPenuh) ?: stringResource(R.string.psn_tanpa_tenggat),
            Modifier.weight(1f)
        )
        Nilai(
            stringResource(R.string.psn_pj_label),
            p.penanggungJawab?.nama ?: stringResource(R.string.psn_tanpa_pj),
            Modifier.weight(1f)
        )
    }
    Text(
        p.catatan?.let { stringResource(R.string.psn_catatan, it) } ?: stringResource(R.string.psn_catatan_kosong),
        style = MaterialTheme.typography.bodyMedium
    )
    if (draf != null) Text(stringResource(R.string.psn_draf, draf), style = MaterialTheme.typography.bodyMedium)
}

@Composable
private fun Nilai(label: String, nilai: String, modifier: Modifier = Modifier) {
    Column(modifier.semantics(mergeDescendants = true) { }) {
        Text(label, style = MaterialTheme.typography.labelMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
        Text(nilai, style = MaterialTheme.typography.titleSmall)
    }
}

@Composable
internal fun KartuGarisWaktu(p: DetailPesanan) = KartuBagian(stringResource(R.string.psn_garis_waktu)) {
    p.riwayat.forEachIndexed { i, r ->
        val sekarang = i == p.riwayat.lastIndex
        val nama = labelStatus(r.status)
        val bacaan = if (sekarang) {
            stringResource(R.string.psn_langkah_bacaan_sekarang, nama)
        } else {
            stringResource(R.string.psn_langkah_bacaan_lewat, nama, waktuPendek(r.pada))
        }
        LangkahGarisWaktu(
            nama = nama,
            keterangan = if (sekarang) stringResource(R.string.psn_sekarang) else waktuPendek(r.pada),
            jenis = if (sekarang) JenisLangkah.SEKARANG else JenisLangkah.LEWAT,
            bacaan = bacaan
        )
    }
    langkahBerikutnya(p.status, p.pembayaran?.sisaRp).forEach { s ->
        val nama = labelStatus(s)
        LangkahGarisWaktu(nama, null, JenisLangkah.NANTI, stringResource(R.string.psn_langkah_bacaan_nanti, nama))
    }
}

private enum class JenisLangkah { LEWAT, SEKARANG, NANTI }

@Composable
private fun LangkahGarisWaktu(nama: String, keterangan: String?, jenis: JenisLangkah, bacaan: String) {
    val skema = MaterialTheme.colorScheme
    val warnaTitik = when (jenis) {
        JenisLangkah.LEWAT -> WarnaStatusDad.dikerjakan.teks
        JenisLangkah.SEKARANG -> WarnaStatusDad.dikerjakan.garis
        JenisLangkah.NANTI -> skema.outlineVariant
    }
    Row(
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j3),
        modifier = Modifier.fillMaxWidth().clearAndSetSemantics { contentDescription = bacaan }
    ) {
        Box(Modifier.size(UKURAN_TITIK_SEKARANG), contentAlignment = Alignment.Center) {
            val ukuran = if (jenis == JenisLangkah.SEKARANG) UKURAN_TITIK_SEKARANG else UKURAN_TITIK
            Box(Modifier.size(ukuran).background(warnaTitik, CircleShape))
        }
        Text(
            nama,
            style = MaterialTheme.typography.bodyLarge,
            fontWeight = if (jenis == JenisLangkah.SEKARANG) FontWeight.Bold else null,
            color = if (jenis == JenisLangkah.NANTI) skema.onSurfaceVariant else skema.onSurface,
            modifier = Modifier.weight(1f)
        )
        if (keterangan != null) {
            Text(
                keterangan,
                style = MaterialTheme.typography.bodySmall,
                color = if (jenis == JenisLangkah.SEKARANG) WarnaStatusDad.dikerjakan.teks else skema.onSurfaceVariant
            )
        }
    }
}

@Composable
internal fun KartuItem(p: DetailPesanan) = KartuBagian(stringResource(R.string.psn_item)) {
    p.pekerjaan.forEach { kerja ->
        Text(
            stringResource(judulJalur(kerja.jalur)),
            style = MaterialTheme.typography.labelLarge,
            color = MaterialTheme.colorScheme.onSurfaceVariant
        )
        kerja.item.forEach { item ->
            Row(
                verticalAlignment = Alignment.CenterVertically,
                modifier = Modifier
                    .fillMaxWidth()
                    .background(MaterialTheme.colorScheme.surfaceContainer, RoundedCornerShape(TokenDad.Sudut.sedang))
                    .padding(TokenDad.Jarak.j3)
                    .semantics(mergeDescendants = true) { }
            ) {
                Column(Modifier.weight(1f)) {
                    Text(item.nama, style = MaterialTheme.typography.titleSmall)
                    Text(item.jumlah, style = MaterialTheme.typography.bodyMedium)
                }
                ChipStatusKode(kerja.status)
            }
        }
    }
}

@Composable
internal fun KartuPembayaran(b: PembayaranPesanan) = KartuBagian(stringResource(R.string.psn_pembayaran)) {
    BarisUang(stringResource(R.string.psn_total), b.totalRp)
    BarisUang(stringResource(R.string.psn_terverifikasi), b.terverifikasiRp, warna = WarnaStatusDad.dikerjakan.teks)
    HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant)
    BarisUang(stringResource(R.string.psn_sisa), b.sisaRp, tebal = true)
    if (b.menungguVerifikasi > 0) {
        Lencana(
            stringResource(R.string.psn_menunggu_verifikasi, b.menungguVerifikasi),
            WarnaStatusDad.menunggu,
            Modifier.fillMaxWidth()
        )
    }
}

@Composable
private fun BarisUang(
    label: String,
    nilai: Long,
    warna: androidx.compose.ui.graphics.Color = MaterialTheme.colorScheme.onSurface,
    tebal: Boolean = false
) {
    Row(Modifier.fillMaxWidth().semantics(mergeDescendants = true) { }) {
        Text(label, style = MaterialTheme.typography.bodyLarge, modifier = Modifier.weight(1f))
        Text(
            formatRupiah(nilai),
            style = if (tebal) MaterialTheme.typography.titleMedium else MaterialTheme.typography.bodyLarge,
            color = warna
        )
    }
}
