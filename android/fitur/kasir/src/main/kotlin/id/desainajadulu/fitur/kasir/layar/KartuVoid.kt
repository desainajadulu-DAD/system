package id.desainajadulu.fitur.kasir.layar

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
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextDecoration
import androidx.compose.ui.unit.dp
import id.desainajadulu.core.data.kasir.PengajuanVoid
import id.desainajadulu.core.data.kasir.TransaksiSesi
import id.desainajadulu.core.desain.TokenDad
import id.desainajadulu.core.desain.WarnaStatus
import id.desainajadulu.core.desain.WarnaStatusDad
import id.desainajadulu.core.desain.komponen.FormatRupiah
import id.desainajadulu.core.desain.komponen.KartuDad
import id.desainajadulu.core.desain.komponen.TombolKedua
import id.desainajadulu.core.desain.komponen.TombolUtama
import id.desainajadulu.fitur.kasir.R
import id.desainajadulu.fitur.kasir.model.MetodeBayar
import java.time.OffsetDateTime
import java.time.format.DateTimeFormatter

private val FORMAT_JAM = DateTimeFormatter.ofPattern("HH.mm")

/** Jam WIB dari waktu ISO kontrak; teks asli bila tidak terbaca. */
internal fun jamVoid(iso: String): String =
    runCatching { OffsetDateTime.parse(iso).format(FORMAT_JAM) }.getOrDefault(iso)

@Composable
internal fun labelMetodeKode(kode: String): String =
    MetodeBayar.entries.firstOrNull { it.name == kode }?.let { labelMetode(it) } ?: kode

@Composable
private fun labelPeranPenyetuju(kode: String): String =
    if (kode == "OWNER") stringResource(R.string.void_peran_owner) else stringResource(R.string.void_peran_manager)

/** Kartu satu transaksi sesi: transaksi asal tetap tampil, dicoret bila sudah dibatalkan. */
@Composable
internal fun KartuTransaksiSesi(
    transaksi: TransaksiSesi,
    memproses: Boolean,
    sibuk: Boolean,
    onAjukan: () -> Unit,
    modifier: Modifier = Modifier
) {
    KartuDad(modifier = modifier.fillMaxWidth().padding(horizontal = TokenDad.Jarak.j4, vertical = TokenDad.Jarak.j1)) {
        Row(horizontalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j3), verticalAlignment = Alignment.Top) {
            Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j1)) {
                Text(
                    transaksi.pelanggan ?: stringResource(R.string.void_umum),
                    style = MaterialTheme.typography.titleMedium,
                    modifier = Modifier.semantics { heading() }
                )
                Text(
                    "${transaksi.nomor} · ${jamVoid(transaksi.dibuatPada)} · ${labelMetodeKode(transaksi.metode)}",
                    style = MaterialTheme.typography.bodySmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant
                )
            }
            Text(
                FormatRupiah.teks(transaksi.totalRp),
                style = MaterialTheme.typography.titleMedium,
                fontWeight = FontWeight.Bold,
                textDecoration = if (transaksi.dibatalkan) TextDecoration.LineThrough else null
            )
        }
        Column(
            Modifier.padding(top = TokenDad.Jarak.j2),
            verticalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j2)
        ) {
            Text(transaksi.ringkasanBarang, style = MaterialTheme.typography.bodyMedium)
            transaksi.pengajuanVoid?.let { RincianVoid(it) }
        }
        if (transaksi.bolehDiajukanVoid) {
            TombolKedua(
                teks = stringResource(R.string.void_aksi_ajukan),
                onKlik = onAjukan,
                aktif = !sibuk || memproses,
                modifier = Modifier.fillMaxWidth().padding(top = TokenDad.Jarak.j3)
            )
        }
    }
}

