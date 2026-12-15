package id.desainajadulu.fitur.pesanan.layar

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.unit.dp
import id.desainajadulu.core.data.pesanan.PerubahanOrder
import id.desainajadulu.core.data.pesanan.StatusPerubahan
import id.desainajadulu.core.desain.TokenDad
import id.desainajadulu.fitur.pesanan.R
import id.desainajadulu.fitur.pesanan.model.waktuRiwayat

/**
 * Kartu di layar Perubahan order (TASK-043b-2), mengikuti rancangan Stitch
 * `docs/desain/stitch/TASK-043b/2-android-perubahan-order.webp`.
 */

private val UKURAN_IKON = 20.dp

@Composable
internal fun namaStatusPerubahan(kode: String): String = stringResource(
    when (kode) {
        StatusPerubahan.DICATAT -> R.string.ubah_status_dicatat
        StatusPerubahan.DINILAI -> R.string.ubah_status_dinilai
        StatusPerubahan.MENYIAPKAN_REVISI -> R.string.ubah_status_draf
        StatusPerubahan.MENUNGGU_PELANGGAN -> R.string.ubah_status_menunggu_pelanggan
        StatusPerubahan.DITOLAK_PELANGGAN -> R.string.ubah_status_ditolak_pelanggan
        StatusPerubahan.KEDALUWARSA -> R.string.ubah_status_kedaluwarsa
        StatusPerubahan.DISETUJUI_PELANGGAN -> R.string.ubah_status_disetujui_pelanggan
        StatusPerubahan.MENUNGGU_OWNER -> R.string.ubah_status_menunggu_owner
        StatusPerubahan.DITOLAK_OWNER -> R.string.ubah_status_ditolak_owner
        StatusPerubahan.SIAP_DITERAPKAN -> R.string.ubah_status_siap
        StatusPerubahan.DITERAPKAN -> R.string.ubah_status_diterapkan
        else -> R.string.ubah_status_dibatalkan
    }
)

/** Penanda status perubahan berupa teks berlatar; bukan tombol. */
@Composable
internal fun ChipPerubahan(status: String) {
    val (latar, teks) = when {
        status in STATUS_GAGAL -> MaterialTheme.colorScheme.errorContainer to MaterialTheme.colorScheme.onErrorContainer
        status == StatusPerubahan.DITERAPKAN ->
            MaterialTheme.colorScheme.secondaryContainer to
                MaterialTheme.colorScheme.onSecondaryContainer
        status == StatusPerubahan.MENUNGGU_OWNER || status == StatusPerubahan.MENUNGGU_PELANGGAN ->
            MaterialTheme.colorScheme.tertiaryContainer to MaterialTheme.colorScheme.onTertiaryContainer
        else -> MaterialTheme.colorScheme.surfaceVariant to MaterialTheme.colorScheme.onSurfaceVariant
    }
    Text(
        namaStatusPerubahan(status),
        style = MaterialTheme.typography.labelMedium,
        color = teks,
        modifier = Modifier
            .background(latar, RoundedCornerShape(TokenDad.Sudut.kecil))
            .padding(horizontal = TokenDad.Jarak.j2, vertical = TokenDad.Jarak.j1)
    )
}

/** Kotak info oranye berikon (rancangan Stitch): produksi tetap memakai spesifikasi lama. */
@Composable
internal fun KotakInfoProduksi() {
    Row(
        Modifier
            .fillMaxWidth()
            .background(MaterialTheme.colorScheme.tertiaryContainer, RoundedCornerShape(TokenDad.Sudut.sedang))
            .border(1.dp, MaterialTheme.colorScheme.tertiary, RoundedCornerShape(TokenDad.Sudut.sedang))
            .padding(TokenDad.Jarak.j3),
        horizontalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j2)
    ) {
        Icon(
            painterResource(R.drawable.ubah_ikon_info),
            contentDescription = null,
            tint = MaterialTheme.colorScheme.onTertiaryContainer,
            modifier = Modifier.size(UKURAN_IKON)
        )
        Text(
            stringResource(R.string.ubah_info_produksi),
            style = MaterialTheme.typography.bodyMedium,
            color = MaterialTheme.colorScheme.onTertiaryContainer
        )
    }
}

/** Kepala kartu: judul di kiri, ikon atau lencana di kanan. */
@Composable
internal fun KepalaKartu(judul: String, ikon: Int? = null, kanan: (@Composable () -> Unit)? = null) {
    Row(verticalAlignment = Alignment.Top, horizontalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j2)) {
        Text(
            judul,
            style = MaterialTheme.typography.titleMedium,
            modifier = Modifier.weight(1f).semantics {
                heading()
            }
        )
        ikon?.let {
            Icon(painterResource(it), null, Modifier.size(UKURAN_IKON), MaterialTheme.colorScheme.primary)
        }
        kanan?.invoke()
    }
}

