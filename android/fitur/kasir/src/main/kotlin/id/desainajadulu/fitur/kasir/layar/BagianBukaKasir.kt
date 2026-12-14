package id.desainajadulu.fitur.kasir.layar

import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.runtime.staticCompositionLocalOf
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import id.desainajadulu.core.desain.TokenDad
import id.desainajadulu.core.desain.komponen.KartuDad
import id.desainajadulu.core.desain.komponen.KolomRupiah
import id.desainajadulu.core.desain.komponen.MerekDad
import id.desainajadulu.core.desain.komponen.TombolKedua
import id.desainajadulu.core.desain.komponen.TombolUtama
import id.desainajadulu.fitur.kasir.R

private val LEBAR_MAKSIMAL_FORMULIR = 480.dp

/** Buka kasir dengan saldo awal hasil hitung (KSR-01). Tanpa kasir dibuka tidak ada transaksi tunai. */
@Composable
fun BagianBukaKasir(
    onBuka: (Long) -> Unit,
    modifier: Modifier = Modifier,
    memproses: Boolean = false,
    onBukaVoid: (() -> Unit)? = null,
    onBukaLaporan: (() -> Unit)? = null
) {
    var saldo by rememberSaveable { mutableStateOf<Long?>(null) }
    Box(modifier.fillMaxWidth().verticalScroll(rememberScrollState()), contentAlignment = Alignment.TopCenter) {
        KartuDad(modifier = Modifier.widthIn(max = LEBAR_MAKSIMAL_FORMULIR).padding(TokenDad.Jarak.j4)) {
            MerekDad(
                warnaTeks = MaterialTheme.colorScheme.onSurface,
                modifier = Modifier.padding(bottom = TokenDad.Jarak.j4)
            )
            Text(
                stringResource(R.string.kasir_buka_judul),
                style = MaterialTheme.typography.titleLarge,
                fontWeight = FontWeight.ExtraBold
            )
            Text(
                stringResource(R.string.kasir_buka_keterangan),
                style = MaterialTheme.typography.bodyMedium,
                color = MaterialTheme.colorScheme.onSurfaceVariant,
                modifier = Modifier.padding(vertical = TokenDad.Jarak.j2)
            )
            KolomRupiah(
                nilai = saldo,
                onNilaiBerubah = { saldo = it },
                label = stringResource(R.string.kasir_buka_saldo),
                petunjuk = stringResource(R.string.kasir_buka_petunjuk),
                modifier = Modifier.fillMaxWidth()
            )
            TombolUtama(
                teks = stringResource(R.string.kasir_buka_tombol),
                onKlik = { saldo?.let(onBuka) },
                aktif = saldo != null,
                memuat = memproses,
                alasanNonaktif = stringResource(R.string.kasir_buka_alasan),
                modifier = Modifier.fillMaxWidth().padding(top = TokenDad.Jarak.j4)
            )
            // Manager dan Owner memutuskan void tanpa harus membuka kasir (TASK-117, N21).
            onBukaVoid?.let {
                TombolKedua(
                    teks = stringResource(R.string.kasir_persetujuan_void),
                    onKlik = it,
                    modifier = Modifier.fillMaxWidth().padding(top = TokenDad.Jarak.j2)
                )
            }
            // Owner dan Manager membaca laporan harian tanpa membuka kasir (TASK-119).
            onBukaLaporan?.let {
                TombolKedua(
                    teks = stringResource(R.string.kasir_buka_laporan),
                    onKlik = it,
                    modifier = Modifier.fillMaxWidth().padding(top = TokenDad.Jarak.j2)
                )
            }
        }
    }
}

/** `true` bila layar kasir tersambung server dan memakai harga resmi; label data contoh tidak ditampilkan. */
internal val LocalKasirResmi = staticCompositionLocalOf { false }

/** Penanda bahwa layar masih memakai data contoh, agar harga contoh tidak dikira harga resmi. */
@Composable
internal fun LabelDataContoh(modifier: Modifier = Modifier) {
    if (LocalKasirResmi.current) return
    Surface(
        color = MaterialTheme.colorScheme.tertiaryContainer,
        shape = MaterialTheme.shapes.small,
        modifier = modifier
    ) {
        Text(
            stringResource(R.string.kasir_label_data_contoh),
            style = MaterialTheme.typography.labelSmall,
            color = MaterialTheme.colorScheme.onTertiaryContainer,
            modifier = Modifier.padding(horizontal = TokenDad.Jarak.j2, vertical = TokenDad.Jarak.j1)
        )
    }
}
