package id.desainajadulu.core.desain.komponen

import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.tween
import androidx.compose.foundation.interaction.InteractionSource
import androidx.compose.foundation.interaction.collectIsFocusedAsState
import androidx.compose.foundation.interaction.collectIsHoveredAsState
import androidx.compose.foundation.interaction.collectIsPressedAsState
import androidx.compose.material3.MaterialTheme
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.drawWithContent
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.semantics.SemanticsPropertyKey
import androidx.compose.ui.semantics.SemanticsPropertyReceiver
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import id.desainajadulu.core.desain.TokenDad

/**
 * Delapan keadaan wajib setiap komponen (`docs/desain/komponen-dan-navigasi.md` bagian 1).
 *
 * Tidak semua keadaan relevan untuk setiap komponen; tabel keterpakaian ada di KDoc tiap komponen.
 * Tampilan setiap keadaan mengikuti `docs/desain/sistem-desain.md` bagian 6.
 */
enum class KeadaanKomponen {
    /** Siap dipakai. */
    NORMAL,

    /** Sedang ditekan: mengecil ke skala 0,97 selama animasi mikro. */
    DITEKAN,

    /** Dipilih dengan keyboard atau pembaca layar: garis tepi `primary` 2 dp, berjarak 2 dp. */
    FOKUS,

    /** Tidak bisa dipakai; alasan ditampilkan bila relevan. */
    NONAKTIF,

    /** Menunggu data atau proses: kerangka atau indikator di dalam komponen. */
    MEMUAT,

    /** Ada kesalahan: teks dan garis `error`, pesan di dekat komponen. */
    GALAT,

    /** Belum ada isi: penjelasan dan ajakan bertindak. */
    KOSONG,

    /** Aksi berhasil: tanda centang. */
    BERHASIL
}

/** Kunci semantik keadaan komponen yang sedang tampil; dipakai tes UI untuk memeriksa setiap keadaan. */
val KunciKeadaanKomponen = SemanticsPropertyKey<KeadaanKomponen>("KeadaanKomponen")

/** Keadaan komponen yang sedang tampil, dibaca lewat [KunciKeadaanKomponen]. */
var SemanticsPropertyReceiver.keadaanKomponen by KunciKeadaanKomponen

/** Skala komponen saat ditekan (`sistem-desain.md` bagian 6). */
internal const val SKALA_DITEKAN = 0.97f

/** Tebal dan jarak garis fokus dari tepi komponen. */
internal val TEBAL_GARIS_FOKUS = 2.dp
internal val JARAK_GARIS_FOKUS = 2.dp

/** Transparansi isi dan latar komponen nonaktif (`onSurface` 38% dan 12%). */
internal const val ALFA_ISI_NONAKTIF = 0.38f
internal const val ALFA_LATAR_NONAKTIF = 0.12f

/**
 * Menentukan keadaan yang tampil dari status komponen dan interaksi pengguna.
 * Urutan prioritas: memuat, nonaktif, galat, berhasil, ditekan, fokus, kosong, normal.
 */
@Composable
internal fun tentukanKeadaan(
    sumberInteraksi: InteractionSource,
    aktif: Boolean,
    memuat: Boolean = false,
    galat: Boolean = false,
    berhasil: Boolean = false,
    kosong: Boolean = false
): KeadaanKomponen {
    val ditekan by sumberInteraksi.collectIsPressedAsState()
    val fokus by sumberInteraksi.collectIsFocusedAsState()
    return when {
        memuat -> KeadaanKomponen.MEMUAT
        !aktif -> KeadaanKomponen.NONAKTIF
        galat -> KeadaanKomponen.GALAT
        berhasil -> KeadaanKomponen.BERHASIL
        ditekan -> KeadaanKomponen.DITEKAN
        fokus -> KeadaanKomponen.FOKUS
        kosong -> KeadaanKomponen.KOSONG
        else -> KeadaanKomponen.NORMAL
    }
}

/**
 * Efek tekan (mengecil ke [SKALA_DITEKAN]) dan garis fokus `primary` untuk komponen yang bisa ditekan,
 * sekaligus melaporkan [keadaan] ke semantik.
 */
@Composable
internal fun Modifier.efekInteraksi(sumberInteraksi: InteractionSource, keadaan: KeadaanKomponen, sudut: Dp): Modifier {
    val ditekan by sumberInteraksi.collectIsPressedAsState()
    val fokus by sumberInteraksi.collectIsFocusedAsState()
    val disorot by sumberInteraksi.collectIsHoveredAsState()
    val skala by animateFloatAsState(
        targetValue = if (ditekan && keadaan != KeadaanKomponen.NONAKTIF) SKALA_DITEKAN else 1f,
        animationSpec = tween(TokenDad.Animasi.MIKRO_MS, easing = TokenDad.Animasi.standard),
        label = "skalaTekan"
    )
    val warnaFokus = MaterialTheme.colorScheme.primary
    return this
        .semantics { keadaanKomponen = keadaan }
        .graphicsLayer {
            scaleX = skala
            scaleY = skala
        }.drawWithContent {
            drawContent()
            if (disorot && keadaan == KeadaanKomponen.NORMAL) {
                drawRoundRect(
                    warnaFokus.copy(alpha = 0.08f),
                    cornerRadius = CornerRadius(sudut.toPx())
                )
            }
            if (fokus) {
                val tebal = TEBAL_GARIS_FOKUS.toPx()
                val geser = JARAK_GARIS_FOKUS.toPx() + tebal / 2
                drawRoundRect(
                    color = warnaFokus,
                    topLeft = Offset(-geser, -geser),
                    size = Size(size.width + geser * 2, size.height + geser * 2),
                    cornerRadius = CornerRadius(sudut.toPx() + geser),
                    style = Stroke(tebal)
                )
            }
        }
}
