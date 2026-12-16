package id.desainajadulu.fitur.absensi.layar

import androidx.annotation.DrawableRes
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ColumnScope
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.unit.dp
import id.desainajadulu.core.data.absensi.StatusHariAbsen
import id.desainajadulu.core.desain.TokenDad
import id.desainajadulu.core.desain.WarnaStatus
import id.desainajadulu.core.desain.WarnaStatusDad
import id.desainajadulu.fitur.absensi.PesanAbsensi
import id.desainajadulu.fitur.absensi.R
import id.desainajadulu.fitur.absensi.TeksAbsensi

/** Lebar isi maksimal agar baris tidak terlalu panjang di tablet. */
internal val LEBAR_ISI_MAKS = 720.dp

private val UKURAN_KOTAK_IKON = 40.dp

/** Ungu lembut untuk izin, sakit, dan cuti; dari palet merek (primary container), sama di terang dan gelap. */
internal val WarnaIzin = WarnaStatus(Color(0xFFF1E9FB), Color(0xFF5B2F96), Color(0xFFB79BE0))

/** Warna chip per status hari, dipakai riwayat dan kartu hari ini. */
internal fun warnaStatusHari(status: String): WarnaStatus = when (status) {
    StatusHariAbsen.TEPAT_WAKTU -> WarnaStatusDad.dikerjakan
    StatusHariAbsen.TERLAMBAT, StatusHariAbsen.BELUM_ABSEN -> WarnaStatusDad.menunggu
    StatusHariAbsen.IZIN, StatusHariAbsen.SAKIT, StatusHariAbsen.CUTI -> WarnaIzin
    StatusHariAbsen.ALPA -> WarnaStatusDad.bermasalah
    else -> WarnaStatusDad.draf
}

@Composable
internal fun teks(t: TeksAbsensi): String = when (t) {
    is TeksAbsensi.Server -> t.teks
    is TeksAbsensi.Sumber -> if (t.angka == null) stringResource(t.id) else stringResource(t.id, t.angka)
}

/** Isi yang bisa digulir dengan lebar maksimal, dan bilah tombol bawah bila ada. */
@Composable
internal fun KerangkaAbsensi(
    tag: String,
    modifier: Modifier = Modifier,
    bawah: (@Composable ColumnScope.() -> Unit)? = null,
    isi: @Composable ColumnScope.() -> Unit
) {
    Column(modifier) {
        Column(
            Modifier.weight(1f).fillMaxWidth().verticalScroll(rememberScrollState()).testTag(tag),
            horizontalAlignment = Alignment.CenterHorizontally
        ) {
            Column(
                Modifier.widthIn(max = LEBAR_ISI_MAKS).fillMaxWidth().padding(TokenDad.Jarak.j4),
                verticalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j3),
                content = isi
            )
        }
        if (bawah != null) {
            Surface(tonalElevation = 2.dp, modifier = Modifier.fillMaxWidth()) {
                Column(
                    Modifier.fillMaxWidth().padding(TokenDad.Jarak.j4),
                    horizontalAlignment = Alignment.CenterHorizontally
                ) {
                    Column(
                        Modifier.widthIn(max = LEBAR_ISI_MAKS).fillMaxWidth(),
                        verticalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j2),
                        content = bawah
                    )
                }
            }
        }
    }
}

@Composable
internal fun ChipWarna(teks: String, warna: WarnaStatus, modifier: Modifier = Modifier) {
    Surface(
        modifier = modifier,
        shape = RoundedCornerShape(TokenDad.Sudut.ekstraBesar),
        color = warna.latar,
        contentColor = warna.teks,
        border = BorderStroke(1.dp, warna.garis)
    ) {
        Text(
            teks,
            style = MaterialTheme.typography.labelMedium,
            modifier = Modifier.padding(horizontal = TokenDad.Jarak.j3, vertical = TokenDad.Jarak.j1)
        )
    }
}

/** Ikon dalam kotak berwarna lembut, seperti kartu di rancangan Stitch. */
@Composable
internal fun KotakIkon(@DrawableRes ikon: Int, latar: Color, warna: Color, modifier: Modifier = Modifier) {
    Box(
        modifier.size(UKURAN_KOTAK_IKON).background(latar, RoundedCornerShape(TokenDad.Sudut.sedang)),
        contentAlignment = Alignment.Center
    ) {
        Icon(painterResource(ikon), contentDescription = null, tint = warna)
    }
}

/** Satu baris ikon kecil dan teks, untuk jam dan lokasi. */
@Composable
internal fun BarisIkon(@DrawableRes ikon: Int, teks: String, modifier: Modifier = Modifier) {
    Row(
        modifier,
        horizontalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j2),
        verticalAlignment = Alignment.CenterVertically
    ) {
        Icon(
            painterResource(ikon),
            contentDescription = null,
            tint = MaterialTheme.colorScheme.onSurfaceVariant,
            modifier = Modifier.size(18.dp)
        )
        Text(teks, style = MaterialTheme.typography.bodyMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
    }
}

/** Kotak peringatan penolakan absen (misalnya di luar area kerja). */
@Composable
internal fun KotakPeringatan(teks: String, modifier: Modifier = Modifier) {
    val warna = WarnaStatusDad.menunggu
    Surface(
        modifier = modifier.fillMaxWidth(),
        shape = RoundedCornerShape(TokenDad.Sudut.sedang),
        color = warna.latar,
        contentColor = warna.teks
    ) {
        Row(
            Modifier.padding(TokenDad.Jarak.j4),
            horizontalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j3),
            verticalAlignment = Alignment.CenterVertically
        ) {
            Icon(painterResource(R.drawable.abs_ikon_peringatan), contentDescription = null)
            Text(teks, style = MaterialTheme.typography.bodyMedium)
        }
    }
}

@Composable
internal fun Keterangan(teks: String, modifier: Modifier = Modifier) {
    Text(
        teks,
        style = MaterialTheme.typography.bodySmall,
        color = MaterialTheme.colorScheme.onSurfaceVariant,
        modifier = modifier
    )
}

@Composable
internal fun TampilkanPesan(pesan: PesanAbsensi?, onPesan: (String, Boolean) -> Unit, onTerbaca: () -> Unit) {
    val konteks = LocalContext.current
    LaunchedEffect(pesan) {
        if (pesan != null) {
            val t = pesan.teks
            val isi = when (t) {
                is TeksAbsensi.Server -> t.teks
                is TeksAbsensi.Sumber -> if (t.angka ==
                    null
                ) {
                    konteks.getString(t.id)
                } else {
                    konteks.getString(t.id, t.angka)
                }
            }
            onPesan(isi, pesan.berhasil)
            onTerbaca()
        }
    }
}
