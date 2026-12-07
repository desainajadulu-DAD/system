package id.desainajadulu.core.desain.komponen

import android.content.res.Configuration
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ColumnScope
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.input.rememberTextFieldState
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.SheetValue
import androidx.compose.material3.Snackbar
import androidx.compose.material3.SnackbarDuration
import androidx.compose.material3.SnackbarHost
import androidx.compose.material3.SnackbarHostState
import androidx.compose.material3.SnackbarResult
import androidx.compose.material3.SnackbarVisuals
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.rememberBottomSheetState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.tooling.preview.Preview
import androidx.compose.ui.unit.dp
import id.desainajadulu.core.desain.R
import id.desainajadulu.core.desain.TokenDad
import kotlinx.coroutines.launch

private val UKURAN_CENTANG_SNACKBAR = 20.dp

// ---------------------------------------------------------------------------------------------
// Snackbar
// ---------------------------------------------------------------------------------------------

/** Isi snackbar DAD; [berhasil] menambahkan tanda centang. */
data class VisualSnackbarDad(
    override val message: String,
    override val actionLabel: String? = null,
    override val duration: SnackbarDuration = SnackbarDuration.Short,
    val berhasil: Boolean = false
) : SnackbarVisuals {
    override val withDismissAction: Boolean = false
}

/**
 * Menampilkan snackbar dengan tombol Batalkan (undo) setelah aksi yang bisa dibatalkan.
 * Mengembalikan `true` bila pengguna menekan Batalkan sebelum snackbar hilang.
 */
suspend fun SnackbarHostState.tampilkanDenganBatalkan(pesan: String, teksBatalkan: String): Boolean =
    showSnackbar(VisualSnackbarDad(pesan, teksBatalkan, SnackbarDuration.Long)) == SnackbarResult.ActionPerformed

/** Menampilkan snackbar keadaan Berhasil dengan tanda centang. */
suspend fun SnackbarHostState.tampilkanBerhasil(pesan: String) {
    showSnackbar(VisualSnackbarDad(pesan, berhasil = true))
}

/** Tempat snackbar DAD: latar `inverseSurface`, tombol aksi `inversePrimary` dengan area sentuh 48 dp. */
@Composable
fun HostSnackbarDad(status: SnackbarHostState, modifier: Modifier = Modifier) {
    SnackbarHost(hostState = status, modifier = modifier) { data ->
        val berhasil = (data.visuals as? VisualSnackbarDad)?.berhasil == true
        val warna = MaterialTheme.colorScheme
        Snackbar(
            modifier = Modifier.padding(TokenDad.Jarak.j3),
            action =
            data.visuals.actionLabel?.let { teksAksi ->
                {
                    TextButton(
                        onClick = data::performAction,
                        modifier = Modifier.heightIn(min = TokenDad.Jarak.areaSentuhMinimal),
                        colors = ButtonDefaults.textButtonColors(contentColor = warna.inversePrimary)
                    ) { Text(teksAksi) }
                }
            },
            shape = RoundedCornerShape(TokenDad.Sudut.kecil),
            containerColor = warna.inverseSurface,
            contentColor = warna.inverseOnSurface
        ) {
            Row(
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j2)
            ) {
                if (berhasil) TandaCentang(Modifier.size(UKURAN_CENTANG_SNACKBAR), warna.inverseOnSurface)
                Text(data.visuals.message)
            }
        }
    }
}

// ---------------------------------------------------------------------------------------------
// Dialog
// ---------------------------------------------------------------------------------------------

/**
 * Dialog konfirmasi untuk aksi penting. Saat [memuat], tombol konfirmasi menampilkan indikator dan dialog
 * tidak bisa ditutup agar aksi tidak terputus. Tombol kembali HP menutup dialog (memanggil [onTutup]).
 */
@Composable
fun DialogKonfirmasi(
    judul: String,
    isi: String,
    teksKonfirmasi: String,
    onKonfirmasi: () -> Unit,
    onTutup: () -> Unit,
    modifier: Modifier = Modifier,
    memuat: Boolean = false,
    teksBatal: String = stringResource(R.string.dad_batal)
) {
    AlertDialog(
        onDismissRequest = { if (!memuat) onTutup() },
        confirmButton = { TombolTeks(teks = teksKonfirmasi, onKlik = onKonfirmasi, memuat = memuat) },
        dismissButton = { TombolTeks(teks = teksBatal, onKlik = onTutup, aktif = !memuat) },
        modifier = modifier,
        title = { Text(judul) },
        text = { Text(isi) },
        shape = RoundedCornerShape(TokenDad.Sudut.besar)
    )
}

/**
 * Dialog berbahaya untuk void, refund, dan pembatalan. Alasan wajib diisi: tombol konfirmasi berwarna `error`
 * dan nonaktif sampai alasan berisi selain spasi. [onKonfirmasi] menerima alasan yang sudah dirapikan.
 */
@Composable
fun DialogBerbahaya(
    judul: String,
    isi: String,
    teksKonfirmasi: String,
    onKonfirmasi: (alasan: String) -> Unit,
    onTutup: () -> Unit,
    modifier: Modifier = Modifier,
    memuat: Boolean = false,
    teksBatal: String = stringResource(R.string.dad_batal)
) {
    val alasan = rememberTextFieldState()
    val alasanRapi = alasan.text.trim().toString()
    AlertDialog(
        onDismissRequest = { if (!memuat) onTutup() },
        confirmButton = {
            TombolDasar(
                jenis = JenisTombol.BERBAHAYA,
                teks = teksKonfirmasi,
                onKlik = { onKonfirmasi(alasanRapi) },
                aktif = alasanRapi.isNotEmpty(),
                memuat = memuat,
                alasanNonaktif = stringResource(R.string.dad_alasan_wajib)
            )
        },
        dismissButton = { TombolTeks(teks = teksBatal, onKlik = onTutup, aktif = !memuat) },
        modifier = modifier,
        title = { Text(judul) },
        text = {
            Column(verticalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j3)) {
                Text(isi)
                KolomTeks(
                    status = alasan,
                    label = stringResource(R.string.dad_alasan),
                    petunjuk = stringResource(R.string.dad_alasan_petunjuk),
                    aktif = !memuat,
                    satuBaris = false
                )
            }
        },
        shape = RoundedCornerShape(TokenDad.Sudut.besar)
    )
}

