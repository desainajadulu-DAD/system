package id.desainajadulu.fitur.kasir.layar

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.AssistChip
import androidx.compose.material3.FilterChip
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import id.desainajadulu.core.desain.TokenDad
import id.desainajadulu.core.desain.WarnaStatusDad
import id.desainajadulu.core.desain.komponen.FormatRupiah
import id.desainajadulu.core.desain.komponen.KolomRupiah
import id.desainajadulu.core.desain.komponen.TombolUtama
import id.desainajadulu.fitur.kasir.R
import id.desainajadulu.fitur.kasir.model.HitungBayar
import id.desainajadulu.fitur.kasir.model.MetodeBayar

/** Pilih metode, isi uang diterima (tunai), lihat kembalian, lalu selesaikan. */
@Composable
fun BagianBayar(keadaan: KeadaanKasir, model: KasirViewModel, modifier: Modifier = Modifier) {
    val total = keadaan.keranjang.totalRp
    var pilihPelanggan by rememberSaveable { mutableStateOf(false) }
    if (pilihPelanggan) {
        LembarPilihPelanggan(keadaan.pelanggan, model.pelanggan, onTutup = { pilihPelanggan = false })
    }
    Column(modifier) {
        JudulBagian(judul = stringResource(R.string.kasir_bayar_judul), onKembali = { model.mundur() })
        Column(
            modifier =
            Modifier
                .weight(1f)
                .verticalScroll(rememberScrollState())
                .padding(horizontal = TokenDad.Jarak.j4),
            verticalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j4)
        ) {
            KotakTotal(total)
            KartuPelangganKasir(keadaan.pelanggan, aktif = !keadaan.memproses, onPilih = { pilihPelanggan = true })
            PilihanMetode(keadaan.metode, model::pilihMetode)
            if (keadaan.metode == MetodeBayar.TUNAI) {
                IsianTunai(keadaan, model)
            } else {
                KotakInfo(stringResource(R.string.kasir_info_non_tunai))
            }
        }
        TombolUtama(
            teks = stringResource(R.string.kasir_selesaikan),
            onKlik = model::selesaikan,
            aktif = keadaan.bisaSelesaikan || keadaan.memproses,
            memuat = keadaan.memproses,
            alasanNonaktif = stringResource(R.string.kasir_selesaikan_alasan),
            modifier = Modifier.fillMaxWidth().padding(TokenDad.Jarak.j4)
        )
    }
}

@Composable
private fun KotakTotal(total: Long) {
    Surface(
        color = MaterialTheme.colorScheme.primary,
        shape = MaterialTheme.shapes.large,
        modifier = Modifier.fillMaxWidth()
    ) {
        Column(Modifier.padding(TokenDad.Jarak.j5)) {
            Text(
                stringResource(R.string.kasir_total),
                style = MaterialTheme.typography.titleSmall,
                color = MaterialTheme.colorScheme.onPrimary
            )
            Text(
                FormatRupiah.teks(total),
                style = MaterialTheme.typography.displaySmall,
                fontWeight = FontWeight.Bold,
                color = MaterialTheme.colorScheme.onPrimary
            )
        }
    }
}

@Composable
private fun PilihanMetode(terpilih: MetodeBayar, onPilih: (MetodeBayar) -> Unit) {
    val label = stringResource(R.string.kasir_metode)
    Column(verticalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j2)) {
        Text(label, style = MaterialTheme.typography.titleSmall)
        Row(
            horizontalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j2),
            modifier = Modifier.semantics { contentDescription = label }
        ) {
            MetodeBayar.entries.forEach { metode ->
                FilterChip(
                    selected = metode == terpilih,
                    onClick = { onPilih(metode) },
                    label = { Text(labelMetode(metode)) }
                )
            }
        }
    }
}

@Composable
private fun IsianTunai(keadaan: KeadaanKasir, model: KasirViewModel) {
    val total = keadaan.keranjang.totalRp
    val diterima = keadaan.diterimaRp
    val galat =
        if (diterima != null && diterima < total) {
            stringResource(R.string.kasir_galat_kurang, FormatRupiah.teks(total - diterima))
        } else {
            null
        }
    KolomRupiah(
        nilai = diterima,
        onNilaiBerubah = model::ubahDiterima,
        label = stringResource(R.string.kasir_diterima),
        pesanGalat = galat,
        modifier = Modifier.fillMaxWidth()
    )
    FlowRow(horizontalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j2)) {
        HitungBayar.saranNominal(total).forEachIndexed { indeks, nominal ->
            AssistChip(
                onClick = { model.ubahDiterima(nominal) },
                label = {
                    Text(if (indeks == 0) stringResource(R.string.kasir_uang_pas) else FormatRupiah.teks(nominal))
                }
            )
        }
    }
    keadaan.kembalianRp?.let { kembalian ->
        Surface(color = WarnaStatusDad.selesai.latar, shape = MaterialTheme.shapes.medium) {
            Row(
                Modifier.fillMaxWidth().padding(TokenDad.Jarak.j4),
                verticalAlignment = Alignment.CenterVertically
            ) {
                Text(
                    stringResource(R.string.kasir_kembalian),
                    style = MaterialTheme.typography.titleMedium,
                    color = WarnaStatusDad.selesai.teks,
                    modifier = Modifier.weight(1f)
                )
                Text(
                    FormatRupiah.teks(kembalian),
                    style = MaterialTheme.typography.headlineSmall,
                    fontWeight = FontWeight.Bold,
                    color = WarnaStatusDad.selesai.teks
                )
            }
        }
    }
}

@Composable
private fun KotakInfo(teks: String) {
    Surface(color = WarnaStatusDad.menunggu.latar, shape = MaterialTheme.shapes.medium) {
        Text(
            teks,
            style = MaterialTheme.typography.bodyMedium,
            color = WarnaStatusDad.menunggu.teks,
            modifier = Modifier.padding(TokenDad.Jarak.j4)
        )
    }
}

@Composable
internal fun labelMetode(metode: MetodeBayar): String = when (metode) {
    MetodeBayar.TUNAI -> stringResource(R.string.kasir_metode_tunai)
    MetodeBayar.QRIS -> stringResource(R.string.kasir_metode_qris)
    MetodeBayar.TRANSFER -> stringResource(R.string.kasir_metode_transfer)
}
