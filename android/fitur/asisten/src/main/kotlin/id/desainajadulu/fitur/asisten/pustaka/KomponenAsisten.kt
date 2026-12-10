package id.desainajadulu.fitur.asisten.pustaka

import androidx.compose.foundation.background
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import com.openui.annotations.OpenUIComponent
import com.openui.annotations.OpenUIModel
import com.openui.annotations.OpenUIName
import com.openui.compose.LocalOpenUIIsStreaming
import com.openui.compose.LocalOpenUITrigger
import com.openui.compose.OpenUIActionPlan
import com.openui.compose.OpenUIChildren
import id.desainajadulu.core.desain.TokenDad
import id.desainajadulu.core.desain.WarnaStatusDad
import id.desainajadulu.core.desain.komponen.KartuDad
import id.desainajadulu.core.desain.komponen.TombolKedua
import id.desainajadulu.core.desain.komponen.TombolUtama

// Komponen yang boleh dipakai model di aplikasi Android. Nama yang dilihat model (@OpenUIName) berbahasa
// Inggris agar mudah ditebak model; nama fungsi Kotlin dan seluruh tampilan berbahasa Indonesia.
// Ringkasan KDoc pertama adalah keterangan yang dibaca model, jadi ditulis dalam bahasa Inggris singkat.

/** Nada warna untuk metrik dan pemberitahuan. */
enum class NadaAsisten {
    @OpenUIName("normal")
    NORMAL,

    @OpenUIName("good")
    BAIK,

    @OpenUIName("warning")
    WASPADA,

    @OpenUIName("danger")
    BAHAYA
}

/** Gaya tulisan. */
enum class GayaTeksAsisten {
    @OpenUIName("body")
    ISI,

    @OpenUIName("heading")
    JUDUL,

    @OpenUIName("muted")
    REDUP
}

/** Jenis tombol. */
enum class JenisTombolAsisten {
    @OpenUIName("primary")
    UTAMA,

    @OpenUIName("secondary")
    KEDUA
}

/** One series of a chart. values align with the chart's labels. */
@OpenUIName("Series")
@OpenUIModel
data class SeriGrafik(val name: String, val values: List<Double>)

/** The whole answer: components top to bottom, then an optional title shown above them. Always the root. */
@OpenUIName("Screen")
@OpenUIComponent
@Composable
fun LayarJawaban(children: OpenUIChildren, title: String? = null, modifier: Modifier = Modifier) {
    Column(modifier.fillMaxWidth(), verticalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j3)) {
        if (!title.isNullOrBlank()) {
            Text(title, style = MaterialTheme.typography.titleLarge, modifier = Modifier.semantics { heading() })
        }
        children.forEach { it.Content() }
    }
}

/** A card with a title, any components inside, and an optional subtitle under the title. */
@OpenUIName("Card")
@OpenUIComponent
@Composable
fun KartuJawaban(title: String, children: OpenUIChildren, subtitle: String? = null, modifier: Modifier = Modifier) {
    KartuDad(modifier.fillMaxWidth()) {
        Text(title, style = MaterialTheme.typography.titleMedium, modifier = Modifier.semantics { heading() })
        if (!subtitle.isNullOrBlank()) {
            Text(
                subtitle,
                style = MaterialTheme.typography.bodySmall,
                color = MaterialTheme.colorScheme.onSurfaceVariant
            )
        }
        Column(
            Modifier.padding(top = TokenDad.Jarak.j2),
            verticalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j2)
        ) {
            children.forEach { it.Content() }
        }
    }
}

/** A paragraph of text. style: body (default), heading, or muted. */
@OpenUIName("Text")
@OpenUIComponent
@Composable
fun TeksJawaban(text: String, style: GayaTeksAsisten = GayaTeksAsisten.ISI, modifier: Modifier = Modifier) {
    when (style) {
        GayaTeksAsisten.ISI -> Text(text, modifier, style = MaterialTheme.typography.bodyMedium)
        GayaTeksAsisten.JUDUL ->
            Text(text, modifier.semantics { heading() }, style = MaterialTheme.typography.titleSmall)
        GayaTeksAsisten.REDUP ->
            Text(
                text,
                modifier,
                style = MaterialTheme.typography.bodySmall,
                color = MaterialTheme.colorScheme.onSurfaceVariant
            )
    }
}

