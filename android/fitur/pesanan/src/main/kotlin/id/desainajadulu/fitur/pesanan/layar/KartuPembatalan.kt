package id.desainajadulu.fitur.pesanan.layar

import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.stringResource
import id.desainajadulu.core.data.pesanan.Pembatalan
import id.desainajadulu.core.data.pesanan.ResponsPembatalan
import id.desainajadulu.core.data.pesanan.StatusPembatalan
import id.desainajadulu.core.desain.komponen.FormatRupiah
import id.desainajadulu.core.desain.komponen.KartuDad
import id.desainajadulu.fitur.pesanan.R
import id.desainajadulu.fitur.pesanan.model.waktuRiwayat

/** Kartu ringkasan dan pengajuan di layar Batalkan pesanan (TASK-043a). */

/** Pekerjaan dan dana yang menjadi dasar keputusan. Aturan G2: DP tidak dikembalikan. */
@Composable
internal fun KartuSudahBerjalan(data: ResponsPembatalan) {
    val r = data.ringkasan
    KartuDad(Modifier.fillMaxWidth()) {
        JudulBagian(stringResource(R.string.batal_sudah_berjalan))
        r.pekerjaan.forEach { p ->
            Row(verticalAlignment = Alignment.CenterVertically) {
                Text(
                    stringResource(R.string.batal_pekerjaan, namaJalur(p.jalur)),
                    style = MaterialTheme.typography.bodyMedium,
                    modifier = Modifier.weight(1f)
                )
                ChipStatusKode(p.status)
            }
        }
        BarisNilai(stringResource(R.string.batal_total), FormatRupiah.teks(r.totalRp))
        BarisNilai(stringResource(R.string.batal_syarat_dp), FormatRupiah.teks(r.dpSyaratRp))
        BarisNilai(stringResource(R.string.batal_terverifikasi), FormatRupiah.teks(r.terverifikasiRp))
        if (r.menungguVerifikasiRp > 0) {
            BarisNilai(stringResource(R.string.batal_menunggu), FormatRupiah.teks(r.menungguVerifikasiRp))
        }
        BarisNilai(
            stringResource(R.string.batal_dp_tidak_kembali),
            FormatRupiah.teks(r.dpTidakDikembalikanRp),
            penting = true
        )
        if (r.kelebihanDpRp > 0) {
            BarisNilai(stringResource(R.string.batal_kelebihan), FormatRupiah.teks(r.kelebihanDpRp))
        }
        TeksSamar(stringResource(R.string.batal_aturan_dp))
    }
}

@Composable
internal fun KartuPengajuan(b: Pembatalan) {
    KartuDad(Modifier.fillMaxWidth()) {
        JudulBagian(
            b.persetujuan?.let { stringResource(R.string.batal_pengajuan_nomor, it.nomor) }
                ?: stringResource(R.string.batal_pengajuan)
        )
        BarisNilai(stringResource(R.string.batal_status), namaStatusPembatalan(b.status), penting = true)
        Text(stringResource(R.string.batal_alasan), style = MaterialTheme.typography.labelMedium)
        Text(b.alasan, style = MaterialTheme.typography.bodyMedium)
        BarisNilai(
            stringResource(R.string.batal_biaya_singkat),
            b.biayaKeluarRp?.let(FormatRupiah::teks) ?: stringResource(R.string.batal_tidak_diisi)
        )
        b.catatanBiaya?.let { TeksSamar(it) }
        BarisNilai(
            stringResource(R.string.batal_diajukan),
            "${b.diajukan.oleh.nama} · ${waktuRiwayat(b.diajukan.pada)}"
        )
        b.dijalankan?.let {
            BarisNilai(stringResource(R.string.batal_dijalankan), "${it.oleh.nama} · ${waktuRiwayat(it.pada)}")
        }
        b.persetujuan?.alasanDitolak?.let {
            Text(
                stringResource(R.string.batal_alasan_ditolak, it),
                style = MaterialTheme.typography.bodyMedium,
                color = MaterialTheme.colorScheme.error
            )
        }
    }
}

@Composable
private fun namaStatusPembatalan(kode: String): String = when (kode) {
    StatusPembatalan.MENUNGGU_PERSETUJUAN -> stringResource(R.string.batal_status_menunggu)
    StatusPembatalan.DISETUJUI -> stringResource(R.string.batal_status_disetujui)
    StatusPembatalan.DITOLAK -> stringResource(R.string.batal_status_ditolak)
    StatusPembatalan.SELESAI -> stringResource(R.string.batal_status_selesai)
    else -> kode
}

@Composable
internal fun TeksSamar(teks: String) {
    Text(teks, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
}
