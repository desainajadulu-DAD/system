package id.desainajadulu.fitur.kasir.layar

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import id.desainajadulu.core.desain.TokenDad
import id.desainajadulu.core.desain.WarnaStatusDad
import id.desainajadulu.core.desain.komponen.FormatRupiah
import id.desainajadulu.core.desain.komponen.KartuDad
import id.desainajadulu.core.desain.komponen.TombolUtama
import id.desainajadulu.fitur.kasir.R
import id.desainajadulu.fitur.kasir.model.SesiLokal

const val TAG_HASIL_TUTUP_KASIR = "hasil_tutup_kasir"

private val LEBAR_MAKS_HASIL = 520.dp

/**
 * Umpan balik setelah tutup kasir (UI UX Pro Max: submit feedback). Sesi tidak bisa diubah lagi;
 * Manager memverifikasi di web manajemen, bukan oleh kasir yang sama (pencatat ≠ pemverifikasi).
 */
@Composable
internal fun BagianHasilTutup(sesi: SesiLokal, onSelesai: () -> Unit) {
    val penutupan = sesi.penutupan ?: return
    Box(
        modifier = Modifier.fillMaxSize().verticalScroll(rememberScrollState()).testTag(TAG_HASIL_TUTUP_KASIR),
        contentAlignment = Alignment.TopCenter
    ) {
        Column(
            modifier = Modifier.widthIn(max = LEBAR_MAKS_HASIL).padding(TokenDad.Jarak.j5),
            verticalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j4),
            horizontalAlignment = Alignment.CenterHorizontally
        ) {
            Text(
                stringResource(R.string.kasir_hasil_judul),
                style = MaterialTheme.typography.headlineSmall,
                fontWeight = FontWeight.ExtraBold,
                textAlign = TextAlign.Center
            )
            LabelStatusSesi(stringResource(R.string.kasir_hasil_menunggu))
            KartuDad(modifier = Modifier.fillMaxWidth()) {
                BarisHasil(stringResource(R.string.kasir_tutup_seharusnya), FormatRupiah.teks(penutupan.seharusnyaRp))
                BarisHasil(stringResource(R.string.kasir_hasil_dihitung), FormatRupiah.teks(penutupan.uangFisikRp))
                penutupan.alasanSelisih?.let { BarisHasil(stringResource(R.string.kasir_tutup_alasan), it) }
            }
            KotakSelisih(penutupan.selisihRp)
            Text(
                stringResource(R.string.kasir_hasil_catatan),
                style = MaterialTheme.typography.bodySmall,
                color = MaterialTheme.colorScheme.onSurfaceVariant,
                textAlign = TextAlign.Center
            )
            TombolUtama(
                teks = stringResource(R.string.kasir_hasil_buka_baru),
                onKlik = onSelesai,
                modifier = Modifier.fillMaxWidth()
            )
        }
    }
}

@Composable
private fun LabelStatusSesi(teks: String) {
    val warna = WarnaStatusDad.menunggu
    Surface(shape = CircleShape, color = warna.latar, border = BorderStroke(1.dp, warna.garis)) {
        Text(
            teks,
            style = MaterialTheme.typography.labelLarge,
            fontWeight = FontWeight.Bold,
            color = warna.teks,
            modifier = Modifier.padding(horizontal = TokenDad.Jarak.j4, vertical = TokenDad.Jarak.j2)
        )
    }
}

@Composable
private fun BarisHasil(label: String, nilai: String) {
    Row(Modifier.fillMaxWidth().padding(vertical = TokenDad.Jarak.j1)) {
        Text(label, style = MaterialTheme.typography.bodyMedium, modifier = Modifier.weight(1f))
        Text(
            nilai,
            style = MaterialTheme.typography.bodyLarge,
            fontWeight = FontWeight.SemiBold,
            textAlign = TextAlign.End
        )
    }
}
