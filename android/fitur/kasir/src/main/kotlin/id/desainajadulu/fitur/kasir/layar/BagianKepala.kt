package id.desainajadulu.fitur.kasir.layar

import androidx.annotation.DrawableRes
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.foundation.text.input.TextFieldLineLimits
import androidx.compose.foundation.text.input.TextFieldState
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import id.desainajadulu.core.data.kasir.IndikatorKasir
import id.desainajadulu.core.desain.TokenDad
import id.desainajadulu.core.desain.WarnaStatus
import id.desainajadulu.core.desain.WarnaStatusDad
import id.desainajadulu.core.desain.komponen.FormatRupiah
import id.desainajadulu.core.desain.komponen.TandaLogoDad
import id.desainajadulu.fitur.kasir.R

private val LEBAR_KOLOM_CARI = 340.dp
private val UKURAN_LOGO_HP = 40.dp
private val UKURAN_LOGO_SPANDUK_LEBAR = 96.dp
private val UKURAN_LOGO_SPANDUK_HP = 64.dp
private val UKURAN_HIASAN_LEBAR = 220.dp
private val UKURAN_HIASAN_HP = 150.dp

/**
 * Kepala kasir: sapaan untuk kasir yang login dan kolom cari. Di HP logo DAD tampil di samping sapaan
 * karena tidak ada bilah samping bermerek. Label "Data contoh" tampil selama harga belum resmi.
 */
@Composable
internal fun KepalaKasir(namaKasir: String?, kataCari: TextFieldState, lebar: Boolean) {
    val gayaSapaan = if (lebar) MaterialTheme.typography.headlineMedium else MaterialTheme.typography.titleLarge
    val sapaan =
        @Composable {
            Row(verticalAlignment = Alignment.CenterVertically) {
                if (!lebar) {
                    TandaLogoDad(ukuran = UKURAN_LOGO_HP)
                    Box(Modifier.size(TokenDad.Jarak.j3))
                }
                Column {
                    Text(
                        if (namaKasir.isNullOrBlank()) {
                            stringResource(R.string.kasir_sapa_tanpa_nama)
                        } else {
                            stringResource(R.string.kasir_sapa, namaKasir)
                        },
                        style = gayaSapaan,
                        fontWeight = FontWeight.ExtraBold,
                        modifier = Modifier.semantics { heading() }
                    )
                    Text(
                        stringResource(R.string.kasir_sapa_keterangan),
                        style = MaterialTheme.typography.bodyMedium,
                        color = MaterialTheme.colorScheme.onSurfaceVariant
                    )
                }
            }
        }
    if (lebar) {
        Row(verticalAlignment = Alignment.CenterVertically) {
            Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j2)) {
                sapaan()
                LabelDataContoh()
            }
            KolomCari(kataCari, Modifier.widthIn(max = LEBAR_KOLOM_CARI))
        }
    } else {
        Column(verticalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j3)) {
            sapaan()
            KolomCari(kataCari, Modifier.fillMaxWidth())
            LabelDataContoh()
        }
    }
}

/** Kolom cari berbentuk pil dengan ikon kaca pembesar, seperti kolom cari aplikasi kasir modern. */
@Composable
private fun KolomCari(kataCari: TextFieldState, modifier: Modifier = Modifier) {
    val label = stringResource(R.string.kasir_cari_label)
    val skema = MaterialTheme.colorScheme
    Surface(
        shape = CircleShape,
        color = skema.surfaceContainerLowest,
        border = BorderStroke(1.dp, skema.outlineVariant),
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
                lineLimits = TextFieldLineLimits.SingleLine,
                textStyle = MaterialTheme.typography.bodyLarge.copy(color = skema.onSurface),
                cursorBrush = SolidColor(skema.primary),
                modifier =
                Modifier
                    .weight(1f)
                    .padding(start = TokenDad.Jarak.j3)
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
        }
    }
}

