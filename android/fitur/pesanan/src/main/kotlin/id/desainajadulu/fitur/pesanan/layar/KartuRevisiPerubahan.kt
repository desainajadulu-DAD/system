package id.desainajadulu.fitur.pesanan.layar

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ColumnScope
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.unit.Dp
import id.desainajadulu.core.data.pesanan.RevisiPerubahan
import id.desainajadulu.core.desain.TokenDad
import id.desainajadulu.core.desain.komponen.FormatRupiah
import id.desainajadulu.core.desain.komponen.KartuDad
import id.desainajadulu.fitur.pesanan.R

/** Kartu revisi penawaran di layar Perubahan order (TASK-043b-2), mengikuti rancangan Stitch. */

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

/** Lencana status versi revisi; yang disetujui pelanggan berwarna toska seperti rancangan. */
@Composable
private fun ChipVersi(kode: String) {
    val w = MaterialTheme.colorScheme
    val (latar, teks) = when (kode) {
        "DISETUJUI" -> w.secondaryContainer to w.onSecondaryContainer
        "DITOLAK", "KEDALUWARSA" -> w.errorContainer to w.onErrorContainer
        "TERKIRIM" -> w.tertiaryContainer to w.onTertiaryContainer
        else -> w.surfaceVariant to w.onSurfaceVariant
    }
    Text(
        namaStatusVersi(kode),
        style = MaterialTheme.typography.labelMedium,
        color = teks,
        modifier = Modifier
            .background(latar, RoundedCornerShape(TokenDad.Sudut.kecil))
            .padding(horizontal = TokenDad.Jarak.j2, vertical = TokenDad.Jarak.j1)
    )
}

@Composable
internal fun KartuRevisi(v: RevisiPerubahan) {
    KartuUbah(TokenDad.Jarak.j2) {
        KepalaKartu(stringResource(R.string.ubah_revisi_judul, v.nomorPenawaran)) { ChipVersi(v.statusVersi) }
        TeksSamar(stringResource(R.string.ubah_versi_nomor, v.nomorVersi))
        val u = v.uang
        if (u == null) {
            TeksSamar(stringResource(R.string.ubah_uang_tersembunyi))
        } else {
            BarisNilai(stringResource(R.string.ubah_total_lama), FormatRupiah.teks(u.totalLamaRp))
            BarisNilai(stringResource(R.string.ubah_total_baru), FormatRupiah.teks(u.totalBaruRp))
            BarisNilai(stringResource(R.string.ubah_selisih), teksSelisih(u.selisihRp), penting = true)
            HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant)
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

/** Kartu layar Perubahan order dengan jarak antarbaris tetap, mengikuti kerapatan rancangan Stitch. */
@Composable
internal fun KartuUbah(jarak: Dp = TokenDad.Jarak.j3, isi: @Composable ColumnScope.() -> Unit) {
    KartuDad(Modifier.fillMaxWidth()) {
        Column(Modifier.fillMaxWidth(), verticalArrangement = Arrangement.spacedBy(jarak), content = isi)
    }
}
