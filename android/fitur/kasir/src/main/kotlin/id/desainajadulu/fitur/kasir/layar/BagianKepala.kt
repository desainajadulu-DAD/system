package id.desainajadulu.fitur.kasir.layar

import androidx.annotation.DrawableRes
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.interaction.collectIsFocusedAsState
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.foundation.text.input.TextFieldLineLimits
import androidx.compose.foundation.text.input.TextFieldState
import androidx.compose.foundation.text.input.clearText
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import id.desainajadulu.core.desain.R as RDesain
import id.desainajadulu.core.desain.TokenDad
import id.desainajadulu.core.desain.WarnaStatus
import id.desainajadulu.core.desain.WarnaStatusDad
import id.desainajadulu.core.desain.komponen.FormatRupiah
import id.desainajadulu.core.desain.komponen.TombolIkon
import id.desainajadulu.fitur.kasir.R

@Composable
internal fun KepalaKasir(namaKasir: String?, onTutup: () -> Unit) {
    BoxWithConstraints(Modifier.fillMaxWidth()) {
        val ringkas = maxWidth < 580.dp
        Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            if (!ringkas) {
                Box(
                    Modifier.size(44.dp).clip(MaterialTheme.shapes.medium).background(aksenKasir()),
                    contentAlignment = Alignment.Center
                ) {
                    Icon(
                        painterResource(R.drawable.kasir_ikon_keranjang),
                        null,
                        tint = MaterialTheme.colorScheme.onPrimary
                    )
                }
            }
            Column(Modifier.weight(1f)) {
                Text(
                    stringResource(if (ringkas) R.string.kasir_judul else R.string.kasir_judul_pos),
                    style = MaterialTheme.typography.titleLarge,
                    fontWeight = FontWeight.ExtraBold,
                    modifier = Modifier.semantics { heading() }
                )
                if (!namaKasir.isNullOrBlank()) {
                    Text(
                        stringResource(R.string.kasir_sapa, namaKasir),
                        style = MaterialTheme.typography.bodySmall,
                        color = MaterialTheme.colorScheme.onSurfaceVariant
                    )
                }
            }
            val status = WarnaStatusDad.selesai
            Surface(shape = MaterialTheme.shapes.small, color = status.latar) {
                Text(
                    stringResource(R.string.kasir_spanduk_status),
                    style = MaterialTheme.typography.labelMedium,
                    color = status.teks,
                    modifier = Modifier.padding(8.dp)
                )
            }
            OutlinedButton(
                onClick = onTutup,
                shape = MaterialTheme.shapes.medium,
                contentPadding = androidx.compose.foundation.layout.PaddingValues(horizontal = 12.dp)
            ) {
                Icon(painterResource(R.drawable.kasir_ikon_kunci), null, Modifier.size(16.dp))
                Text(stringResource(R.string.kasir_tutup_tombol), Modifier.padding(start = 4.dp))
            }
        }
    }
}

@Composable
internal fun RingkasanKasir(keadaan: KeadaanKasir) {
    val skema = MaterialTheme.colorScheme
    val ungu = WarnaStatus(skema.primaryContainer, skema.onPrimaryContainer, skema.primary)
    BoxWithConstraints(Modifier.fillMaxWidth()) {
        val lebarTeks = maxWidth / LocalDensity.current.fontScale.coerceAtLeast(1f)
        val jumlahKolom = if (lebarTeks >= 520.dp) 4 else 2
        val lebarIndikator = lebarTeks / jumlahKolom
        val denganIkon = lebarIndikator >= 156.dp
        val singkat = lebarIndikator < (if (denganIkon) 180.dp else 144.dp)
        FlowRow(
            maxItemsInEachRow = jumlahKolom,
            horizontalArrangement = Arrangement.spacedBy(8.dp),
            verticalArrangement = Arrangement.spacedBy(8.dp)
        ) {
            UbinIndikator(
                R.drawable.kasir_ikon_dompet,
                FormatRupiah.teks(keadaan.saldoAwalRp ?: 0),
                stringResource(R.string.kasir_saldo_laci),
                ungu,
                denganIkon,
                Modifier.weight(1f)
            )
            UbinIndikator(
                R.drawable.kasir_ikon_keranjang,
                keadaan.ringkasan.jumlahTransaksi.toString(),
                stringResource(R.string.kasir_transaksi_sesi),
                WarnaStatusDad.dikerjakan,
                denganIkon,
                Modifier.weight(1f)
            )
            keadaan.indikator?.let {
                UbinIndikator(
                    R.drawable.kasir_ikon_siap_ambil,
                    it.siapDiambil.toString(),
                    stringResource(R.string.kasir_indikator_siap_diambil),
                    WarnaStatusDad.selesai,
                    denganIkon,
                    Modifier.weight(1f)
                )
                UbinIndikator(
                    R.drawable.kasir_ikon_jadwal,
                    it.jatuhTempoHariIni.toString(),
                    stringResource(
                        if (singkat) R.string.kasir_tempo_ringkas else R.string.kasir_indikator_jatuh_tempo
                    ),
                    WarnaStatusDad.menunggu,
                    denganIkon,
                    Modifier.weight(1f)
                )
            }
        }
    }
}