/**
 * Spanduk ungu bermerek di atas daftar produk. Isinya keadaan kasir yang nyata (saldo awal dan jumlah transaksi
 * sesi ini), bukan promo karangan: promo dan diskon menunggu aturan dari Owner.
 */
@Composable
internal fun SpandukKasir(
    saldoAwalRp: Long,
    jumlahTransaksi: Int,
    lebar: Boolean,
    onTutupKasir: () -> Unit,
    onBukaAntrean: (() -> Unit)? = null,
    onBukaVoid: (() -> Unit)? = null,
    onBukaPelunasan: (() -> Unit)? = null
) {
    val warna = warnaMerekKasir()
    Box(
        Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(SUDUT_KARTU_KASIR))
            .background(warna.gradasi)
    ) {
        HiasanMerek(warna, if (lebar) UKURAN_HIASAN_LEBAR else UKURAN_HIASAN_HP)
        Row(
            modifier = Modifier.padding(if (lebar) TokenDad.Jarak.j6 else TokenDad.Jarak.j5),
            verticalAlignment = Alignment.CenterVertically
        ) {
            Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j2)) {
                PilStatus(stringResource(R.string.kasir_spanduk_status), warna)
                Text(
                    stringResource(R.string.kasir_spanduk_judul),
                    style = if (lebar) MaterialTheme.typography.headlineSmall else MaterialTheme.typography.titleLarge,
                    fontWeight = FontWeight.ExtraBold,
                    color = warna.teks
                )
                if (lebar) {
                    Text(
                        stringResource(R.string.kasir_spanduk_isi),
                        style = MaterialTheme.typography.bodyMedium,
                        color = warna.teks
                    )
                }
                Text(
                    stringResource(
                        R.string.kasir_spanduk_ringkasan,
                        FormatRupiah.teks(saldoAwalRp),
                        jumlahTransaksi
                    ),
                    style = MaterialTheme.typography.labelLarge,
                    fontWeight = FontWeight.Bold,
                    color = warna.teks
                )
                BarisTombolSpanduk(warna, onTutupKasir, onBukaAntrean, onBukaVoid, onBukaPelunasan)
            }
            Box(Modifier.size(TokenDad.Jarak.j4))
            TandaLogoDad(
                ukuran = if (lebar) UKURAN_LOGO_SPANDUK_LEBAR else UKURAN_LOGO_SPANDUK_HP,
                dekoratif = true
            )
        }
    }
}

/** Pil kecil di atas permukaan bermerek, dengan titik oranye sebagai penanda kasir aktif. */
@Composable
internal fun PilStatus(teks: String, warna: WarnaMerekKasir) {
    Row(
        modifier =
        Modifier
            .clip(CircleShape)
            .background(warna.teks.copy(alpha = ALFA_PIL))
            .padding(horizontal = TokenDad.Jarak.j3, vertical = TokenDad.Jarak.j1),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j2)
    ) {
        Box(Modifier.size(TokenDad.Jarak.j2).clip(CircleShape).background(warna.aksen))
        Text(teks, style = MaterialTheme.typography.labelMedium, fontWeight = FontWeight.Bold, color = warna.teks)
    }
}

private const val ALFA_PIL = 0.16f

