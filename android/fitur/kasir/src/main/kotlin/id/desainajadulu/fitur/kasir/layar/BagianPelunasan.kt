package id.desainajadulu.fitur.kasir.layar

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.AssistChip
import androidx.compose.material3.FilterChip
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import id.desainajadulu.core.data.kasir.InvoicePelunasan
import id.desainajadulu.core.data.kasir.TagihanPelunasan
import id.desainajadulu.core.desain.TokenDad
import id.desainajadulu.core.desain.WarnaStatusDad
import id.desainajadulu.core.desain.komponen.FormatRupiah
import id.desainajadulu.core.desain.komponen.KartuDad
import id.desainajadulu.core.desain.komponen.KerangkaMemuat
import id.desainajadulu.core.desain.komponen.KolomRupiah
import id.desainajadulu.core.desain.komponen.LayarGalat
import id.desainajadulu.fitur.kasir.R
import id.desainajadulu.fitur.kasir.model.HitungBayar
import id.desainajadulu.fitur.kasir.model.MasalahPelunasan
import id.desainajadulu.fitur.kasir.model.MetodeBayar

/** Tagihan pesanan: ringkasan, invoice terbuka, isian bayar, dan serah terima; tombol Terima menempel di bawah. */
@Composable
internal fun HalamanTagihan(keadaan: KeadaanPelunasan, model: PelunasanViewModel, modifier: Modifier) {
    val tagihan = keadaan.tagihan
    when {
        tagihan == null && keadaan.galatTagihan != null -> LayarGalat(
            keterangan = keadaan.galatTagihan.pesan ?: stringResource(R.string.pelunasan_galat_tagihan),
            onCobaLagi = { model.muatTagihan(isiUlangNominal = true) },
            memuat = keadaan.memuatTagihan,
            modifier = modifier
        )
        tagihan == null -> KerangkaMemuat(modifier.padding(TokenDad.Jarak.j4), jumlahBaris = 4)
        else -> Column(modifier) {
            Column(
                Modifier.weight(
                    1f
                ).fillMaxWidth().verticalScroll(rememberScrollState()).padding(horizontal = TokenDad.Jarak.j4),
                horizontalAlignment = Alignment.CenterHorizontally
            ) {
                Column(
                    Modifier.widthIn(max = LEBAR_ISI_PELUNASAN_MAKS).fillMaxWidth().padding(bottom = TokenDad.Jarak.j4),
                    verticalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j4)
                ) {
                    KartuPesananPelunasan(tagihan)
                    KartuRingkasanPelunasan(tagihan)
                    DaftarInvoicePelunasan(tagihan.invoice)
                    if (tagihan.bolehBayar) {
                        IsianPelunasanKasir(keadaan, model)
                    } else {
                        tagihan.alasanTidakBolehBayar?.let {
                            KotakPelunasan(it, WarnaStatusDad.menunggu.latar, WarnaStatusDad.menunggu.teks)
                        }
                    }
                    BarisSerahTerima(tagihan)
                }
            }
            if (tagihan.bolehBayar) TombolTerima(keadaan, model::kirim)
        }
    }
}

@Composable
private fun KartuPesananPelunasan(tagihan: TagihanPelunasan) {
    KartuDad(Modifier.fillMaxWidth()) {
        Row(verticalAlignment = Alignment.CenterVertically) {
            Text(
                tagihan.pesanan.nomor,
                style = MaterialTheme.typography.titleMedium,
                fontWeight = FontWeight.Bold,
                modifier = Modifier.weight(1f)
            )
            ChipStatusPelunasan(tagihan.pesanan.status)
        }
        Text(
            tagihan.pesanan.pelanggan ?: stringResource(R.string.pelunasan_tanpa_pelanggan),
            style = MaterialTheme.typography.bodyMedium,
            color = MaterialTheme.colorScheme.onSurfaceVariant
        )
    }
}

@Composable
private fun KartuRingkasanPelunasan(tagihan: TagihanPelunasan) {
    val r = tagihan.ringkasan
    KartuDad(Modifier.fillMaxWidth()) {
        BarisNilai(stringResource(R.string.pelunasan_total), r.totalRp)
        // Tanpa warna status: warna teks chip tidak cukup kontras di atas kartu tema gelap.
        BarisNilai(stringResource(R.string.pelunasan_terverifikasi), r.terverifikasiRp)
        if (r.menungguRp > 0) BarisNilai(stringResource(R.string.pelunasan_menunggu), r.menungguRp)
        if (r.kelebihanRp > 0) BarisNilai(stringResource(R.string.pelunasan_kelebihan_tercatat), r.kelebihanRp)
        Text(
            stringResource(R.string.pelunasan_sisa),
            style = MaterialTheme.typography.titleSmall,
            modifier = Modifier.padding(top = TokenDad.Jarak.j2)
        )
        Text(
            FormatRupiah.teks(r.sisaRp),
            style = MaterialTheme.typography.displaySmall,
            fontWeight = FontWeight.Bold,
            color = MaterialTheme.colorScheme.primary
        )
    }
}

