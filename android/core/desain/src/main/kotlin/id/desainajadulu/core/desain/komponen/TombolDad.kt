package id.desainajadulu.core.desain.komponen

import android.content.res.Configuration
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.IntrinsicSize
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.RowScope
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Icon
import androidx.compose.material3.LocalContentColor
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.painter.Painter
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.tooling.preview.Preview
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import id.desainajadulu.core.desain.GradasiTim
import id.desainajadulu.core.desain.R
import id.desainajadulu.core.desain.TokenDad

// Keadaan relevan untuk tombol: Normal, Ditekan, Fokus, Nonaktif (dengan alasan), Memuat, Berhasil.
// Galat dan Kosong tidak relevan: galat ditampilkan oleh kolom, snackbar, atau layar galat di sekitarnya.

private val UKURAN_IKON_TOMBOL = 18.dp
private val TEBAL_INDIKATOR = 2.dp

internal enum class JenisTombol { UTAMA, KEDUA, TEKS, BERBAHAYA }

/**
 * Tombol utama: latar ungu `primary`, tulisan putih. Untuk satu aksi terpenting di layar.
 * [ikon] opsional tampil di kiri tulisan.
 */
@Composable
fun TombolUtama(
    teks: String,
    onKlik: () -> Unit,
    modifier: Modifier = Modifier,
    aktif: Boolean = true,
    memuat: Boolean = false,
    berhasil: Boolean = false,
    alasanNonaktif: String? = null,
    sumberInteraksi: MutableInteractionSource? = null,
    ikon: Painter? = null
) = TombolDasar(
    JenisTombol.UTAMA,
    teks,
    onKlik,
    modifier,
    aktif,
    memuat,
    berhasil,
    alasanNonaktif,
    sumberInteraksi,
    ikon
)

/** Tombol kedua: garis tepi `outline` dengan tulisan arang `onSurface`. */
@Composable
fun TombolKedua(
    teks: String,
    onKlik: () -> Unit,
    modifier: Modifier = Modifier,
    aktif: Boolean = true,
    memuat: Boolean = false,
    berhasil: Boolean = false,
    alasanNonaktif: String? = null,
    sumberInteraksi: MutableInteractionSource? = null,
    ikon: Painter? = null
) = TombolDasar(
    JenisTombol.KEDUA,
    teks,
    onKlik,
    modifier,
    aktif,
    memuat,
    berhasil,
    alasanNonaktif,
    sumberInteraksi,
    ikon
)

/**
 * Tombol berbahaya: latar `error`, tulisan `onError`. Untuk aksi yang sulit dibatalkan di luar dialog, misalnya
 * mengajukan atau menjalankan pembatalan pesanan. Tetap diikuti dialog konfirmasi.
 */
@Composable
fun TombolBahaya(
    teks: String,
    onKlik: () -> Unit,
    modifier: Modifier = Modifier,
    aktif: Boolean = true,
    memuat: Boolean = false,
    alasanNonaktif: String? = null
) = TombolDasar(JenisTombol.BERBAHAYA, teks, onKlik, modifier, aktif, memuat, alasanNonaktif = alasanNonaktif)

/** Tombol teks untuk aksi ringan. */
@Composable
fun TombolTeks(
    teks: String,
    onKlik: () -> Unit,
    modifier: Modifier = Modifier,
    aktif: Boolean = true,
    memuat: Boolean = false,
    berhasil: Boolean = false,
    alasanNonaktif: String? = null,
    sumberInteraksi: MutableInteractionSource? = null
) = TombolDasar(JenisTombol.TEKS, teks, onKlik, modifier, aktif, memuat, berhasil, alasanNonaktif, sumberInteraksi)

/**
 * Dasar semua tombol bertulisan. Saat [memuat], tombol tetap tampak aktif tetapi tekanan diabaikan agar aksi
 * tidak terkirim dua kali. Area sentuh minimal 48 dp.
 */
