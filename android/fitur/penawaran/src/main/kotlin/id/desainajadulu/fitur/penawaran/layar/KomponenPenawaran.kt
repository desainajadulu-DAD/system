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
import androidx.compose.material3.Surface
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
import id.desainajadulu.core.data.penawaran.PersetujuanPenawaran
import id.desainajadulu.core.desain.TokenDad
import id.desainajadulu.core.desain.komponen.TombolTeks
import id.desainajadulu.fitur.penawaran.R
import java.time.Instant
import java.time.LocalDate
import java.time.ZoneOffset

/** Mengalirkan isi kolom teks ke ViewModel; isi awal tidak dihitung sebagai perubahan. */
@Composable
internal fun Selaraskan(status: TextFieldState, onUbah: (String) -> Unit) {
    LaunchedEffect(status) { snapshotFlow { status.text.toString() }.collect(onUbah) }
}

@Composable
internal fun TeksGalat(teks: String) {
    Text(
        teks,
        color = MaterialTheme.colorScheme.error,
        style = MaterialTheme.typography.bodyMedium,
        modifier = Modifier.semantics { liveRegion = LiveRegionMode.Polite }
    )
}

@Composable
internal fun JudulBagian(teks: String, modifier: Modifier = Modifier) {
    Text(teks, style = MaterialTheme.typography.titleSmall, modifier = modifier.semantics { heading() })
}

/** Deretan chip pilihan dengan judul dan galat; [terpilih] boleh lebih dari satu. */
@Composable
internal fun PilihanChip(
    judul: String,
    kode: List<String>,
    terpilih: Set<String>,
    label: @Composable (String) -> String,
    galat: String?,
    onPilih: (String) -> Unit,
    petunjuk: String? = null
) {
    Column(verticalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j2)) {
        JudulBagian(judul)
        petunjuk?.let { Text(it, style = MaterialTheme.typography.bodySmall) }
        FlowRow(horizontalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j2)) {
            kode.forEach { k ->
                FilterChip(
                    selected = k in terpilih,
                    onClick = { onPilih(k) },
                    label = { Text(label(k)) },
                    modifier = Modifier.heightIn(min = TokenDad.Jarak.areaSentuhMinimal)
                )
            }
        }
        galat?.let { TeksGalat(it) }
    }
}

/**
 * Kolom tanggal: menampilkan tanggal terpilih dan membuka pemilih tanggal Material. Nilainya `YYYY-MM-DD`.
 * Pemilih tanggal bekerja dalam UTC, jadi tanggal dibaca dalam UTC agar tidak bergeser sehari.
 */
@OptIn(ExperimentalMaterial3Api::class)
@Composable
internal fun KolomTanggal(
    label: String,
    nilai: String?,
    onPilih: (String) -> Unit,
    modifier: Modifier = Modifier,
    galat: String? = null
) {
    var terbuka by rememberSaveable { mutableStateOf(false) }
    Column(modifier, verticalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j1)) {
        OutlinedCard(onClick = { terbuka = true }, modifier = Modifier.fillMaxWidth()) {
            Row(
                Modifier
                    .fillMaxWidth()
                    .heightIn(min = TokenDad.Jarak.areaSentuhMinimal)
                    .padding(horizontal = TokenDad.Jarak.j4, vertical = TokenDad.Jarak.j2),
                verticalAlignment = Alignment.CenterVertically
            ) {
                Column(Modifier.weight(1f).semantics(mergeDescendants = true) {}) {
                    Text(label, style = MaterialTheme.typography.labelMedium)
                    Text(
                        nilai?.let(::tanggalPendek) ?: stringResource(R.string.pilih_tanggal),
                        style = MaterialTheme.typography.bodyLarge
                    )
                }
            }
        }
        galat?.let { TeksGalat(it) }
    }
    if (terbuka) {
        val awal = nilai?.let {
            runCatching { LocalDate.parse(it).atStartOfDay().toInstant(ZoneOffset.UTC) }.getOrNull()
        }
        val status = rememberDatePickerState(initialSelectedDateMillis = awal?.toEpochMilli())
        DatePickerDialog(
            onDismissRequest = { terbuka = false },
            confirmButton = {
                TombolTeks(teks = stringResource(R.string.pilih), onKlik = {
                    status.selectedDateMillis?.let {
                        onPilih(Instant.ofEpochMilli(it).atZone(ZoneOffset.UTC).toLocalDate().toString())
                    }
                    terbuka = false
                })
            },
            dismissButton = { TombolTeks(teks = stringResource(R.string.batal), onKlik = { terbuka = false }) }
        ) { DatePicker(state = status) }
    }
}

private const val STATUS_MENUNGGU = "MENUNGGU"
private const val STATUS_DITOLAK = "DITOLAK"

@Composable
internal fun ChipPersetujuan(a: PersetujuanPenawaran) {
    val teks = when (a.status) {
        STATUS_MENUNGGU -> stringResource(
            R.string.penawaran_persetujuan_menunggu,
            labelPeran(a.menungguPeran)
        )
        STATUS_DITOLAK -> stringResource(R.string.penawaran_persetujuan_ditolak, a.alasanDitolak.orEmpty())
        else -> stringResource(R.string.penawaran_persetujuan_disetujui)
    }
    LabelStatusPenawaran("${a.nomor} · $teks")
}

@Composable
private fun labelPeran(peran: String?): String = when (peran) {
    "OWNER" -> stringResource(R.string.penawaran_peran_owner)
    "MANAGER" -> stringResource(R.string.penawaran_peran_manager)
    else -> peran.orEmpty()
}

/** Keterangan status tanpa aksi, agar pembaca layar tidak menawarkan ketukan kosong. */
@Composable
internal fun LabelStatusPenawaran(teks: String) {
    Surface(shape = MaterialTheme.shapes.small, color = MaterialTheme.colorScheme.secondaryContainer) {
        Text(
            teks,
            modifier = Modifier.padding(horizontal = TokenDad.Jarak.j3, vertical = TokenDad.Jarak.j2),
            style = MaterialTheme.typography.labelLarge
        )
    }
}
