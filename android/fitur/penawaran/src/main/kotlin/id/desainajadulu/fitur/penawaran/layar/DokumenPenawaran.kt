package id.desainajadulu.fitur.penawaran.layar

import androidx.activity.compose.BackHandler
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import id.desainajadulu.core.data.penawaran.IsiPenawaran
import id.desainajadulu.core.data.penawaran.JenisDiskon
import id.desainajadulu.core.data.penawaran.RingkasPelangganPenawaran
import id.desainajadulu.core.data.penawaran.RingkasanHitung
import id.desainajadulu.core.data.penawaran.subtotalBaris
import id.desainajadulu.core.desain.TokenDad
import id.desainajadulu.core.desain.komponen.BilahAtas
import id.desainajadulu.core.desain.komponen.FormatRupiah
import id.desainajadulu.fitur.penawaran.R

const val TAG_DOKUMEN_PENAWARAN = "dokumen-penawaran"

/** Data kepala dokumen; [nomor] kosong untuk penawaran yang belum pernah disimpan. */
data class KepalaDokumen(
    val nomor: String?,
    val versi: Int?,
    val pelanggan: RingkasPelangganPenawaran,
    val tanggal: String?
)

/**
 * Pratinjau dokumen penawaran di layar (keputusan desain TASK-039): isi sama dengan PDF berkop yang nanti dibuat
 * server di TASK-032. Tombol kembali HP menutup pratinjau.
 */
@Composable
fun LayarPratinjauPenawaran(kepala: KepalaDokumen, isi: IsiPenawaran, ringkasan: RingkasanHitung, onTutup: () -> Unit) {
    BackHandler(onBack = onTutup)
    Surface(Modifier.fillMaxSize()) {
        Column(Modifier.fillMaxSize()) {
            BilahAtas(judul = stringResource(R.string.pratinjau_judul), onKembali = onTutup)
            Column(
                Modifier
                    .fillMaxSize()
                    .verticalScroll(rememberScrollState())
                    .padding(TokenDad.Jarak.j4)
                    .widthIn(max = LEBAR_ISI_MAKSIMAL),
                verticalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j3)
            ) {
                Text(stringResource(R.string.pratinjau_catatan), style = MaterialTheme.typography.bodySmall)
                DokumenPenawaran(kepala, isi, ringkasan)
            }
        }
    }
}

@Composable
fun DokumenPenawaran(
    kepala: KepalaDokumen,
    isi: IsiPenawaran,
    ringkasan: RingkasanHitung,
    modifier: Modifier = Modifier
) {
    Surface(
        modifier = modifier.fillMaxWidth().testTag(TAG_DOKUMEN_PENAWARAN),
        shape = MaterialTheme.shapes.medium,
        tonalElevation = TokenDad.Jarak.j1
    ) {
        Column(Modifier.padding(TokenDad.Jarak.j4), verticalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j3)) {
            KepalaDokumenPenawaran(kepala)
            HorizontalDivider()
            JudulBagian(stringResource(R.string.pratinjau_rincian))
            isi.baris.forEach { b ->
                BarisDokumen(
                    kiri = "${b.deskripsi}\n${b.jumlah} ${b.satuan} × ${FormatRupiah.teks(b.hargaSatuanRp)}",
                    kanan = FormatRupiah.teks(subtotalBaris(b))
                )
            }
            isi.biayaTambahan.forEach { BarisDokumen(it.deskripsi, FormatRupiah.teks(it.nominalRp)) }
            HorizontalDivider()
            RingkasanDokumen(isi, ringkasan)
            TerminDokumen(isi, ringkasan)
            KetentuanDokumen(isi)
        }
    }
}

@Composable
private fun KepalaDokumenPenawaran(kepala: KepalaDokumen) {
    Text(
        listOfNotNull(kepala.nomor, kepala.versi?.let { "v$it" }).joinToString(" · ").ifEmpty {
            stringResource(R.string.penawaran_judul_baru)
        },
        style = MaterialTheme.typography.titleLarge
    )
    BarisDokumen(
        stringResource(R.string.pratinjau_kepada),
        listOfNotNull(kepala.pelanggan.nama, kepala.pelanggan.namaUsaha).joinToString("\n")
    )
    kepala.tanggal?.let { BarisDokumen(stringResource(R.string.pratinjau_tanggal), tanggalPendek(it)) }
}

@Composable
private fun RingkasanDokumen(isi: IsiPenawaran, ringkasan: RingkasanHitung) {
    BarisDokumen(stringResource(R.string.penawaran_subtotal), FormatRupiah.teks(ringkasan.subtotalRp))
    isi.diskon?.let { d ->
        val label = if (d.jenis == JenisDiskon.PERSEN) {
            "${stringResource(R.string.penawaran_diskon)} ${persenTeks(d.nilaiBp ?: 0)}"
        } else {
            stringResource(R.string.penawaran_diskon)
        }
        BarisDokumen(label, stringResource(R.string.penawaran_minus, FormatRupiah.teks(ringkasan.diskonRp)))
    }
    BarisDokumen(stringResource(R.string.penawaran_total), FormatRupiah.teks(ringkasan.totalRp), tebal = true)
}

@Composable
private fun TerminDokumen(isi: IsiPenawaran, ringkasan: RingkasanHitung) {
    JudulBagian(stringResource(R.string.penawaran_termin))
    isi.termin.forEachIndexed { i, t ->
        val nominal = ringkasan.terminRp.getOrNull(i)?.let(FormatRupiah::teks) ?: "—"
        BarisDokumen(
            kiri = listOfNotNull("${t.nama} (${persenTeks(t.persenBp)})", t.syarat).joinToString("\n"),
            kanan = nominal
        )
    }
}

@Composable
private fun KetentuanDokumen(isi: IsiPenawaran) {
    val k = isi.ketentuan
    val belum = stringResource(R.string.pratinjau_belum_diatur)
    JudulBagian(stringResource(R.string.penawaran_ketentuan))
    BarisDokumen(stringResource(R.string.penawaran_masa_berlaku), isi.berlakuSampai?.let(::tanggalPendek) ?: belum)
    BarisDokumen(stringResource(R.string.penawaran_estimasi), k.estimasiPengerjaan ?: belum)
    BarisDokumen(
        stringResource(R.string.penawaran_jatah_revisi),
        k.jatahRevisi?.let { stringResource(R.string.pratinjau_revisi, it) } ?: belum
    )
    k.pengecualian?.let { BarisDokumen(stringResource(R.string.penawaran_pengecualian), it) }
    k.garansi?.let { BarisDokumen(stringResource(R.string.penawaran_garansi), it) }
    k.ketentuanPembatalan?.let { BarisDokumen(stringResource(R.string.penawaran_pembatalan), it) }
    isi.catatan?.let { Text(it, style = MaterialTheme.typography.bodyMedium) }
}

@Composable
internal fun BarisDokumen(kiri: String, kanan: String, tebal: Boolean = false) {
    val gaya = if (tebal) {
        MaterialTheme.typography.titleMedium.copy(fontWeight = FontWeight.Bold)
    } else {
        MaterialTheme.typography.bodyMedium
    }
    Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j3)) {
        Text(kiri, style = gaya, modifier = Modifier.weight(1f))
        Text(kanan, style = gaya, textAlign = TextAlign.End)
    }
}