@Composable
internal fun KolomCari(kataCari: TextFieldState, modifier: Modifier = Modifier) {
    val label = stringResource(R.string.kasir_cari_label)
    val interaksi = remember { MutableInteractionSource() }
    val fokus by interaksi.collectIsFocusedAsState()
    val skema = MaterialTheme.colorScheme
    Surface(
        shape = MaterialTheme.shapes.medium,
        color = skema.surfaceContainerLowest,
        border = if (fokus) BorderStroke(2.dp, skema.primary) else BorderStroke(1.dp, skema.outlineVariant),
        modifier = modifier
    ) {
        Row(
            modifier =
            Modifier
                .heightIn(min = TokenDad.Jarak.areaSentuhMinimal + TokenDad.Jarak.j1)
                .padding(horizontal = TokenDad.Jarak.j4),
            verticalAlignment = Alignment.CenterVertically
        ) {
            Icon(painterResource(R.drawable.kasir_ikon_cari), contentDescription = null, tint = skema.primary)
            BasicTextField(
                state = kataCari,
                interactionSource = interaksi,
                lineLimits = TextFieldLineLimits.SingleLine,
                textStyle = MaterialTheme.typography.bodyLarge.copy(color = skema.onSurface),
                cursorBrush = SolidColor(skema.primary),
                modifier =
                Modifier
                    .weight(1f)
                    .heightIn(min = TokenDad.Jarak.areaSentuhMinimal)
                    .padding(start = TokenDad.Jarak.j2)
                    .semantics { contentDescription = label },
                decorator = { isi ->
                    Box(contentAlignment = Alignment.CenterStart) {
                        if (kataCari.text.isEmpty()) {
                            Text(
                                stringResource(R.string.kasir_cari_petunjuk),
                                style = MaterialTheme.typography.bodyLarge,
                                color = skema.onSurfaceVariant,
                                maxLines = 1
                            )
                        }
                        isi()
                    }
                }
            )
            if (kataCari.text.isNotEmpty()) {
                TombolIkon(
                    ikon = painterResource(RDesain.drawable.dad_ikon_tutup),
                    label = stringResource(R.string.kasir_bersihkan_cari),
                    onKlik = { kataCari.clearText() }
                )
            }
        }
    }
}

@Composable
private fun UbinIndikator(
    @DrawableRes ikon: Int,
    angka: String,
    label: String,
    warna: WarnaStatus,
    denganIkon: Boolean,
    modifier: Modifier = Modifier
) {
    val skema = MaterialTheme.colorScheme
    Surface(
        shape = RoundedCornerShape(SUDUT_KARTU_KASIR),
        color = skema.surfaceContainerLowest,
        border = BorderStroke(1.dp, skema.outlineVariant),
        modifier = modifier.heightIn(min = if (denganIkon) 68.dp else 56.dp).semantics(mergeDescendants = true) {}
    ) {
        Row(
            modifier = Modifier.padding(TokenDad.Jarak.j2),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j2)
        ) {
            if (denganIkon) {
                Box(
                    Modifier.size(UKURAN_IKON_INDIKATOR).clip(MaterialTheme.shapes.small).background(warna.latar),
                    contentAlignment = Alignment.Center
                ) {
                    Icon(
                        painterResource(ikon),
                        contentDescription = null,
                        tint = warna.teks,
                        modifier = Modifier.size(20.dp)
                    )
                }
            }
            Column {
                Text(label, style = MaterialTheme.typography.labelSmall, color = skema.onSurfaceVariant)
                Text(
                    angka,
                    style = MaterialTheme.typography.titleMedium,
                    fontWeight = FontWeight.ExtraBold
                )
            }
        }
    }
}

private val UKURAN_IKON_INDIKATOR = 28.dp

/** Hanya tampilkan aksi yang disediakan navigasi untuk peran dan sesi ini. */
@Composable
internal fun AksiSesi(isi: IsiKasir, sesiId: String?) {
    FlowRow(horizontalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j2)) {
        isi.onBukaAntrean?.let { buka ->
            OutlinedButton(onClick = buka) { Text(stringResource(R.string.kasir_buka_antrean)) }
        }
        isi.onBukaVoid?.let { buka ->
            OutlinedButton(onClick = { buka(sesiId) }) { Text(stringResource(R.string.kasir_buka_void)) }
        }
        isi.onBukaPelunasan?.let { buka ->
            OutlinedButton(onClick = { buka(sesiId) }) { Text(stringResource(R.string.kasir_pelunasan)) }
        }
    }
}
