package id.desainajadulu.fitur.pascaproduksi.serahterima

import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.Paint
import android.graphics.Path
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.border
import androidx.compose.foundation.gestures.detectDragGestures
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.mutableStateListOf
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Path as PathCompose
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.StrokeJoin
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.unit.IntSize
import androidx.compose.ui.unit.dp
import id.desainajadulu.core.desain.TokenDad
import id.desainajadulu.core.desain.komponen.TombolTeks
import id.desainajadulu.fitur.pascaproduksi.R
import java.io.ByteArrayOutputStream
import java.util.Base64
import kotlin.math.max
import kotlin.math.roundToInt

const val TAG_PAPAN_TTD = "papan_tanda_tangan"

private val TINGGI_PAPAN = 160.dp
private const val TEBAL_GORES = 4f
private const val LEBAR_PNG_MAKS = 600

/**
 * Papan tanda tangan pelanggan (SRT-03): digambar dengan jari, dikirim sebagai PNG base64. Setiap goresan selesai
 * menghasilkan PNG baru lewat [onUbah]; **Ulangi** mengosongkan papan dan mengirim `null`.
 */
@Composable
internal fun PapanTandaTangan(adaIsi: Boolean, onUbah: (String?) -> Unit, modifier: Modifier = Modifier) {
    val gores = remember { mutableStateListOf<List<Offset>>() }
    val berjalan = remember { mutableStateListOf<Offset>() }
    val warna = MaterialTheme.colorScheme.onSurface
    val garis = MaterialTheme.colorScheme.outline
    val bacaan = stringResource(if (adaIsi) R.string.srt_ttd_terisi else R.string.srt_ttd_kosong)
    Column(modifier.fillMaxWidth()) {
        KepalaPapan(adaIsi || gores.isNotEmpty()) {
            gores.clear()
            berjalan.clear()
            onUbah(null)
        }
        Box(
            Modifier
                .fillMaxWidth()
                .height(TINGGI_PAPAN)
                .border(1.dp, garis, RoundedCornerShape(TokenDad.Sudut.sedang))
                .semantics { contentDescription = bacaan }
                .testTag(TAG_PAPAN_TTD)
                .pointerInput(Unit) {
                    detectDragGestures(
                        onDragStart = {
                            berjalan.clear()
                            berjalan.add(it)
                        },
                        onDragEnd = {
                            if (berjalan.size > 1) gores.add(berjalan.toList())
                            berjalan.clear()
                            onUbah(goresKePng(gores, IntSize(size.width, size.height)))
                        },
                        onDrag = { perubahan, _ -> berjalan.add(perubahan.position) }
                    )
                },
            contentAlignment = Alignment.Center
        ) {
            if (gores.isEmpty() && berjalan.isEmpty()) {
                Text(
                    stringResource(R.string.srt_ttd_petunjuk),
                    style = MaterialTheme.typography.bodyMedium,
                    color = MaterialTheme.colorScheme.onSurfaceVariant
                )
            }
            Canvas(Modifier.fillMaxSize()) {
                (gores + listOf(berjalan.toList())).forEach { titik ->
                    if (titik.size < 2) return@forEach
                    val jalur = PathCompose().apply {
                        moveTo(titik.first().x, titik.first().y)
                        titik.drop(1).forEach { lineTo(it.x, it.y) }
                    }
                    drawPath(jalur, warna, style = Stroke(TEBAL_GORES, cap = StrokeCap.Round, join = StrokeJoin.Round))
                }
            }
        }
    }
}

@Composable
private fun KepalaPapan(bisaUlangi: Boolean, onUlangi: () -> Unit) {
    Row(
        Modifier.fillMaxWidth(),
        horizontalArrangement = Arrangement.SpaceBetween,
        verticalAlignment = Alignment.CenterVertically
    ) {
        Text(stringResource(R.string.srt_ttd_label), style = MaterialTheme.typography.labelLarge)
        TombolTeks(teks = stringResource(R.string.srt_ttd_ulangi), onKlik = onUlangi, aktif = bisaUlangi)
    }
}

/**
 * Goresan menjadi PNG hitam di latar putih, lebar paling besar [LEBAR_PNG_MAKS] piksel agar tetap jauh di bawah batas
 * kontrak. Mengembalikan `null` bila belum ada goresan.
 */
fun goresKePng(gores: List<List<Offset>>, ukuran: IntSize): String? {
    if (gores.isEmpty() || ukuran.width <= 0 || ukuran.height <= 0) return null
    val skala = minOf(1f, LEBAR_PNG_MAKS.toFloat() / ukuran.width)
    val lebar = max(1, (ukuran.width * skala).roundToInt())
    val tinggi = max(1, (ukuran.height * skala).roundToInt())
    val gambar = Bitmap.createBitmap(lebar, tinggi, Bitmap.Config.ARGB_8888)
    val kanvas = Canvas(gambar)
    kanvas.drawColor(android.graphics.Color.WHITE)
    val kuas = Paint().apply {
        color = android.graphics.Color.BLACK
        style = Paint.Style.STROKE
        strokeWidth = TEBAL_GORES
        strokeCap = Paint.Cap.ROUND
        strokeJoin = Paint.Join.ROUND
        isAntiAlias = true
    }
    gores.forEach { titik ->
        val jalur = Path()
        jalur.moveTo(titik.first().x * skala, titik.first().y * skala)
        titik.drop(1).forEach { jalur.lineTo(it.x * skala, it.y * skala) }
        kanvas.drawPath(jalur, kuas)
    }
    val keluaran = ByteArrayOutputStream()
    gambar.compress(Bitmap.CompressFormat.PNG, KUALITAS_PNG, keluaran)
    gambar.recycle()
    return Base64.getEncoder().encodeToString(keluaran.toByteArray())
}

/** PNG tanpa kehilangan; angka kualitas diabaikan Android untuk PNG. */
private const val KUALITAS_PNG = 100
