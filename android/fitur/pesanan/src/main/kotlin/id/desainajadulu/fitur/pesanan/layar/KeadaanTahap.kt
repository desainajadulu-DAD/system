package id.desainajadulu.fitur.pesanan.layar

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import id.desainajadulu.core.data.pesanan.PerubahanOrder
import id.desainajadulu.core.data.pesanan.StatusPerubahan
import id.desainajadulu.core.desain.TokenDad
import id.desainajadulu.fitur.pesanan.R

/** Tahapan perubahan order (TASK-043b-2): lima langkah yang sama dengan web, dibacakan per langkah. */

enum class KeadaanTahap { SELESAI, SEKARANG, GAGAL, NANTI }

/** Langkah 0 dicatat, 1 dampak, 2 revisi ke pelanggan, 3 keputusan Owner, 4 diterapkan; sama dengan web. */
internal fun langkahSekarang(status: String): Int = when (status) {
    StatusPerubahan.DICATAT -> LANGKAH_DAMPAK
    StatusPerubahan.DINILAI, StatusPerubahan.MENYIAPKAN_REVISI, StatusPerubahan.MENUNGGU_PELANGGAN,
    StatusPerubahan.DITOLAK_PELANGGAN, StatusPerubahan.KEDALUWARSA -> LANGKAH_REVISI
    StatusPerubahan.DISETUJUI_PELANGGAN, StatusPerubahan.MENUNGGU_OWNER, StatusPerubahan.DITOLAK_OWNER -> LANGKAH_OWNER
    StatusPerubahan.SIAP_DITERAPKAN -> LANGKAH_TERAPKAN
    StatusPerubahan.DITERAPKAN -> JUMLAH_TAHAP
    else -> -1
}

private const val LANGKAH_DAMPAK = 1
private const val LANGKAH_REVISI = 2
private const val LANGKAH_OWNER = 3
private const val LANGKAH_TERAPKAN = 4

internal val STATUS_GAGAL =
    setOf(StatusPerubahan.DITOLAK_PELANGGAN, StatusPerubahan.KEDALUWARSA, StatusPerubahan.DITOLAK_OWNER)

/** Keadaan kelima tahapan untuk [status]; permintaan yang dibatalkan tidak punya langkah aktif. */
fun keadaanTahapan(status: String): List<KeadaanTahap> {
    val sekarang = langkahSekarang(status)
    return List(JUMLAH_TAHAP) { i ->
        when {
            sekarang < 0 -> if (i == 0) KeadaanTahap.SELESAI else KeadaanTahap.NANTI
            i < sekarang -> KeadaanTahap.SELESAI
            i == sekarang -> if (status in STATUS_GAGAL) KeadaanTahap.GAGAL else KeadaanTahap.SEKARANG
            else -> KeadaanTahap.NANTI
        }
    }
}

private const val JUMLAH_TAHAP = 5

@Composable
private fun judulTahapan(o: PerubahanOrder): List<String> {
    val owner = when {
        o.status == StatusPerubahan.DITOLAK_OWNER -> R.string.ubah_tahap_ditolak
        langkahSekarang(
            o.status
        ) > LANGKAH_OWNER &&
            o.persetujuan?.status == "DISETUJUI" -> R.string.ubah_tahap_disetujui
        langkahSekarang(o.status) > LANGKAH_OWNER -> R.string.ubah_tahap_diputuskan
        else -> R.string.ubah_tahap_keputusan
    }
    return listOf(
        R.string.ubah_tahap_dicatat,
        R.string.ubah_tahap_dampak,
        R.string.ubah_tahap_revisi,
        owner,
        R.string.ubah_tahap_diterapkan
    ).map { stringResource(it) }
}

@Composable
internal fun TahapanPerubahan(o: PerubahanOrder) {
    val judul = judulTahapan(o)
    val keadaan = keadaanTahapan(o.status)
    Column(verticalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j2)) {
        judul.zip(keadaan).forEach { (j, k) ->
            val (warna, bacaan) = when (k) {
                KeadaanTahap.SELESAI ->
                    MaterialTheme.colorScheme.secondary to
                        stringResource(R.string.ubah_tahap_selesai, j)
                KeadaanTahap.SEKARANG ->
                    MaterialTheme.colorScheme.primary to
                        stringResource(R.string.ubah_tahap_sekarang, j)
                KeadaanTahap.GAGAL -> MaterialTheme.colorScheme.error to stringResource(R.string.ubah_tahap_gagal, j)
                KeadaanTahap.NANTI ->
                    MaterialTheme.colorScheme.outlineVariant to
                        stringResource(R.string.ubah_tahap_nanti, j)
            }
            Row(
                Modifier.fillMaxWidth().clearAndSetSemantics { contentDescription = bacaan },
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j3)
            ) {
                Box(Modifier.size(UKURAN_TITIK).background(warna, CircleShape))
                Text(
                    j,
                    style = MaterialTheme.typography.bodyMedium,
                    fontWeight = if (k == KeadaanTahap.NANTI) FontWeight.Normal else FontWeight.Bold,
                    color = if (k ==
                        KeadaanTahap.NANTI
                    ) {
                        MaterialTheme.colorScheme.onSurfaceVariant
                    } else {
                        Color.Unspecified
                    }
                )
            }
        }
    }
}

private val UKURAN_TITIK = 12.dp
