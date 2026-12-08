package id.desainajadulu.core.desain.komponen

import android.content.res.Configuration
import androidx.annotation.DrawableRes
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.tooling.preview.Preview
import androidx.compose.ui.unit.dp
import id.desainajadulu.core.desain.R
import id.desainajadulu.core.desain.TokenDad

private val TINGGI_BARIS_KERANGKA = 16.dp
private const val LEBAR_BARIS_TERAKHIR = 0.6f
private val UKURAN_IKON_LAYAR = 48.dp

/**
 * Kerangka memuat (skeleton): balok `surfaceContainerHigh` pengganti ikon berputar.
 * Diam tanpa animasi berulang, sehingga aman saat pengurangan animasi aktif. Dibacakan "Memuat".
 */
@Composable
fun KerangkaMemuat(modifier: Modifier = Modifier, jumlahBaris: Int = 3) {
    val label = stringResource(R.string.dad_memuat)
    val warna = MaterialTheme.colorScheme.surfaceContainerHigh
    Column(
        modifier =
        modifier.clearAndSetSemantics {
            contentDescription = label
            keadaanKomponen = KeadaanKomponen.MEMUAT
        },
        verticalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j2)
    ) {
        repeat(jumlahBaris) { indeks ->
            val lebar = if (indeks == jumlahBaris - 1 && jumlahBaris > 1) LEBAR_BARIS_TERAKHIR else 1f
            Box(
                Modifier
                    .fillMaxWidth(lebar)
                    .height(TINGGI_BARIS_KERANGKA)
                    .background(warna, RoundedCornerShape(TokenDad.Sudut.kecil))
            )
        }
    }
}

/** Layar kosong: ikon, judul, penjelasan, dan tombol ajakan bertindak bila [teksAksi] dan [onAksi] diisi. */
@Composable
fun LayarKosong(
    judul: String,
    keterangan: String,
    modifier: Modifier = Modifier,
    teksAksi: String? = null,
    onAksi: (() -> Unit)? = null
) {
    LayarPesan(
        ikon = R.drawable.dad_ikon_kosong,
        warnaIkon = MaterialTheme.colorScheme.onSurfaceVariant,
        judul = judul,
        keterangan = keterangan,
        keadaan = KeadaanKomponen.KOSONG,
        modifier = modifier
    ) {
        if (teksAksi != null && onAksi != null) TombolUtama(teks = teksAksi, onKlik = onAksi)
    }
}

/**
 * Layar galat: ikon `error`, judul, penjelasan dalam bahasa Indonesia, dan tombol "Coba lagi".
 * Saat [memuat], tombol menampilkan indikator dan tidak bisa ditekan ulang.
 */
@Composable
fun LayarGalat(
    keterangan: String,
    onCobaLagi: () -> Unit,
    modifier: Modifier = Modifier,
    judul: String = stringResource(R.string.dad_galat_judul_bawaan),
    memuat: Boolean = false
) {
    LayarPesan(
        ikon = R.drawable.dad_ikon_galat,
        warnaIkon = MaterialTheme.colorScheme.error,
        judul = judul,
        keterangan = keterangan,
        keadaan = KeadaanKomponen.GALAT,
        modifier = modifier
    ) {
        TombolUtama(teks = stringResource(R.string.dad_coba_lagi), onKlik = onCobaLagi, memuat = memuat)
    }
}

@Composable
private fun LayarPesan(
    @DrawableRes ikon: Int,
    warnaIkon: Color,
    judul: String,
    keterangan: String,
    keadaan: KeadaanKomponen,
    modifier: Modifier,
    aksi: @Composable () -> Unit
) {
    Column(
        modifier =
        modifier
            .fillMaxWidth()
            .padding(TokenDad.Jarak.j5)
            .semantics { keadaanKomponen = keadaan },
        horizontalAlignment = Alignment.CenterHorizontally,
        verticalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j3)
    ) {
        Icon(
            painter = painterResource(ikon),
            contentDescription = null,
            tint = warnaIkon,
            modifier = Modifier.size(UKURAN_IKON_LAYAR)
        )
        Text(
            text = judul,
            style = MaterialTheme.typography.titleMedium,
            color = MaterialTheme.colorScheme.onSurface,
            textAlign = TextAlign.Center
        )
        Text(
            text = keterangan,
            style = MaterialTheme.typography.bodyMedium,
            color = MaterialTheme.colorScheme.onSurfaceVariant,
            textAlign = TextAlign.Center
        )
        aksi()
    }
}

@Preview(name = "Keadaan layar - terang", showBackground = true)
@Preview(name = "Keadaan layar - gelap", showBackground = true, uiMode = Configuration.UI_MODE_NIGHT_YES)
@Composable
private fun PratinjauKeadaanLayar() {
    LatarPratinjau {
        KeadaanPratinjau(KeadaanKomponen.MEMUAT) { KerangkaMemuat() }
        KeadaanPratinjau(KeadaanKomponen.KOSONG) {
            LayarKosong("Belum ada pesanan", "Pesanan baru muncul di sini.", teksAksi = "Buat pesanan", onAksi = {})
        }
        KeadaanPratinjau(KeadaanKomponen.GALAT) { LayarGalat("Periksa koneksi internet lalu coba lagi.", {}) }
        KeadaanPratinjau(KeadaanKomponen.MEMUAT) {
            LayarGalat("Periksa koneksi internet lalu coba lagi.", {}, memuat = true)
        }
    }
}
