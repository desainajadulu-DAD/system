package id.desainajadulu.fitur.penawaran.layar

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.text.input.TextFieldState
import androidx.compose.material3.DatePicker
import androidx.compose.material3.DatePickerDialog
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.FilterChip
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedCard
import androidx.compose.material3.Text
import androidx.compose.material3.rememberDatePickerState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.runtime.snapshotFlow
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.LiveRegionMode
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.liveRegion
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.unit.dp
import id.desainajadulu.core.data.HasilData
import id.desainajadulu.core.data.KodeGalatKlien
import id.desainajadulu.core.data.penawaran.JalurPenawaran
import id.desainajadulu.core.data.penawaran.StatusPenawaran
import id.desainajadulu.core.desain.TokenDad
import id.desainajadulu.core.desain.komponen.TombolTeks
import id.desainajadulu.core.umum.LocaleIndonesia
import id.desainajadulu.fitur.penawaran.R
import java.time.Instant
import java.time.LocalDate
import java.time.ZoneOffset
import java.time.format.DateTimeFormatter

/** Label kode kontrak, format angka dan tanggal, dan pesan galat untuk layar inquiry dan penawaran. */
private val LABEL_KANAL = mapOf(
    "DATANG_LANGSUNG" to R.string.kanal_datang,
    "WA" to R.string.kanal_wa,
    "GMAPS" to R.string.kanal_gmaps,
    "IG" to R.string.kanal_ig,
    "TT" to R.string.kanal_tt,
    "FB" to R.string.kanal_fb,
    "YT" to R.string.kanal_yt,
    "SITUS" to R.string.kanal_situs,
    "TOKOPEDIA" to R.string.kanal_tokopedia,
    "REKOMENDASI" to R.string.kanal_rekomendasi,
    "LAINNYA" to R.string.kanal_lainnya
)

private val LABEL_JALUR = mapOf(
    JalurPenawaran.CETAK to R.string.jalur_cetak,
    JalurPenawaran.PROYEK to R.string.jalur_proyek
)

private val LABEL_STATUS = mapOf(
    StatusPenawaran.DRAF to R.string.penawaran_status_draf,
    StatusPenawaran.MENUNGGU_PERSETUJUAN_INTERNAL to R.string.penawaran_status_menunggu,
    StatusPenawaran.TERKIRIM to R.string.penawaran_status_terkirim,
    StatusPenawaran.DISETUJUI to R.string.penawaran_status_disetujui,
    StatusPenawaran.DITOLAK to R.string.penawaran_status_ditolak,
    StatusPenawaran.KEDALUWARSA to R.string.penawaran_status_kedaluwarsa
)

/** Kode yang belum dikenal versi aplikasi ini ditampilkan apa adanya, bukan membuat aplikasi berhenti. */
@Composable
private fun label(peta: Map<String, Int>, kode: String): String = peta[kode]?.let { stringResource(it) } ?: kode

@Composable
internal fun labelKanal(kode: String) = label(LABEL_KANAL, kode)

@Composable
internal fun labelJalur(kode: String) = label(LABEL_JALUR, kode)

@Composable
internal fun labelStatus(kode: String) = label(LABEL_STATUS, kode)

private val FORMAT_TANGGAL: DateTimeFormatter = DateTimeFormatter.ofPattern("d MMM yyyy", LocaleIndonesia)

/** `2026-12-28` → `28 Des 2026`; teks yang bukan tanggal ditampilkan apa adanya. */
internal fun tanggalPendek(iso: String): String = runCatching { LocalDate.parse(iso).format(FORMAT_TANGGAL) }
    .getOrDefault(iso)

/** Persen dari basis poin: 5000 → `50%`, 750 → `7,5%`. */
internal fun persenTeks(bp: Int): String {
    val utuh = bp / BP_PER_PERSEN
    val sisa = bp % BP_PER_PERSEN
    return if (sisa == 0) "$utuh%" else "$utuh,${sisa.toString().padStart(2, '0').trimEnd('0')}%"
}

/** `7,5` atau `7.5` → 750 basis poin; `null` bila bukan angka dengan paling banyak dua desimal. */
internal fun bacaPersen(teks: String): Int? {
    val bersih = teks.trim().replace(',', '.')
    if (!POLA_PERSEN.matches(bersih)) return null
    val bagian = bersih.split('.')
    val desimal = bagian.getOrNull(1).orEmpty().padEnd(2, '0')
    return bagian[0].toInt() * BP_PER_PERSEN + desimal.toInt()
}

private const val BP_PER_PERSEN = 100
private val POLA_PERSEN = Regex("""^\d{1,3}(\.\d{1,2})?$""")

@Composable
internal fun pesanGalatIsian(galat: GalatIsian, pendek: Int = R.string.inquiry_galat_wajib): String = stringResource(
    when (galat) {
        GalatIsian.WAJIB -> R.string.inquiry_galat_wajib
        GalatIsian.PENDEK -> pendek
        GalatIsian.TERLALU_PANJANG -> R.string.inquiry_galat_terlalu_panjang
        GalatIsian.TAUTAN_BUKAN_MAPS -> R.string.inquiry_galat_tautan
        GalatIsian.JAM_SALAH -> R.string.inquiry_galat_jam
        GalatIsian.ANGKA_SALAH -> R.string.inquiry_galat_angka
    }
)

@Composable
internal fun pesanGalat(galat: HasilData.Galat): String = galat.pesan ?: when (galat.kode) {
    KodeGalatKlien.JARINGAN_GAGAL -> stringResource(R.string.galat_jaringan)
    else -> galat.kode
}

internal val LEBAR_ISI_MAKSIMAL = 720.dp
