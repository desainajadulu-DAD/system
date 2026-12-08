package id.desainajadulu.internal.layar

import androidx.activity.compose.BackHandler
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.SnackbarHostState
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.unit.dp
import id.desainajadulu.core.data.akses.Pengguna
import id.desainajadulu.core.desain.LayarSambutan
import id.desainajadulu.core.desain.TokenDad
import id.desainajadulu.core.desain.komponen.DialogKonfirmasi
import id.desainajadulu.core.desain.komponen.TombolKedua
import id.desainajadulu.core.desain.komponen.VisualSnackbarDad
import id.desainajadulu.core.umum.formatTanggal
import id.desainajadulu.internal.R
import id.desainajadulu.internal.navigasi.PeranInternal
import java.time.Instant
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch

/** Batas lebar tombol di layar lebar (tablet), sama dengan lebar formulir layar akses. */
private val LEBAR_TOMBOL_MAKSIMAL = 480.dp

/** Penanda uji kartu akun di layar Lainnya. */
internal const val TAG_KARTU_AKUN = "kartu_akun"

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

/**
 * Menu Lainnya: akun yang sedang masuk dan tombol keluar dari akun. Keluar menghapus sesi, PIN, dan sidik jari
 * di HP ini, jadi selalu dikonfirmasi dulu. [peran] `null` berarti kode peran belum dikenal aplikasi.
 */
@Composable
fun LayarLainnya(pengguna: Pengguna, peran: PeranInternal?, onKeluarAkun: () -> Unit) {
    var tanyaKeluar by rememberSaveable { mutableStateOf(false) }
    Column(Modifier.fillMaxSize().verticalScroll(rememberScrollState())) {
        BilahAtas(judul = stringResource(R.string.menu_lainnya))
        Column(
            modifier = Modifier.padding(horizontal = TokenDad.Jarak.j4).widthIn(max = LEBAR_TOMBOL_MAKSIMAL),
            verticalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j2)
        ) {
            Text(
                text = stringResource(R.string.lainnya_akun),
                style = MaterialTheme.typography.labelLarge,
                color = MaterialTheme.colorScheme.onSurfaceVariant
            )
            KartuAkun(
                nama = pengguna.nama,
                peran = peran?.let { stringResource(it.label) } ?: pengguna.peran
            )
            TombolKedua(
                teks = stringResource(R.string.lainnya_keluar),
                onKlik = { tanyaKeluar = true },
                modifier = Modifier.padding(top = TokenDad.Jarak.j4).fillMaxWidth()
            )
        }
    }
    if (tanyaKeluar) {
        DialogKonfirmasi(
            judul = stringResource(R.string.lainnya_keluar_judul),
            isi = stringResource(R.string.lainnya_keluar_isi),
            teksKonfirmasi = stringResource(R.string.lainnya_keluar_konfirmasi),
            onKonfirmasi = {
                tanyaKeluar = false
                onKeluarAkun()
            },
            onTutup = { tanyaKeluar = false }
        )
    }
}

/** Kartu akun bergaris tipis: nama sebagai teks utama, peran sebagai teks sekunder (keputusan I9). */
@Composable
private fun KartuAkun(nama: String, peran: String) {
    Surface(
        modifier = Modifier.fillMaxWidth().testTag(TAG_KARTU_AKUN),
        shape = RoundedCornerShape(TokenDad.Sudut.sedang),
        border = BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant)
    ) {
        Column(
            modifier = Modifier.padding(TokenDad.Jarak.j4),
            verticalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j1)
        ) {
            Text(text = nama, style = MaterialTheme.typography.titleMedium)
            Text(
                text = stringResource(R.string.lainnya_peran, peran),
                style = MaterialTheme.typography.bodyMedium,
                color = MaterialTheme.colorScheme.onSurfaceVariant
            )
        }
    }
}