@Composable
internal fun KartuPermintaan(o: PerubahanOrder) {
    KartuUbah {
        Row(verticalAlignment = Alignment.CenterVertically) {
            Text(
                stringResource(R.string.ubah_label_permintaan),
                style = MaterialTheme.typography.labelMedium,
                color = MaterialTheme.colorScheme.onSurfaceVariant,
                modifier = Modifier
                    .background(MaterialTheme.colorScheme.surfaceVariant, RoundedCornerShape(TokenDad.Sudut.kecil))
                    .padding(horizontal = TokenDad.Jarak.j2, vertical = TokenDad.Jarak.j1)
            )
            Spacer(Modifier.weight(1f))
            Icon(
                painterResource(R.drawable.ubah_ikon_dokumen),
                null,
                Modifier.size(UKURAN_IKON),
                MaterialTheme.colorScheme.primary
            )
        }
        Text(o.nomor, style = MaterialTheme.typography.titleMedium, modifier = Modifier.semantics { heading() })
        Text(o.permintaan, style = MaterialTheme.typography.bodyLarge)
        o.persetujuan?.alasanDitolak?.let {
            Text(
                stringResource(R.string.ubah_alasan_owner_tolak, it),
                style = MaterialTheme.typography.bodyMedium,
                color = MaterialTheme.colorScheme.error
            )
        }
        o.diterapkan?.let {
            TeksSamar(stringResource(R.string.ubah_diterapkan_oleh, it.oleh.nama, waktuRiwayat(it.pada)))
        }
        o.dibatalkan?.let {
            TeksSamar(stringResource(R.string.ubah_dibatalkan_oleh, it.oleh.nama, waktuRiwayat(it.pada), it.alasan))
        }
        HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant)
        Row(verticalAlignment = Alignment.CenterVertically) {
            Text(
                stringResource(R.string.ubah_dicatat_oleh_label, o.dicatat.oleh.nama),
                style = MaterialTheme.typography.bodySmall,
                modifier = Modifier.weight(1f)
            )
            Text(
                waktuRiwayat(o.dicatat.pada),
                style = MaterialTheme.typography.bodySmall,
                color = MaterialTheme.colorScheme.onSurfaceVariant
            )
        }
    }
}

/** Hasil penilaian dampak per kotak bergaris; bila belum ada dan pelaku boleh menilai, layar menampilkan formulir. */
@Composable
internal fun KartuDampak(o: PerubahanOrder) {
    KartuUbah {
        KepalaKartu(stringResource(R.string.ubah_dampak_judul), ikon = R.drawable.ubah_ikon_grafik)
        val p = o.penilaian
        if (p == null) {
            TeksSamar(stringResource(R.string.ubah_dampak_belum))
        } else {
            KotakDampak(stringResource(R.string.ubah_bahan), p.bahan)
            KotakDampak(stringResource(R.string.ubah_jadwal), p.jadwal)
            KotakDampak(stringResource(R.string.ubah_pekerjaan), p.pekerjaanBerjalan)
            TeksSamar(stringResource(R.string.ubah_dinilai_oleh, p.oleh.nama, waktuRiwayat(p.pada)))
        }
    }
}

@Composable
private fun KotakDampak(label: String, isi: String) {
    Column(
        Modifier
            .fillMaxWidth()
            .border(1.dp, MaterialTheme.colorScheme.outlineVariant, RoundedCornerShape(TokenDad.Sudut.kecil))
            .padding(TokenDad.Jarak.j3),
        verticalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j1)
    ) {
        Text(label, style = MaterialTheme.typography.bodyMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
        Text(isi, style = MaterialTheme.typography.bodyLarge)
    }
}

@Composable
internal fun KartuRiwayatPerubahan(riwayat: List<PerubahanOrder>) {
    if (riwayat.isEmpty()) return
    KartuUbah {
        JudulBagian(stringResource(R.string.ubah_riwayat))
        riwayat.forEach { o ->
            Row(verticalAlignment = Alignment.CenterVertically) {
                Column(Modifier.weight(1f)) {
                    Text(o.nomor, style = MaterialTheme.typography.labelLarge)
                    Text(o.permintaan, style = MaterialTheme.typography.bodySmall, maxLines = 2)
                    TeksSamar(waktuRiwayat((o.diterapkan?.pada ?: o.dibatalkan?.pada) ?: o.dicatat.pada))
                }
                ChipPerubahan(o.status)
            }
        }
    }
}
