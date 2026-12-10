package id.desainajadulu.fitur.asisten.pustaka

import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import com.openui.annotations.OpenUIComponent
import com.openui.annotations.OpenUIName
import id.desainajadulu.core.desain.TokenDad
import kotlin.math.roundToLong

/** A bar chart comparing categories. labels are the categories; unit is shown after values, e.g. "pesanan". */
@OpenUIName("BarChart")
@OpenUIComponent
@Composable
fun GrafikBatangJawaban(
    labels: List<String>,
    series: List<SeriGrafik>,
    unit: String? = null,
    modifier: Modifier = Modifier
) {
    GrafikBatang(labels, series, unit, modifier)
}

/** A line chart for a trend over time. labels are the x-axis points in order. */
@OpenUIName("LineChart")
@OpenUIComponent
@Composable
fun GrafikGarisJawaban(
    labels: List<String>,
    series: List<SeriGrafik>,
    unit: String? = null,
    modifier: Modifier = Modifier
) {
    GrafikGaris(labels, series, unit, modifier)
}

// Grafik sederhana tanpa pustaka luar. Batang dibuat mendatar agar label panjang tetap terbaca di HP.
// Setiap grafik punya keterangan pembaca layar berisi semua angka.

private val TINGGI_BATANG = 14.dp
private val LEBAR_LABEL = 96.dp
private val TINGGI_GARIS = 160.dp
private val TEBAL_GARIS = 3.dp
private val UKURAN_TITIK = 10.dp
private const val SEPARUH = 2f

/** Warna seri bergiliran dari palet tema DAD. */
@Composable
private fun warnaSeri(): List<Color> = with(MaterialTheme.colorScheme) { listOf(primary, tertiary, secondary, error) }

/** Angka bulat tanpa koma ditulis dengan titik ribuan; pecahan dibulatkan satu angka di belakang koma. */
internal fun formatAngka(nilai: Double, satuan: String?): String {
    val bulat = nilai.roundToLong()
    val teks = if (nilai == bulat.toDouble()) {
        id.desainajadulu.core.desain.komponen.FormatRupiah.ribuan(bulat)
    } else {
        String.format(java.util.Locale.forLanguageTag("id-ID"), "%.1f", nilai)
    }
    return if (satuan.isNullOrBlank()) teks else "$teks $satuan"
}

internal fun bacaanGrafik(label: List<String>, seri: List<SeriGrafik>, satuan: String?): String =
    seri.joinToString(". ") { s ->
        s.name + ": " +
            label.indices.joinToString(", ") { i ->
                "${label[i]} ${formatAngka(s.values.getOrElse(i) { 0.0 }, satuan)}"
            }
    }

@Composable
internal fun GrafikBatang(label: List<String>, seri: List<SeriGrafik>, satuan: String?, modifier: Modifier) {
    val palet = warnaSeri()
    val maks = seri.flatMap { it.values }.maxOrNull()?.takeIf { it > 0 } ?: 1.0
    Column(
        modifier.fillMaxWidth().semantics { contentDescription = bacaanGrafik(label, seri, satuan) },
        verticalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j2)
    ) {
        Legenda(seri, palet)
        label.forEachIndexed { i, nama ->
            Row(verticalAlignment = Alignment.CenterVertically) {
                Text(
                    nama,
                    Modifier.width(LEBAR_LABEL),
                    style = MaterialTheme.typography.bodySmall,
                    maxLines = 2,
                    overflow = TextOverflow.Ellipsis
                )
                Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j1)) {
                    seri.forEachIndexed { k, s ->
                        val nilai = s.values.getOrElse(i) { 0.0 }
                        BatangSatu(nilai, maks, palet[k % palet.size], formatAngka(nilai, satuan))
                    }
                }
            }
        }
    }
}

@Composable
private fun BatangSatu(nilai: Double, maks: Double, warna: Color, teks: String) {
    Row(verticalAlignment = Alignment.CenterVertically) {
        val porsi = (nilai / maks).toFloat().coerceIn(0f, 1f)
        Box(Modifier.weight(1f).height(TINGGI_BATANG)) {
            if (porsi > 0f) {
                Box(
                    Modifier.fillMaxWidth(porsi).fillMaxHeight()
                        .background(warna, RoundedCornerShape(TokenDad.Sudut.kecil))
                )
            }
        }
        Spacer(Modifier.width(TokenDad.Jarak.j2))
        Text(teks, style = MaterialTheme.typography.labelSmall)
    }
}

@Composable
internal fun GrafikGaris(label: List<String>, seri: List<SeriGrafik>, satuan: String?, modifier: Modifier) {
    val palet = warnaSeri()
    val semua = seri.flatMap { it.values }
    val maks = semua.maxOrNull() ?: 1.0
    val min = minOf(0.0, semua.minOrNull() ?: 0.0)
    val rentang = (maks - min).takeIf { it > 0 } ?: 1.0
    val garisBantu = MaterialTheme.colorScheme.outlineVariant
    Column(
        modifier.fillMaxWidth().semantics { contentDescription = bacaanGrafik(label, seri, satuan) },
        verticalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j2)
    ) {
        Legenda(seri, palet)
        Text(formatAngka(maks, satuan), style = MaterialTheme.typography.labelSmall)
        Canvas(Modifier.fillMaxWidth().height(TINGGI_GARIS)) {
            drawLine(garisBantu, Offset(0f, size.height), Offset(size.width, size.height))
            val langkah = if (label.size > 1) size.width / (label.size - 1) else 0f
            seri.forEachIndexed { k, s ->
                val jalur = Path()
                s.values.take(label.size).forEachIndexed { i, v ->
                    val titik = Offset(langkah * i, size.height - ((v - min) / rentang).toFloat() * size.height)
                    if (i == 0) jalur.moveTo(titik.x, titik.y) else jalur.lineTo(titik.x, titik.y)
                    drawCircle(palet[k % palet.size], UKURAN_TITIK.toPx() / SEPARUH, titik)
                }
                drawPath(jalur, palet[k % palet.size], style = Stroke(TEBAL_GARIS.toPx()))
            }
        }
        Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
            label.firstOrNull()?.let { Text(it, style = MaterialTheme.typography.labelSmall) }
            if (label.size > 1) Text(label.last(), style = MaterialTheme.typography.labelSmall)
        }
    }
}

@Composable
private fun Legenda(seri: List<SeriGrafik>, palet: List<Color>) {
    if (seri.size < 2) return
    FlowRow(horizontalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j3)) {
        seri.forEachIndexed { k, s ->
            Row(verticalAlignment = Alignment.CenterVertically) {
                Box(Modifier.size(UKURAN_TITIK).background(palet[k % palet.size], CircleShape))
                Spacer(Modifier.width(TokenDad.Jarak.j1))
                Text(s.name, style = MaterialTheme.typography.labelSmall)
            }
        }
    }
}