@Composable
internal fun TombolDasar(
    jenis: JenisTombol,
    teks: String,
    onKlik: () -> Unit,
    modifier: Modifier = Modifier,
    aktif: Boolean = true,
    memuat: Boolean = false,
    berhasil: Boolean = false,
    alasanNonaktif: String? = null,
    sumberInteraksi: MutableInteractionSource? = null,
    ikon: Painter? = null
) {
    val sumber = sumberInteraksi ?: remember { MutableInteractionSource() }
    val keadaan = tentukanKeadaan(sumber, aktif, memuat = memuat, berhasil = berhasil)
    val sudut = TokenDad.Sudut.sedang
    val bentuk = RoundedCornerShape(sudut)
    val modTombol =
        Modifier
            .fillMaxWidth()
            .heightIn(min = TokenDad.Jarak.areaSentuhMinimal)
            .efekInteraksi(sumber, keadaan, sudut)
    val klik = { if (!memuat) onKlik() }
    val isi: @Composable RowScope.() -> Unit = { IsiTombol(teks, memuat, berhasil, ikon) }
    val warna = MaterialTheme.colorScheme
    val gradasi = aktif && warna.primary == id.desainajadulu.core.desain.SkemaTim.primary

    // Lebar kolom = lebar isi tombol (IntrinsicSize.Max), kecuali pemanggil memberi lebar sendiri
    // (misalnya fillMaxWidth); tombol di dalamnya selalu mengisi lebar kolom itu.
    Column(modifier = modifier.width(IntrinsicSize.Max)) {
        when (jenis) {
            JenisTombol.UTAMA ->
                Button(
                    onClick = klik,
                    modifier = if (gradasi) modTombol.background(GradasiTim, bentuk) else modTombol,
                    colors = warnaUtama(gradasi),
                    enabled = aktif,
                    shape = bentuk,
                    interactionSource = sumber,
                    elevation = if (gradasi) null else elevasiUtama(),
                    content = isi
                )
            JenisTombol.BERBAHAYA ->
                Button(
                    onClick = klik,
                    modifier = modTombol,
                    enabled = aktif,
                    shape = bentuk,
                    colors = ButtonDefaults.buttonColors(containerColor = warna.error, contentColor = warna.onError),
                    interactionSource = sumber,
                    content = isi
                )
            JenisTombol.KEDUA ->
                OutlinedButton(
                    onClick = klik,
                    modifier = modTombol,
                    enabled = aktif,
                    shape = bentuk,
                    colors = ButtonDefaults.outlinedButtonColors(contentColor = warna.onSurface),
                    border =
                    BorderStroke(
                        1.dp,
                        if (aktif) warna.outline else warna.onSurface.copy(alpha = ALFA_LATAR_NONAKTIF)
                    ),
                    interactionSource = sumber,
                    content = isi
                )
            JenisTombol.TEKS ->
                TextButton(klik, modTombol, enabled = aktif, shape = bentuk, interactionSource = sumber, content = isi)
        }
        if (!aktif && alasanNonaktif != null) AlasanNonaktif(alasanNonaktif)
    }
}

@Composable
private fun warnaUtama(gradasi: Boolean) = ButtonDefaults.buttonColors(
    containerColor = if (gradasi) Color.Transparent else MaterialTheme.colorScheme.primary,
    contentColor = MaterialTheme.colorScheme.onPrimary
)

@Composable
private fun elevasiUtama() = ButtonDefaults.buttonElevation(
    defaultElevation = TokenDad.Bayangan.level1,
    hoveredElevation = TokenDad.Bayangan.level2,
    pressedElevation = 0.dp
)

@Composable
private fun AlasanNonaktif(alasan: String) {
    Text(
        text = alasan,
        style = MaterialTheme.typography.bodySmall,
        color = MaterialTheme.colorScheme.onSurfaceVariant,
        modifier = Modifier.padding(top = TokenDad.Jarak.j1)
    )
}

@Composable
private fun IsiTombol(teks: String, memuat: Boolean, berhasil: Boolean, ikon: Painter?) {
    Row(
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j2)
    ) {
        when {
            memuat -> IndikatorMemuat(UKURAN_IKON_TOMBOL)
            berhasil -> TandaCentang(Modifier.size(UKURAN_IKON_TOMBOL))
            ikon != null -> Icon(ikon, contentDescription = null, modifier = Modifier.size(UKURAN_IKON_TOMBOL))
        }
        Text(teks)
    }
}

/** Indikator memuat kecil berwarna isi komponen, dengan label "Memuat" untuk pembaca layar. */
@Composable
internal fun IndikatorMemuat(ukuran: Dp, modifier: Modifier = Modifier) {
    val label = stringResource(R.string.dad_memuat)
    CircularProgressIndicator(
        modifier = modifier.size(ukuran).semantics { contentDescription = label },
        color = LocalContentColor.current,
        strokeWidth = TEBAL_INDIKATOR
    )
}

/** Tanda centang keadaan Berhasil, dengan label "Berhasil" untuk pembaca layar. */
@Composable
internal fun TandaCentang(modifier: Modifier = Modifier, warna: Color = LocalContentColor.current) {
    Icon(
        painter = painterResource(R.drawable.dad_ikon_centang),
        contentDescription = stringResource(R.string.dad_berhasil),
        modifier = modifier,
        tint = warna
    )
}

@Preview(name = "Tombol - terang", showBackground = true)
@Preview(name = "Tombol - gelap", showBackground = true, uiMode = Configuration.UI_MODE_NIGHT_YES)
@Composable
private fun PratinjauTombol() {
    LatarPratinjau {
        KeadaanPratinjau(KeadaanKomponen.NORMAL) { TombolUtama("Simpan", {}) }
        KeadaanPratinjau(KeadaanKomponen.DITEKAN) {
            TombolUtama("Simpan", {}, sumberInteraksi = interaksiDitekanPratinjau())
        }
        KeadaanPratinjau(KeadaanKomponen.FOKUS) {
            TombolUtama("Simpan", {}, sumberInteraksi = interaksiFokusPratinjau())
        }
        KeadaanPratinjau(KeadaanKomponen.NONAKTIF) {
            TombolUtama("Verifikasi", {}, aktif = false, alasanNonaktif = "Pencatat tidak boleh memverifikasi")
        }
        KeadaanPratinjau(KeadaanKomponen.MEMUAT) { TombolUtama("Simpan", {}, memuat = true) }
        KeadaanPratinjau(KeadaanKomponen.BERHASIL) { TombolUtama("Tersimpan", {}, berhasil = true) }
        TombolKedua("Lihat detail", {})
        TombolTeks("Lewati", {})
    }
}