// ---------------------------------------------------------------------------------------------
// Bottom sheet
// ---------------------------------------------------------------------------------------------

/**
 * Bottom sheet untuk detail cepat dan formulir pendek, bersudut ekstra besar.
 * Tombol Tutup, usapan ke bawah, ketuk di luar, dan tombol kembali HP semuanya memanggil [onTutup].
 */
@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun LembarBawahDad(
    judul: String,
    onTutup: () -> Unit,
    modifier: Modifier = Modifier,
    isi: @Composable ColumnScope.() -> Unit
) {
    val statusLembar =
        rememberBottomSheetState(
            initialValue = SheetValue.Hidden,
            enabledValues = setOf(SheetValue.Hidden, SheetValue.Expanded)
        )
    val cakupan = rememberCoroutineScope()
    ModalBottomSheet(
        onDismissRequest = onTutup,
        modifier = modifier,
        sheetState = statusLembar,
        shape = RoundedCornerShape(topStart = TokenDad.Sudut.ekstraBesar, topEnd = TokenDad.Sudut.ekstraBesar),
        containerColor = MaterialTheme.colorScheme.surfaceContainerLow
    ) {
        IsiLembarBawah(
            judul = judul,
            onTutup = {
                cakupan.launch { statusLembar.hide() }.invokeOnCompletion {
                    if (!statusLembar.isVisible) onTutup()
                }
            },
            isi = isi
        )
    }
}

@Composable
internal fun IsiLembarBawah(judul: String, onTutup: () -> Unit, isi: @Composable ColumnScope.() -> Unit) {
    Column(modifier = Modifier.padding(bottom = TokenDad.Jarak.j5)) {
        Row(
            modifier = Modifier.fillMaxWidth().padding(start = TokenDad.Jarak.j5, end = TokenDad.Jarak.j2),
            verticalAlignment = Alignment.CenterVertically
        ) {
            Text(
                text = judul,
                style = MaterialTheme.typography.titleLarge,
                modifier = Modifier.weight(1f).semantics { heading() }
            )
            TombolIkon(
                ikon = painterResource(R.drawable.dad_ikon_tutup),
                label = stringResource(R.string.dad_tutup),
                onKlik = onTutup
            )
        }
        Column(modifier = Modifier.padding(horizontal = TokenDad.Jarak.j5), content = isi)
    }
}

@Preview(name = "Snackbar - terang", showBackground = true)
@Preview(name = "Snackbar - gelap", showBackground = true, uiMode = Configuration.UI_MODE_NIGHT_YES)
@Composable
private fun PratinjauSnackbar() {
    LatarPratinjau {
        val warna = MaterialTheme.colorScheme
        KeadaanPratinjau(KeadaanKomponen.NORMAL) {
            Snackbar(
                action = { TextButton({}) { Text("Batalkan", color = warna.inversePrimary) } },
                containerColor = warna.inverseSurface,
                contentColor = warna.inverseOnSurface
            ) { Text("Pesanan diarsipkan") }
        }
        KeadaanPratinjau(KeadaanKomponen.BERHASIL) {
            Snackbar(containerColor = warna.inverseSurface, contentColor = warna.inverseOnSurface) {
                Row(horizontalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j2)) {
                    TandaCentang(Modifier.size(UKURAN_CENTANG_SNACKBAR), warna.inverseOnSurface)
                    Text("Pembayaran tercatat")
                }
            }
        }
    }
}

@Preview(name = "Dialog konfirmasi - terang", showBackground = true)
@Preview(name = "Dialog konfirmasi - gelap", showBackground = true, uiMode = Configuration.UI_MODE_NIGHT_YES)
@Composable
private fun PratinjauDialogKonfirmasi() {
    LatarPratinjau {
        DialogKonfirmasi("Kirim penawaran?", "Penawaran akan dikirim ke pelanggan.", "Kirim", {}, {})
    }
}

@Preview(name = "Dialog berbahaya - terang", showBackground = true)
@Preview(name = "Dialog berbahaya - gelap", showBackground = true, uiMode = Configuration.UI_MODE_NIGHT_YES)
@Composable
private fun PratinjauDialogBerbahaya() {
    LatarPratinjau {
        DialogBerbahaya("Batalkan pesanan?", "Pesanan DAD-0012 akan dibatalkan.", "Batalkan pesanan", {}, {})
    }
}

@Preview(name = "Bottom sheet - terang", showBackground = true)
@Preview(name = "Bottom sheet - gelap", showBackground = true, uiMode = Configuration.UI_MODE_NIGHT_YES)
@Composable
private fun PratinjauLembarBawah() {
    LatarPratinjau {
        Surface(
            shape = RoundedCornerShape(topStart = TokenDad.Sudut.ekstraBesar, topEnd = TokenDad.Sudut.ekstraBesar),
            color = MaterialTheme.colorScheme.surfaceContainerLow
        ) {
            IsiLembarBawah(judul = "Detail pesanan", onTutup = {}) {
                ChipStatus(StatusPesanan.PRODUKSI)
            }
        }
    }
}
