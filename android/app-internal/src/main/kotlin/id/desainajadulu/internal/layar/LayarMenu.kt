package id.desainajadulu.internal.layar

import androidx.activity.compose.BackHandler
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.selection.selectable
import androidx.compose.foundation.selection.selectableGroup
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.RadioButton
import androidx.compose.material3.SnackbarHostState
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.Role
import id.desainajadulu.core.desain.LayarSambutan
import id.desainajadulu.core.desain.TokenDad
import id.desainajadulu.core.desain.komponen.VisualSnackbarDad
import id.desainajadulu.core.umum.formatTanggal
import id.desainajadulu.internal.R
import id.desainajadulu.internal.navigasi.PeranInternal
import java.time.Instant
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch

/** Jeda tekan kembali kedua di Beranda agar aplikasi keluar. */
const val JEDA_KELUAR_MS = 2_000L

/** Beranda: tekan kembali sekali menampilkan pesan, tekan lagi dalam [JEDA_KELUAR_MS] menutup aplikasi. */
@Composable
fun LayarBeranda(sekarang: Instant, statusSnackbar: SnackbarHostState, onKeluar: () -> Unit) {
    var siapKeluar by remember { mutableStateOf(false) }
    val pesan = stringResource(R.string.keluar_tekan_lagi)
    BackHandler { if (siapKeluar) onKeluar() else siapKeluar = true }
    LaunchedEffect(siapKeluar) {
        if (siapKeluar) {
            // Snackbar lain ditutup dulu agar petunjuk keluar tidak mengantre lalu batal sebelum tampil.
            statusSnackbar.currentSnackbarData?.dismiss()
            val tampil = launch { statusSnackbar.showSnackbar(VisualSnackbarDad(pesan)) }
            delay(JEDA_KELUAR_MS)
            tampil.cancel()
            siapKeluar = false
        }
    }
    LayarSambutan(
        judul = stringResource(R.string.sambutan_judul),
        keterangan = stringResource(R.string.sambutan_keterangan),
        tanggal = stringResource(R.string.sambutan_tanggal, formatTanggal(sekarang))
    )
}

/** Layar awal menu yang isinya dibuat di task fitur berikutnya. */
@Composable
fun LayarSegera(judul: String, keterangan: String) {
    Column(Modifier.fillMaxSize()) {
        BilahAtas(judul = judul)
        Text(
            text = keterangan,
            style = MaterialTheme.typography.bodyLarge,
            modifier = Modifier.padding(TokenDad.Jarak.j4)
        )
    }
}

/** Menu Lainnya. Sementara berisi pemilih peran contoh untuk meninjau isi menu per peran. */
@Composable
fun LayarLainnya(peran: PeranInternal, onPilihPeran: (PeranInternal) -> Unit) {
    Column(Modifier.fillMaxSize().verticalScroll(rememberScrollState())) {
        BilahAtas(judul = stringResource(R.string.menu_lainnya))
        Text(
            text = stringResource(R.string.lainnya_peran_contoh),
            style = MaterialTheme.typography.titleMedium,
            modifier = Modifier.padding(horizontal = TokenDad.Jarak.j4)
        )
        Text(
            text = stringResource(R.string.lainnya_peran_keterangan),
            style = MaterialTheme.typography.bodyMedium,
            modifier = Modifier.padding(horizontal = TokenDad.Jarak.j4, vertical = TokenDad.Jarak.j2)
        )
        Column(Modifier.selectableGroup()) {
            PeranInternal.entries.forEach { pilihan ->
                Row(
                    modifier =
                    Modifier
                        .fillMaxWidth()
                        .heightIn(min = TokenDad.Jarak.areaSentuhMinimal)
                        .selectable(selected = pilihan == peran, role = Role.RadioButton) { onPilihPeran(pilihan) }
                        .padding(horizontal = TokenDad.Jarak.j4),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    RadioButton(selected = pilihan == peran, onClick = null)
                    Text(stringResource(pilihan.label), modifier = Modifier.padding(start = TokenDad.Jarak.j3))
                }
            }
        }
    }
}