/** One key number: label, value already formatted (e.g. "Rp 305.000"), optional note, tone. */
@OpenUIName("Metric")
@OpenUIComponent
@Composable
fun MetrikJawaban(
    label: String,
    value: String,
    note: String? = null,
    tone: NadaAsisten = NadaAsisten.NORMAL,
    modifier: Modifier = Modifier
) {
    val warna = warnaNada(tone)
    Column(
        modifier
            .width(LEBAR_METRIK)
            .background(warna.latar, RoundedCornerShape(TokenDad.Sudut.sedang))
            .padding(TokenDad.Jarak.j3)
    ) {
        Text(label, style = MaterialTheme.typography.labelMedium, color = warna.teks)
        Text(value, style = MaterialTheme.typography.titleLarge, fontWeight = FontWeight.Bold, color = warna.teks)
        if (!note.isNullOrBlank()) Text(note, style = MaterialTheme.typography.bodySmall, color = warna.teks)
    }
}

/** A row of Metric components that wraps on small screens. Pass a list: MetricRow([m1, m2]). */
@OpenUIName("MetricRow")
@OpenUIComponent
@Composable
fun BarisMetrik(metrics: List<MetrikJawabanComponent>, modifier: Modifier = Modifier) {
    FlowRow(
        modifier.fillMaxWidth(),
        horizontalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j2),
        verticalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j2)
    ) {
        metrics.forEach { it() }
    }
}

/** A table. headers are the column titles; rows are lists of cell texts in the same order. */
@OpenUIName("Table")
@OpenUIComponent
@Composable
fun TabelJawaban(headers: List<String>, rows: List<List<String>>, modifier: Modifier = Modifier) {
    Column(modifier.fillMaxWidth().horizontalScroll(rememberScrollState())) {
        BarisTabel(headers, tebal = true)
        HorizontalDivider()
        rows.forEach { BarisTabel(it, tebal = false) }
    }
}

@Composable
private fun BarisTabel(sel: List<String>, tebal: Boolean) {
    Row(Modifier.padding(vertical = TokenDad.Jarak.j2)) {
        sel.forEachIndexed { i, isi ->
            Text(
                isi,
                Modifier.width(if (i == 0) LEBAR_KOLOM_PERTAMA else LEBAR_KOLOM),
                style = MaterialTheme.typography.bodySmall,
                fontWeight = if (tebal) FontWeight.SemiBold else FontWeight.Normal
            )
        }
    }
}

/** A highlighted note: a warning, a success, or a reminder such as "data contoh". */
@OpenUIName("Callout")
@OpenUIComponent
@Composable
fun PemberitahuanJawaban(text: String, tone: NadaAsisten = NadaAsisten.NORMAL, modifier: Modifier = Modifier) {
    val warna = warnaNada(tone)
    Text(
        text,
        modifier
            .fillMaxWidth()
            .background(warna.latar, RoundedCornerShape(TokenDad.Sudut.kecil))
            .padding(TokenDad.Jarak.j3),
        style = MaterialTheme.typography.bodyMedium,
        color = warna.teks
    )
}

/** A button. action runs on press; without one, the label is sent as the next message. */
@OpenUIName("Button")
@OpenUIComponent
@Composable
fun TombolJawaban(
    label: String,
    action: OpenUIActionPlan? = null,
    variant: JenisTombolAsisten = JenisTombolAsisten.KEDUA,
    modifier: Modifier = Modifier
) {
    val picu = LocalOpenUITrigger.current
    val mengalir = LocalOpenUIIsStreaming.current
    val tekan = { picu(label, action, true) }
    when (variant) {
        JenisTombolAsisten.UTAMA -> TombolUtama(label, tekan, modifier, aktif = !mengalir)
        JenisTombolAsisten.KEDUA -> TombolKedua(label, tekan, modifier, aktif = !mengalir)
    }
}

/** Follow-up buttons side by side, wrapping on small screens. Pass a list: Buttons([b1, b2]). */
@OpenUIName("Buttons")
@OpenUIComponent
@Composable
fun BarisTombol(buttons: List<TombolJawabanComponent>, modifier: Modifier = Modifier) {
    FlowRow(
        modifier.fillMaxWidth(),
        horizontalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j2),
        verticalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j2)
    ) {
        buttons.forEach { it() }
    }
}

private data class WarnaNada(val latar: Color, val teks: Color)

@Composable
private fun warnaNada(nada: NadaAsisten): WarnaNada = when (nada) {
    NadaAsisten.NORMAL ->
        WarnaNada(MaterialTheme.colorScheme.surfaceContainerHigh, MaterialTheme.colorScheme.onSurface)
    NadaAsisten.BAIK -> WarnaNada(WarnaStatusDad.selesai.latar, WarnaStatusDad.selesai.teks)
    NadaAsisten.WASPADA -> WarnaNada(WarnaStatusDad.menunggu.latar, WarnaStatusDad.menunggu.teks)
    NadaAsisten.BAHAYA -> WarnaNada(WarnaStatusDad.bermasalah.latar, WarnaStatusDad.bermasalah.teks)
}

private val LEBAR_METRIK = 156.dp
private val LEBAR_KOLOM_PERTAMA = 140.dp
private val LEBAR_KOLOM = 112.dp
