package id.desainajadulu.fitur.desain.layar

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ColumnScope
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import id.desainajadulu.core.data.desain.BerkasDesain
import id.desainajadulu.core.data.desain.RevisiDesain
import id.desainajadulu.core.data.desain.RingkasDesain
import id.desainajadulu.core.desain.TokenDad
import id.desainajadulu.core.desain.WarnaStatus
import id.desainajadulu.core.desain.WarnaStatusDad
import id.desainajadulu.core.desain.komponen.KartuDad
import id.desainajadulu.fitur.desain.R
import id.desainajadulu.fitur.desain.model.namaJalur
import id.desainajadulu.fitur.desain.model.namaStatusDesain
import id.desainajadulu.fitur.desain.model.tanggalDesain
import id.desainajadulu.fitur.desain.model.ukuranBerkas
import id.desainajadulu.fitur.desain.model.warnaStatusDesain

/** Lebar isi maksimal agar baris tidak terlalu panjang di tablet. */
internal val LEBAR_ISI_MAKS = 720.dp

/** Kerangka isi rincian: label DEMO, isi yang bisa digulir dengan lebar maksimal, dan bilah tombol bawah. */
@Composable
internal fun KerangkaIsi(
    demo: Boolean,
    tag: String,
    bawah: (@Composable ColumnScope.() -> Unit)? = null,
    isi: @Composable ColumnScope.() -> Unit
) {
    Column(Modifier.fillMaxSize()) {
        if (demo) LabelDemo()
        Column(
            Modifier.weight(1f).fillMaxWidth().verticalScroll(rememberScrollState()).testTag(tag),
            horizontalAlignment = Alignment.CenterHorizontally
        ) {
            Column(
                Modifier.widthIn(max = LEBAR_ISI_MAKS).fillMaxWidth().padding(TokenDad.Jarak.j4),
                verticalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j3),
                content = isi
            )
        }
        if (bawah != null) {
            Surface(tonalElevation = 2.dp, modifier = Modifier.fillMaxWidth()) {
                Column(
                    Modifier.fillMaxWidth().padding(TokenDad.Jarak.j4),
                    horizontalAlignment = Alignment.CenterHorizontally
                ) {
                    Column(
                        Modifier.widthIn(max = LEBAR_ISI_MAKS).fillMaxWidth(),
                        verticalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j2),
                        content = bawah
                    )
                }
            }
        }
    }
}

@Composable
internal fun LabelDemo(modifier: Modifier = Modifier) {
    Row(
        modifier = modifier.fillMaxWidth().padding(horizontal = TokenDad.Jarak.j4, vertical = TokenDad.Jarak.j1),
        horizontalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j2),
        verticalAlignment = Alignment.CenterVertically
    ) {
        Text(
            stringResource(R.string.dsn_demo),
            style = MaterialTheme.typography.labelMedium,
            fontWeight = FontWeight.Bold,
            color = MaterialTheme.colorScheme.tertiary
        )
        Text(
            stringResource(R.string.dsn_demo_keterangan),
            style = MaterialTheme.typography.bodySmall,
            color = MaterialTheme.colorScheme.onSurfaceVariant
        )
    }
}

