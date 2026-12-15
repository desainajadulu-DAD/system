package id.desainajadulu.fitur.pesanan.layar

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.semantics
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

private val KETERANGAN_TAHAP = listOf(
    R.string.ubah_tahap_ket_dicatat,
    R.string.ubah_tahap_ket_dampak,
    R.string.ubah_tahap_ket_revisi,
    R.string.ubah_tahap_ket_owner,
    R.string.ubah_tahap_ket_terapkan
)

/**
 * Kartu "Tahapan perubahan" seperti rancangan Stitch Android: tiap langkah berikon bulat (centang = selesai,
 * cincin = sekarang, silang = berhenti, jam = belum) dengan judul dan keterangan; dibacakan per langkah.
 */
@Composable
internal fun KartuTahapan(o: PerubahanOrder) {
    val judul = judulTahapan(o)
    val keadaan = keadaanTahapan(o.status)
    KartuUbah {
        Row(verticalAlignment = Alignment.CenterVertically) {
            Text(
                stringResource(R.string.ubah_tahapan),
                style = MaterialTheme.typography.titleMedium,
                modifier = Modifier.weight(1f).semantics { heading() }
            )
            ChipPerubahan(o.status)
        }
        judul.zip(keadaan).forEachIndexed { i, (j, k) ->
            val bacaan = stringResource(
                when (k) {
                    KeadaanTahap.SELESAI -> R.string.ubah_tahap_selesai
                    KeadaanTahap.SEKARANG -> R.string.ubah_tahap_sekarang
                    KeadaanTahap.GAGAL -> R.string.ubah_tahap_gagal
                    KeadaanTahap.NANTI -> R.string.ubah_tahap_nanti
                },
                j
            )
            Row(
                Modifier.fillMaxWidth().clearAndSetSemantics { contentDescription = bacaan },
                horizontalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j3)
            ) {
                IkonTahap(k)
                Column(Modifier.weight(1f)) {
                    Text(
                        j,
                        style = MaterialTheme.typography.bodyLarge,
                        fontWeight = if (k == KeadaanTahap.NANTI) FontWeight.Normal else FontWeight.SemiBold,
                        color = when (k) {
                            KeadaanTahap.SEKARANG -> MaterialTheme.colorScheme.primary
                            KeadaanTahap.GAGAL -> MaterialTheme.colorScheme.error
                            KeadaanTahap.NANTI -> MaterialTheme.colorScheme.onSurfaceVariant
                            KeadaanTahap.SELESAI -> Color.Unspecified
                        }
                    )
                    Text(
                        stringResource(KETERANGAN_TAHAP[i]),
                        style = MaterialTheme.typography.bodyMedium,
                        color = MaterialTheme.colorScheme.onSurfaceVariant
                    )
                }
            }
        }
    }
}

@Composable
private fun IkonTahap(k: KeadaanTahap) {
    val warna = MaterialTheme.colorScheme
    val bentuk = Modifier.size(UKURAN_IKON_TAHAP).clip(CircleShape)
    when (k) {
        KeadaanTahap.SELESAI -> Box(bentuk.background(warna.primary), contentAlignment = Alignment.Center) {
            Icon(painterResource(R.drawable.ubah_ikon_centang), null, Modifier.size(UKURAN_ISI_IKON), warna.onPrimary)
        }
        KeadaanTahap.GAGAL -> Box(bentuk.background(warna.error), contentAlignment = Alignment.Center) {
            Icon(painterResource(R.drawable.ubah_ikon_silang), null, Modifier.size(UKURAN_ISI_IKON), warna.onError)
        }
        KeadaanTahap.SEKARANG -> Box(
            bentuk.background(warna.primaryContainer).border(TEBAL_CINCIN, warna.primary, CircleShape),
            contentAlignment = Alignment.Center
        ) {
            Box(Modifier.size(UKURAN_TITIK).background(warna.primary, CircleShape))
        }
        KeadaanTahap.NANTI -> Box(bentuk, contentAlignment = Alignment.Center) {
            Icon(painterResource(R.drawable.ubah_ikon_jam), null, Modifier.size(UKURAN_IKON_TAHAP), warna.outline)
        }
    }
}

private val UKURAN_IKON_TAHAP = 24.dp
private val UKURAN_ISI_IKON = 16.dp
private val UKURAN_TITIK = 8.dp
private val TEBAL_CINCIN = 2.dp