/** Tombol pil putih di spanduk untuk masuk ke tutup kasir (KSR-06). */
/** Tutup kasir dan, bila peran boleh, buka antrean pesanan (TASK-116). Baris turun ke bawah bila layar sempit. */
@Composable
private fun BarisTombolSpanduk(
    warna: WarnaMerekKasir,
    onTutupKasir: () -> Unit,
    onBukaAntrean: (() -> Unit)?,
    onBukaVoid: (() -> Unit)?,
    onBukaPelunasan: (() -> Unit)?
) {
    FlowRow(
        modifier = Modifier.padding(top = TokenDad.Jarak.j2),
        horizontalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j2),
        verticalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j2)
    ) {
        TombolSpanduk(
            warna,
            R.drawable.kasir_ikon_kunci,
            stringResource(R.string.kasir_tutup_tombol),
            onTutupKasir
        )
        // Antrean pesanan kasir (TASK-116): nomor ambil yang sedang dikerjakan dan siap diambil.
        onBukaAntrean?.let {
            TombolSpanduk(
                warna,
                R.drawable.kasir_ikon_siap_ambil,
                stringResource(R.string.kasir_buka_antrean),
                it
            )
        }
        // Void transaksi sesi ini dan persetujuannya (TASK-117).
        onBukaVoid?.let {
            TombolSpanduk(warna, R.drawable.kasir_ikon_kunci, stringResource(R.string.kasir_buka_void), it)
        }
        // Pelunasan pesanan proyek di kasir (TASK-118).
        onBukaPelunasan?.let {
            TombolSpanduk(warna, R.drawable.kasir_ikon_dompet, stringResource(R.string.kasir_pelunasan), it)
        }
    }
}

@Composable
private fun TombolSpanduk(warna: WarnaMerekKasir, @DrawableRes ikon: Int, teks: String, onKlik: () -> Unit) {
    val skema = MaterialTheme.colorScheme
    Row(
        modifier =
        Modifier
            .heightIn(min = TokenDad.Jarak.areaSentuhMinimal)
            .clip(CircleShape)
            .background(warna.teks)
            .clickable(role = Role.Button, onClick = onKlik)
            .padding(horizontal = TokenDad.Jarak.j4),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j2)
    ) {
        Icon(painterResource(ikon), contentDescription = null, tint = skema.primary)
        Text(
            teks,
            style = MaterialTheme.typography.labelLarge,
            fontWeight = FontWeight.Bold,
            color = skema.primary
        )
    }
}

/**
 * Indikator dasar KSR-05: pesanan siap diambil dan jatuh tempo hari ini. Setiap ubin memakai ikon, angka,
 * dan label sekaligus, bukan warna saja. Saldo pelanggan yang dilayani menyusul di TASK-114.
 */
@Composable
internal fun BarisIndikator(indikator: IndikatorKasir) {
    Row(horizontalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j3), modifier = Modifier.fillMaxWidth()) {
        UbinIndikator(
            ikon = R.drawable.kasir_ikon_siap_ambil,
            angka = indikator.siapDiambil,
            label = stringResource(R.string.kasir_indikator_siap_diambil),
            warna = WarnaStatusDad.selesai,
            modifier = Modifier.weight(1f)
        )
        UbinIndikator(
            ikon = R.drawable.kasir_ikon_jadwal,
            angka = indikator.jatuhTempoHariIni,
            label = stringResource(R.string.kasir_indikator_jatuh_tempo),
            warna = WarnaStatusDad.menunggu,
            modifier = Modifier.weight(1f)
        )
    }
}

@Composable
private fun UbinIndikator(
    @DrawableRes ikon: Int,
    angka: Int,
    label: String,
    warna: WarnaStatus,
    modifier: Modifier = Modifier
) {
    val skema = MaterialTheme.colorScheme
    Surface(
        shape = RoundedCornerShape(SUDUT_KARTU_KASIR),
        color = skema.surfaceContainerLowest,
        border = BorderStroke(1.dp, skema.outlineVariant),
        modifier = modifier.semantics(mergeDescendants = true) {}
    ) {
        Row(
            modifier = Modifier.padding(TokenDad.Jarak.j3),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j3)
        ) {
            Box(
                Modifier.size(UKURAN_IKON_INDIKATOR).clip(CircleShape).background(warna.latar),
                contentAlignment = Alignment.Center
            ) {
                Icon(painterResource(ikon), contentDescription = null, tint = warna.teks)
            }
            Column {
                Text(
                    angka.toString(),
                    style = MaterialTheme.typography.titleLarge,
                    fontWeight = FontWeight.ExtraBold
                )
                Text(label, style = MaterialTheme.typography.bodySmall, color = skema.onSurfaceVariant)
            }
        }
    }
}

private val UKURAN_IKON_INDIKATOR = 40.dp