/** Kartu pengajuan yang menunggu keputusan. Tombol hanya untuk penyetuju yang sah menurut server (N21). */
@Composable
internal fun KartuPengajuanVoid(
    pengajuan: PengajuanVoid,
    memproses: Boolean,
    sibuk: Boolean,
    onSetujui: () -> Unit,
    onTolak: () -> Unit,
    modifier: Modifier = Modifier
) {
    val t = pengajuan.transaksi
    KartuDad(modifier = modifier.fillMaxWidth().padding(horizontal = TokenDad.Jarak.j4, vertical = TokenDad.Jarak.j1)) {
        Row(horizontalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j3), verticalAlignment = Alignment.Top) {
            Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j1)) {
                Text(t.nomor, style = MaterialTheme.typography.titleMedium, modifier = Modifier.semantics { heading() })
                Text(
                    "${jamVoid(t.dibuatPada)} · ${labelMetodeKode(t.metode)}",
                    style = MaterialTheme.typography.bodySmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant
                )
            }
            Text(
                FormatRupiah.teks(t.totalRp),
                style = MaterialTheme.typography.titleMedium,
                fontWeight = FontWeight.Bold
            )
        }
        Column(
            Modifier.padding(top = TokenDad.Jarak.j2),
            verticalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j2)
        ) {
            RincianVoid(pengajuan)
        }
        if (pengajuan.bolehDiputuskan) {
            Column(
                Modifier.fillMaxWidth().padding(top = TokenDad.Jarak.j3),
                verticalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j2)
            ) {
                TombolUtama(
                    teks = stringResource(R.string.void_aksi_setujui),
                    onKlik = onSetujui,
                    aktif = !sibuk || memproses,
                    memuat = memproses,
                    modifier = Modifier.fillMaxWidth()
                )
                TombolKedua(
                    teks = stringResource(R.string.void_aksi_tolak),
                    onKlik = onTolak,
                    aktif = !sibuk,
                    modifier = Modifier.fillMaxWidth()
                )
            }
        } else {
            Text(
                stringResource(R.string.void_bukan_penyetuju, labelPeranPenyetuju(pengajuan.peranPenyetuju)),
                style = MaterialTheme.typography.bodySmall,
                color = MaterialTheme.colorScheme.onSurfaceVariant,
                modifier = Modifier.padding(top = TokenDad.Jarak.j2)
            )
        }
    }
}

/** Status, alasan, pengaju, dan keputusan satu pengajuan void. */
@Composable
private fun RincianVoid(v: PengajuanVoid) {
    ChipVoid(v)
    Text(stringResource(R.string.void_alasan_pengajuan, v.alasan), style = MaterialTheme.typography.bodyMedium)
    InfoKecil(stringResource(R.string.void_diajukan_oleh, v.diajukanOleh.nama, jamVoid(v.diajukanPada)))
    v.keputusan?.let { k ->
        InfoKecil(stringResource(R.string.void_diputuskan_oleh, k.oleh.nama, jamVoid(k.pada)))
        k.catatan?.let { InfoKecil(stringResource(R.string.void_catatan_tolak, it)) }
    }
    v.uangDikembalikanRp?.let {
        Text(
            stringResource(R.string.void_uang_dikembalikan, FormatRupiah.teks(it)),
            style = MaterialTheme.typography.bodyMedium,
            fontWeight = FontWeight.SemiBold
        )
    }
    if (v.status ==
        "MENUNGGU"
    ) {
        InfoKecil(stringResource(R.string.void_menunggu_info, labelPeranPenyetuju(v.peranPenyetuju)))
    }
}

@Composable
private fun InfoKecil(teks: String) {
    Text(teks, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
}

@Composable
private fun ChipVoid(v: PengajuanVoid) {
    val (nama, warna) = labelDanWarnaVoid(v)
    val bacaan = stringResource(R.string.void_status_pembacaan, nama)
    Surface(
        color = warna.latar,
        contentColor = warna.teks,
        shape = RoundedCornerShape(TokenDad.Sudut.kecil),
        border = BorderStroke(1.dp, warna.garis),
        modifier = Modifier.clearAndSetSemantics { contentDescription = bacaan }
    ) {
        Text(
            nama,
            style = MaterialTheme.typography.labelMedium,
            modifier = Modifier.padding(horizontal = TokenDad.Jarak.j2, vertical = 2.dp)
        )
    }
}

/** Warna status mengikuti arah visual: dibatalkan = draf (abu), menunggu = kuning, ditolak = merah. */
@Composable
private fun labelDanWarnaVoid(v: PengajuanVoid): Pair<String, WarnaStatus> = when (v.status) {
    "MENUNGGU" ->
        stringResource(R.string.void_status_menunggu, labelPeranPenyetuju(v.peranPenyetuju)) to WarnaStatusDad.menunggu
    "DISETUJUI" -> stringResource(R.string.void_status_disetujui) to WarnaStatusDad.draf
    "DITOLAK" -> stringResource(R.string.void_status_ditolak) to WarnaStatusDad.bermasalah
    else -> stringResource(R.string.void_status_kedaluwarsa) to WarnaStatusDad.draf
}