/** Chip berwarna status; teksnya dibacakan pembaca layar apa adanya. */
@Composable
internal fun ChipWarna(teks: String, warna: WarnaStatus, modifier: Modifier = Modifier) {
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
internal fun JudulBagian(teks: String, modifier: Modifier = Modifier) {
    Text(
        teks,
        style = MaterialTheme.typography.titleSmall,
        modifier = modifier.semantics { heading() }
    )
}

/**
 * Bilah jatah revisi (DSN-03): hijau-teal selama di bawah jatah, merah bila melewati jatah, ditambah keterangan
 * menunggu biaya tambahan. Jatah yang belum diatur ditulis apa adanya, tidak ditebak.
 */
@Composable
internal fun BilahJatahRevisi(revisi: RevisiDesain, modifier: Modifier = Modifier) {
    val jatah = revisi.jatah
    val warna = if (revisi.diAtasJatah) WarnaStatusDad.bermasalah else WarnaStatusDad.dikerjakan
    val teks = if (jatah == null) {
        stringResource(R.string.dsn_revisi_tanpa_jatah, revisi.dipakai)
    } else {
        stringResource(R.string.dsn_revisi_jatah, revisi.dipakai, jatah)
    }
    val bacaan = if (jatah == null) teks else stringResource(R.string.dsn_revisi_pembacaan, revisi.dipakai, jatah)
    Column(modifier.semantics(mergeDescendants = true) { contentDescription = bacaan }) {
        Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
            Text(teks, style = MaterialTheme.typography.labelMedium, color = warna.teks)
            if (revisi.diAtasJatah) {
                Text(
                    stringResource(R.string.dsn_revisi_di_atas_jatah),
                    style = MaterialTheme.typography.labelMedium,
                    color = warna.teks
                )
            }
        }
        if (jatah != null && jatah > 0) {
            LinearProgressIndicator(
                progress = { (revisi.dipakai.toFloat() / jatah).coerceIn(0f, 1f) },
                modifier = Modifier.fillMaxWidth().padding(top = TokenDad.Jarak.j1),
                color = warna.garis,
                trackColor = warna.latar
            )
        }
        if (revisi.menungguBiayaTambahan) {
            Text(
                stringResource(R.string.dsn_revisi_menunggu_biaya),
                style = MaterialTheme.typography.bodySmall,
                color = WarnaStatusDad.bermasalah.teks,
                modifier = Modifier.padding(top = TokenDad.Jarak.j1)
            )
        }
    }
}

/** Kartu satu pekerjaan di antrean (Stitch layar 1). Tanpa data uang: desainer tidak melihat pembayaran. */
@Composable
internal fun KartuRingkasDesain(d: RingkasDesain, onKlik: () -> Unit, modifier: Modifier = Modifier) {
    KartuDad(modifier = modifier.fillMaxWidth(), onKlik = onKlik) {
        Row(
            Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically
        ) {
            Text(
                d.pesanan.nomor,
                style = MaterialTheme.typography.labelMedium,
                color = MaterialTheme.colorScheme.onSurfaceVariant
            )
            ChipWarna(stringResource(namaStatusDesain(d.status)), warnaStatusDesain(d.status))
        }
        Text(
            d.pesanan.judul,
            style = MaterialTheme.typography.titleMedium,
            maxLines = 2,
            overflow = TextOverflow.Ellipsis
        )
        Text(
            d.pesanan.pelanggan.nama,
            style = MaterialTheme.typography.bodyMedium,
            color = MaterialTheme.colorScheme.onSurfaceVariant
        )
        FlowRow(
            horizontalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j2),
            verticalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j1)
        ) {
            Text(
                if (d.versiTerakhir == 0) {
                    stringResource(R.string.dsn_belum_ada_versi)
                } else {
                    stringResource(R.string.dsn_versi_ke, d.versiTerakhir)
                },
                style = MaterialTheme.typography.bodySmall
            )
            Text(stringResource(namaJalur(d.jalur)), style = MaterialTheme.typography.bodySmall)
            Text(
                d.tenggat?.let { stringResource(R.string.dsn_tenggat, tanggalDesain(it)) }
                    ?: stringResource(R.string.dsn_tanpa_tenggat),
                style = MaterialTheme.typography.bodySmall
            )
            if (d.terlambat) ChipWarna(stringResource(R.string.dsn_terlambat), WarnaStatusDad.bermasalah)
        }
        BilahJatahRevisi(d.revisi, Modifier.padding(top = TokenDad.Jarak.j1))
    }
}

/** Satu berkas: nama, tipe, dan ukuran. Pratinjau gambar menyusul saat API berkas tersedia (TASK-049). */
@Composable
internal fun BarisBerkas(b: BerkasDesain, modifier: Modifier = Modifier) {
    Row(
        modifier.fillMaxWidth().padding(vertical = TokenDad.Jarak.j1),
        horizontalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j2),
        verticalAlignment = Alignment.CenterVertically
    ) {
        ChipWarna(
            stringResource(if (b.tipe == "application/pdf") R.string.dsn_tipe_pdf else R.string.dsn_tipe_gambar),
            WarnaStatusDad.draf
        )
        Text(
            b.nama,
            style = MaterialTheme.typography.bodyMedium,
            maxLines = 1,
            overflow = TextOverflow.Ellipsis,
            modifier = Modifier.weight(1f)
        )
        Text(
            ukuranBerkas(b.ukuranByte),
            style = MaterialTheme.typography.bodySmall,
            color = MaterialTheme.colorScheme.onSurfaceVariant
        )
    }
}
