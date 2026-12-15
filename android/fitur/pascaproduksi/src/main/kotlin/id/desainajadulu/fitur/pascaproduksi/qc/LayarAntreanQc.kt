package id.desainajadulu.fitur.pascaproduksi.qc

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.widthIn
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewmodel.compose.viewModel
import androidx.lifecycle.viewmodel.initializer
import androidx.lifecycle.viewmodel.viewModelFactory
import id.desainajadulu.core.data.qc.FakeQcRepository
import id.desainajadulu.core.data.qc.QcRepository
import id.desainajadulu.core.data.qc.RingkasQc
import id.desainajadulu.core.desain.TokenDad
import id.desainajadulu.core.desain.WarnaStatusDad
import id.desainajadulu.core.desain.komponen.BilahAtas
import id.desainajadulu.core.desain.komponen.DaftarDad
import id.desainajadulu.core.desain.komponen.KartuDad
import id.desainajadulu.core.desain.komponen.LayarKosong
import id.desainajadulu.fitur.pascaproduksi.R
import id.desainajadulu.fitur.pascaproduksi.umum.AntreanViewModel
import id.desainajadulu.fitur.pascaproduksi.umum.ChipWarna
import id.desainajadulu.fitur.pascaproduksi.umum.Halaman
import id.desainajadulu.fitur.pascaproduksi.umum.Keterangan
import id.desainajadulu.fitur.pascaproduksi.umum.LEBAR_ISI_MAKS
import id.desainajadulu.fitur.pascaproduksi.umum.LabelDemo
import id.desainajadulu.fitur.pascaproduksi.umum.MuatUlangSaatKembali
import id.desainajadulu.fitur.pascaproduksi.umum.namaJalur
import id.desainajadulu.fitur.pascaproduksi.umum.namaStatusQc
import id.desainajadulu.fitur.pascaproduksi.umum.peta
import id.desainajadulu.fitur.pascaproduksi.umum.tanggalPasca
import id.desainajadulu.fitur.pascaproduksi.umum.warnaJalur
import id.desainajadulu.fitur.pascaproduksi.umum.warnaStatusQc

const val TAG_ANTREAN_QC = "antrean_qc"

/** Antrean QC dari repositori, dipakai layar dan tes. */
fun antreanQcViewModel(repositori: QcRepository) = AntreanViewModel<RingkasQc>({ it.id }) { kursor ->
    repositori.antrean(kursor).peta { Halaman(it.qc, it.kursorBerikutnya) }
}

/**
 * Antrean QC (TASK-057, F-053): pekerjaan yang menunggu pemeriksaan, sedang diperbaiki, atau menunggu keputusan
 * Manager, urut tenggat dari server. Kepala Produksi hanya melihat Jalur Proyek; Admin, Owner, dan Manager keduanya.
 */
@Composable
fun LayarAntreanQc(
    onBukaQc: (String) -> Unit,
    onKembali: (() -> Unit)? = null,
    repositori: QcRepository? = null,
    model: AntreanViewModel<RingkasQc> = viewModel(
        key = "antrean-qc",
        factory = viewModelFactory { initializer { antreanQcViewModel(repositori ?: FakeQcRepository()) } }
    )
) {
    val keadaan by model.keadaan.collectAsStateWithLifecycle()
    MuatUlangSaatKembali(model::muat)
    Column(Modifier.fillMaxSize()) {
        BilahAtas(judul = stringResource(R.string.qc_antrean_judul), onKembali = onKembali)
        if (keadaan.item.any { it.demo }) LabelDemo()
        Keterangan(stringResource(R.string.qc_antrean_urutan), Modifier.padding(horizontal = TokenDad.Jarak.j4))
        DaftarDad(
            item = keadaan.item,
            kunci = { it.id },
            kosong = {
                LayarKosong(
                    judul = stringResource(R.string.qc_kosong),
                    keterangan = stringResource(R.string.qc_kosong_keterangan)
                )
            },
            modifier = Modifier.fillMaxWidth().weight(1f).testTag(TAG_ANTREAN_QC),
            memuat = keadaan.memuat,
            pesanGalat = if (keadaan.galat) keadaan.pesanGalat ?: stringResource(R.string.pas_galat_muat) else null,
            onCobaLagi = model::muat,
            memuatBerikutnya = keadaan.memuatBerikutnya,
            onMuatBerikutnya = keadaan.kursor?.let { { model.muatBerikutnya() } }
        ) { q ->
            Column(
                Modifier.fillMaxWidth().padding(horizontal = TokenDad.Jarak.j4, vertical = TokenDad.Jarak.j1),
                horizontalAlignment = Alignment.CenterHorizontally
            ) {
                KartuRingkasQc(q, { onBukaQc(q.id) }, Modifier.widthIn(max = LEBAR_ISI_MAKS).fillMaxWidth())
            }
        }
    }
}

/** Kartu satu QC di antrean. Tanpa data uang: pemeriksa mutu tidak melihat harga. */
@Composable
internal fun KartuRingkasQc(q: RingkasQc, onKlik: () -> Unit, modifier: Modifier = Modifier) {
    KartuDad(modifier = modifier, onKlik = onKlik) {
        Row(
            Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically
        ) {
            Text(q.spk.nomor, style = MaterialTheme.typography.labelLarge, fontWeight = FontWeight.Bold)
            ChipWarna(stringResource(namaStatusQc(q.status)), warnaStatusQc(q.status))
        }
        Text(
            q.pesanan.judul,
            style = MaterialTheme.typography.titleMedium,
            maxLines = 2,
            overflow = TextOverflow.Ellipsis
        )
        Keterangan("${q.pesanan.nomor} · ${q.pesanan.pelanggan.nama}")
        FlowRow(
            horizontalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j2),
            verticalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j1)
        ) {
            ChipWarna(stringResource(namaJalur(q.jalur)), warnaJalur(q.jalur))
            if (q.putaran > 1) ChipWarna(stringResource(R.string.qc_putaran, q.putaran), WarnaStatusDad.draf)
            if (q.fotoWajib) ChipWarna(stringResource(R.string.qc_foto_wajib_chip), WarnaStatusDad.draf)
            if (q.terlambat) ChipWarna(stringResource(R.string.pas_terlambat), WarnaStatusDad.bermasalah)
        }
        Text(
            stringResource(
                R.string.qc_pemeriksa_tenggat,
                q.pemeriksa.nama,
                q.tenggat?.let(::tanggalPasca) ?: stringResource(R.string.pas_tanpa_tenggat)
            ),
            style = MaterialTheme.typography.bodySmall
        )
    }
}
