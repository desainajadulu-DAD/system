package id.desainajadulu.fitur.pesanan.layar

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.semantics
import id.desainajadulu.core.data.pesanan.PerubahanOrder
import id.desainajadulu.core.data.pesanan.RevisiPerubahan
import id.desainajadulu.core.data.pesanan.StatusPerubahan
import id.desainajadulu.core.desain.TokenDad
import id.desainajadulu.core.desain.komponen.FormatRupiah
import id.desainajadulu.core.desain.komponen.KartuDad
import id.desainajadulu.fitur.pesanan.R
import id.desainajadulu.fitur.pesanan.model.waktuRiwayat

/** Kartu di layar Perubahan order (TASK-043b-2; Stitch `docs/desain/stitch/TASK-043b`). */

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

@Composable
internal fun KotakInfoProduksi() {
    Text(
        stringResource(R.string.ubah_info_produksi),
        style = MaterialTheme.typography.bodyMedium,
        color = MaterialTheme.colorScheme.onTertiaryContainer,
        modifier = Modifier
            .fillMaxWidth()
            .background(MaterialTheme.colorScheme.tertiaryContainer, RoundedCornerShape(TokenDad.Sudut.sedang))
            .padding(TokenDad.Jarak.j3)
    )
}

@Composable
internal fun KartuPermintaan(o: PerubahanOrder) {
    KartuDad(Modifier.fillMaxWidth()) {
        Row(verticalAlignment = Alignment.CenterVertically) {
            Text(
                stringResource(R.string.ubah_permintaan_nomor, o.nomor),
                style = MaterialTheme.typography.titleMedium,
                modifier = Modifier.weight(1f).semantics { heading() }
            )
            ChipPerubahan(o.status)
        }
        TahapanPerubahan(o)
        Text(o.permintaan, style = MaterialTheme.typography.bodyLarge)
        TeksSamar(stringResource(R.string.ubah_dicatat_oleh, o.dicatat.oleh.nama, waktuRiwayat(o.dicatat.pada)))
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
    }
}

/** Hasil penilaian dampak; bila belum ada dan pelaku boleh menilai, layar menampilkan formulir sebagai gantinya. */
@Composable
internal fun KartuDampak(o: PerubahanOrder) {
    KartuDad(Modifier.fillMaxWidth()) {
        JudulBagian(stringResource(R.string.ubah_dampak))
        val p = o.penilaian
        if (p == null) {
            TeksSamar(stringResource(R.string.ubah_dampak_belum))
        } else {
            BarisTeks(stringResource(R.string.ubah_bahan), p.bahan)
            BarisTeks(stringResource(R.string.ubah_jadwal), p.jadwal)
            BarisTeks(stringResource(R.string.ubah_pekerjaan), p.pekerjaanBerjalan)
            TeksSamar(stringResource(R.string.ubah_dinilai_oleh, p.oleh.nama, waktuRiwayat(p.pada)))
        }
    }
}

@Composable
private fun BarisTeks(label: String, isi: String) {
    Text(label, style = MaterialTheme.typography.labelLarge)
    Text(isi, style = MaterialTheme.typography.bodyMedium)
}

@Composable
private fun namaStatusVersi(kode: String): String = stringResource(
    when (kode) {
        "DRAF" -> R.string.ubah_versi_draf
        "TERKIRIM" -> R.string.ubah_versi_terkirim
        "DISETUJUI" -> R.string.ubah_versi_disetujui
        "DITOLAK" -> R.string.ubah_versi_ditolak
        else -> R.string.ubah_versi_kedaluwarsa
    }
)

/** Teks rupiah bertanda untuk selisih: "+Rp600.000", "−Rp150.000", atau "Rp0". */
fun teksSelisih(selisihRp: Long): String = when {
    selisihRp > 0 -> "+${FormatRupiah.teks(selisihRp)}"
    selisihRp < 0 -> "−${FormatRupiah.teks(-selisihRp)}"
    else -> FormatRupiah.teks(0)
}

@Composable
internal fun KartuRevisi(v: RevisiPerubahan) {
    KartuDad(Modifier.fillMaxWidth()) {
        JudulBagian(stringResource(R.string.ubah_revisi, v.nomorPenawaran, v.nomorVersi))
        BarisNilai(stringResource(R.string.ubah_status_versi), namaStatusVersi(v.statusVersi), penting = true)
        val u = v.uang
        if (u == null) {
            TeksSamar(stringResource(R.string.ubah_uang_tersembunyi))
        } else {
            BarisNilai(stringResource(R.string.ubah_total_lama), FormatRupiah.teks(u.totalLamaRp))
            BarisNilai(stringResource(R.string.ubah_total_baru), FormatRupiah.teks(u.totalBaruRp))
            BarisNilai(stringResource(R.string.ubah_selisih), teksSelisih(u.selisihRp), penting = true)
            BarisNilai(stringResource(R.string.ubah_dp_lama), FormatRupiah.teks(u.dpSyaratLamaRp))
            BarisNilai(stringResource(R.string.ubah_dp_baru), FormatRupiah.teks(u.dpSyaratBaruRp))
            TeksSamar(
                stringResource(
                    when {
                        u.selisihRp > 0 -> R.string.ubah_uang_naik
                        u.selisihRp < 0 -> R.string.ubah_uang_turun
                        else -> R.string.ubah_uang_sama
                    }
                )
            )
        }
        if (v.statusVersi == "DRAF" || v.statusVersi == "TERKIRIM") {
            TeksSamar(stringResource(R.string.ubah_revisi_di_penawaran, v.nomorPenawaran))
        }
    }
}

@Composable
internal fun KartuRiwayatPerubahan(riwayat: List<PerubahanOrder>) {
    if (riwayat.isEmpty()) return
    KartuDad(Modifier.fillMaxWidth()) {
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