@Composable
private fun BarisNilai(label: String, nilaiRp: Long) {
    Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
        Text(
            label,
            style = MaterialTheme.typography.bodyMedium,
            color = MaterialTheme.colorScheme.onSurfaceVariant,
            modifier = Modifier.weight(1f)
        )
        Text(FormatRupiah.teks(nilaiRp), style = MaterialTheme.typography.bodyLarge, fontWeight = FontWeight.Medium)
    }
}

@Composable
private fun DaftarInvoicePelunasan(invoice: List<InvoicePelunasan>) {
    if (invoice.isEmpty()) return
    Column(verticalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j2)) {
        Text(stringResource(R.string.pelunasan_invoice_judul), style = MaterialTheme.typography.titleSmall)
        invoice.forEach { inv ->
            KartuDad(Modifier.fillMaxWidth()) {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Column(Modifier.weight(1f)) {
                        Text(inv.nomor, style = MaterialTheme.typography.titleSmall, fontWeight = FontWeight.Bold)
                        Text(
                            stringResource(
                                R.string.pelunasan_invoice_rincian,
                                labelJenisInvoice(inv.jenis),
                                FormatRupiah.teks(inv.nominalRp)
                            ),
                            style = MaterialTheme.typography.bodySmall,
                            color = MaterialTheme.colorScheme.onSurfaceVariant
                        )
                    }
                    Text(
                        stringResource(R.string.pelunasan_sisa_singkat, FormatRupiah.teks(inv.sisaRp)),
                        style = MaterialTheme.typography.bodyMedium,
                        fontWeight = FontWeight.Bold
                    )
                }
            }
        }
    }
}

@Composable
private fun labelJenisInvoice(jenis: String): String = when (jenis) {
    "DP" -> stringResource(R.string.pelunasan_jenis_dp)
    "TERMIN" -> stringResource(R.string.pelunasan_jenis_termin)
    "PELUNASAN" -> stringResource(R.string.pelunasan_jenis_pelunasan)
    else -> jenis
}

@Composable
private fun IsianPelunasanKasir(keadaan: KeadaanPelunasan, model: PelunasanViewModel) {
    val tagihan = keadaan.tagihan ?: return
    val sisa = tagihan.ringkasan.sisaRp
    val aktif = !keadaan.memproses
    PilihanMetodePelunasan(keadaan.metode, aktif, model::pilihMetode)
    Column(verticalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j2)) {
        KolomRupiah(
            nilai = keadaan.nominalRp,
            onNilaiBerubah = model::ubahNominal,
            label = stringResource(R.string.pelunasan_nominal),
            pesanGalat = if (keadaan.masalah == MasalahPelunasan.KELEBIHAN_TANPA_PELANGGAN) {
                stringResource(R.string.pelunasan_alasan_kelebihan_tanpa_pelanggan)
            } else {
                null
            },
            aktif = aktif,
            modifier = Modifier.fillMaxWidth()
        )
        AssistChip(
            onClick = { model.ubahNominal(sisa) },
            enabled = aktif,
            label = { Text(stringResource(R.string.pelunasan_chip_sisa, FormatRupiah.teks(sisa))) }
        )
    }
    if (keadaan.kelebihanRp > 0 && tagihan.bolehKelebihan) {
        KotakPelunasan(
            stringResource(R.string.pelunasan_info_kelebihan, FormatRupiah.teks(keadaan.kelebihanRp)),
            WarnaStatusDad.dikerjakan.latar,
            WarnaStatusDad.dikerjakan.teks
        )
    }
    if (keadaan.metode == MetodeBayar.TUNAI) {
        IsianTunaiPelunasan(keadaan, model)
    } else {
        KotakPelunasan(
            stringResource(R.string.pelunasan_info_non_tunai),
            WarnaStatusDad.menunggu.latar,
            WarnaStatusDad.menunggu.teks
        )
    }
}

@Composable
private fun PilihanMetodePelunasan(terpilih: MetodeBayar, aktif: Boolean, onPilih: (MetodeBayar) -> Unit) {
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
                    enabled = aktif,
                    label = { Text(labelMetode(metode)) }
                )
            }
        }
    }
}

@Composable
private fun IsianTunaiPelunasan(keadaan: KeadaanPelunasan, model: PelunasanViewModel) {
    val nominal = keadaan.nominalRp ?: 0
    val aktif = !keadaan.memproses
    Column(verticalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j2)) {
        KolomRupiah(
            nilai = keadaan.diterimaRp,
            onNilaiBerubah = model::ubahDiterima,
            label = stringResource(R.string.kasir_diterima),
            pesanGalat = keadaan.diterimaRp?.takeIf { it < nominal }?.let {
                stringResource(R.string.kasir_galat_kurang, FormatRupiah.teks(nominal - it))
            },
            aktif = aktif,
            modifier = Modifier.fillMaxWidth()
        )
        FlowRow(horizontalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j2)) {
            HitungBayar.saranNominal(nominal).forEachIndexed { indeks, saran ->
                AssistChip(
                    onClick = { model.ubahDiterima(saran) },
                    enabled = aktif,
                    label = {
                        Text(
                            if (indeks ==
                                0
                            ) {
                                stringResource(R.string.kasir_uang_pas)
                            } else {
                                FormatRupiah.teks(saran)
                            }
                        )
                    }
                )
            }
        }
    }
    keadaan.kembalianRp?.let { KotakKembalian(it) }
}
