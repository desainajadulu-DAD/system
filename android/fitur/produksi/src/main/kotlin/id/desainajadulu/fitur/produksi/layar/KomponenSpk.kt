package id.desainajadulu.fitur.produksi.layar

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
import id.desainajadulu.core.data.spk.RingkasSpk
import id.desainajadulu.core.data.spk.StatusSpk
import id.desainajadulu.core.desain.TokenDad
import id.desainajadulu.core.desain.WarnaStatus
import id.desainajadulu.core.desain.WarnaStatusDad
import id.desainajadulu.core.desain.komponen.KartuDad
import id.desainajadulu.fitur.produksi.R
import id.desainajadulu.fitur.produksi.model.namaStatusSpk
import id.desainajadulu.fitur.produksi.model.tanggalSpk
import id.desainajadulu.fitur.produksi.model.warnaStatusSpk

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
            stringResource(R.string.prd_demo),
            style = MaterialTheme.typography.labelMedium,
            fontWeight = FontWeight.Bold,
            color = MaterialTheme.colorScheme.tertiary
        )
        Text(
            stringResource(R.string.prd_demo_keterangan),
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
    Text(teks, style = MaterialTheme.typography.titleSmall, modifier = modifier.semantics { heading() })
}

@Composable
internal fun Keterangan(teks: String, modifier: Modifier = Modifier) {
    Text(
        teks,
        style = MaterialTheme.typography.bodySmall,
        color = MaterialTheme.colorScheme.onSurfaceVariant,
        modifier = modifier
    )
}

/** Bilah progres tahap: teal saat berjalan, merah saat tertahan, hijau saat selesai. */
@Composable
internal fun BilahTahap(selesai: Int, total: Int, status: String, modifier: Modifier = Modifier) {
    val warna = warnaStatusSpk(status).takeUnless { status == StatusSpk.SIAP_DIKERJAKAN } ?: WarnaStatusDad.dikerjakan
    val bacaan = stringResource(R.string.prd_tahap_pembacaan, selesai, total)
    val ke = (selesai + 1).coerceAtMost(total)
    Column(modifier.semantics(mergeDescendants = true) { contentDescription = bacaan }) {
        Text(stringResource(R.string.prd_tahap_ke, ke, total), style = MaterialTheme.typography.labelMedium)
        LinearProgressIndicator(
            progress = { selesai.toFloat() / total },
            modifier = Modifier.fillMaxWidth().padding(top = TokenDad.Jarak.j1),
            color = warna.garis,
            trackColor = warna.latar
        )
    }
}

/** Kartu satu SPK di antrean (Stitch layar 1). Tanpa data uang: pelaksana tidak melihat harga. */
@Composable
internal fun KartuRingkasSpk(s: RingkasSpk, foto: FotoTertunda, onKlik: () -> Unit, modifier: Modifier = Modifier) {
    KartuDad(modifier = modifier.fillMaxWidth(), onKlik = onKlik) {
        Row(
            Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically
        ) {
            Text(s.nomor, style = MaterialTheme.typography.labelLarge, fontWeight = FontWeight.Bold)
            ChipWarna(stringResource(namaStatusSpk(s.status)), warnaStatusSpk(s.status))
        }
        Text(
            s.pesanan.judul,
            style = MaterialTheme.typography.titleMedium,
            maxLines = 2,
            overflow = TextOverflow.Ellipsis
        )
        Keterangan("${s.pesanan.nomor} · ${s.pesanan.pelanggan.nama}")
        BilahTahap(s.tahapSelesai, s.tahapTotal, s.status, Modifier.padding(top = TokenDad.Jarak.j1))
        FlowRow(
            horizontalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j2),
            verticalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j1)
        ) {
            Text(
                stringResource(R.string.prd_pj, s.penanggungJawab.joinToString { it.nama }),
                style = MaterialTheme.typography.bodySmall
            )
            Text(
                s.tenggat?.let { stringResource(R.string.prd_tenggat, tanggalSpk(it)) }
                    ?: stringResource(R.string.prd_tanpa_tenggat),
                style = MaterialTheme.typography.bodySmall
            )
            if (s.terlambat) ChipWarna(stringResource(R.string.prd_terlambat), WarnaStatusDad.bermasalah)
        }
        TandaFotoTertunda(foto)
    }
}

/** Tanda foto progres yang belum sampai server (oranye) atau ditolak permanen (merah). */
@Composable
internal fun TandaFotoTertunda(foto: FotoTertunda, modifier: Modifier = Modifier) {
    if (foto.menunggu == 0 && foto.gagal == 0) return
    FlowRow(modifier, horizontalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j2)) {
        if (foto.menunggu > 0) {
            ChipWarna(stringResource(R.string.prd_foto_menunggu, foto.menunggu), WarnaStatusDad.menunggu)
        }
        if (foto.gagal > 0) ChipWarna(stringResource(R.string.prd_foto_gagal, foto.gagal), WarnaStatusDad.bermasalah)
    }
}
