package id.desainajadulu.fitur.pascaproduksi.serahterima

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
import id.desainajadulu.core.data.serahterima.FakeSerahTerimaRepository
import id.desainajadulu.core.data.serahterima.RingkasSerahTerima
import id.desainajadulu.core.data.serahterima.SerahTerimaRepository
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
import id.desainajadulu.fitur.pascaproduksi.umum.jadwalPasca
import id.desainajadulu.fitur.pascaproduksi.umum.namaJalur
import id.desainajadulu.fitur.pascaproduksi.umum.namaStatusSerahTerima
import id.desainajadulu.fitur.pascaproduksi.umum.peta
import id.desainajadulu.fitur.pascaproduksi.umum.tanggalPasca
import id.desainajadulu.fitur.pascaproduksi.umum.warnaJalur
import id.desainajadulu.fitur.pascaproduksi.umum.warnaStatusSerahTerima

const val TAG_ANTREAN_SERAH_TERIMA = "antrean_serah_terima"

/** Antrean serah terima dari repositori, dipakai layar dan tes. */
fun antreanSerahTerimaViewModel(repositori: SerahTerimaRepository) =
    AntreanViewModel<RingkasSerahTerima>({ it.id }) { kursor ->
        repositori.antrean(kursor).peta { Halaman(it.serahTerima, it.kursorBerikutnya) }
    }

/**
 * Antrean serah terima (TASK-057, F-054): pesanan lulus QC yang belum selesai diserahkan, urut jadwal instalasi atau
 * tenggat. Kartu menandai yang masih terkunci saldo, tanpa menampilkan nominal.
 */
@Composable
fun LayarAntreanSerahTerima(
    onBuka: (String) -> Unit,
    onKembali: (() -> Unit)? = null,
    repositori: SerahTerimaRepository? = null,
    model: AntreanViewModel<RingkasSerahTerima> = viewModel(
        key = "antrean-serah-terima",
        factory = viewModelFactory {
            initializer { antreanSerahTerimaViewModel(repositori ?: FakeSerahTerimaRepository()) }
        }
    )
) {
    val keadaan by model.keadaan.collectAsStateWithLifecycle()
    MuatUlangSaatKembali(model::muat)
    Column(Modifier.fillMaxSize()) {
        BilahAtas(judul = stringResource(R.string.srt_antrean_judul), onKembali = onKembali)
        if (keadaan.item.any { it.demo }) LabelDemo()
        Keterangan(stringResource(R.string.srt_antrean_urutan), Modifier.padding(horizontal = TokenDad.Jarak.j4))
        DaftarDad(
            item = keadaan.item,
            kunci = { it.id },
            kosong = {
                LayarKosong(
                    judul = stringResource(R.string.srt_kosong),
                    keterangan = stringResource(R.string.srt_kosong_keterangan)
                )
            },
            modifier = Modifier.fillMaxWidth().weight(1f).testTag(TAG_ANTREAN_SERAH_TERIMA),
            memuat = keadaan.memuat,
            pesanGalat = if (keadaan.galat) keadaan.pesanGalat ?: stringResource(R.string.pas_galat_muat) else null,
            onCobaLagi = model::muat,
            memuatBerikutnya = keadaan.memuatBerikutnya,
            onMuatBerikutnya = keadaan.kursor?.let { { model.muatBerikutnya() } }
        ) { s ->
            Column(
                Modifier.fillMaxWidth().padding(horizontal = TokenDad.Jarak.j4, vertical = TokenDad.Jarak.j1),
                horizontalAlignment = Alignment.CenterHorizontally
            ) {
                KartuRingkasSerahTerima(s, { onBuka(s.id) }, Modifier.widthIn(max = LEBAR_ISI_MAKS).fillMaxWidth())
            }
        }
    }
}

@Composable
internal fun KartuRingkasSerahTerima(s: RingkasSerahTerima, onKlik: () -> Unit, modifier: Modifier = Modifier) {
    KartuDad(modifier = modifier, onKlik = onKlik) {
        Row(
            Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically
        ) {
            Text(s.pesanan.nomor, style = MaterialTheme.typography.labelLarge, fontWeight = FontWeight.Bold)
            ChipWarna(stringResource(namaStatusSerahTerima(s.status)), warnaStatusSerahTerima(s.status))
        }
        Text(
            s.pesanan.judul,
            style = MaterialTheme.typography.titleMedium,
            maxLines = 2,
            overflow = TextOverflow.Ellipsis
        )
        Keterangan(s.pesanan.pelanggan.nama)
        FlowRow(
            horizontalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j2),
            verticalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j1)
        ) {
            ChipWarna(stringResource(namaJalur(s.jalur)), warnaJalur(s.jalur))
            if (s.terkunci) ChipWarna(stringResource(R.string.srt_terkunci_chip), WarnaStatusDad.menunggu)
        }
        val jadwal = s.jadwalInstalasi
        Text(
            when {
                jadwal != null -> stringResource(R.string.srt_jadwal_instalasi_singkat, jadwalPasca(jadwal))
                else -> stringResource(
                    R.string.srt_pj_tenggat,
                    s.penanggungJawab.nama,
                    s.tenggat?.let(::tanggalPasca) ?: stringResource(R.string.pas_tanpa_tenggat)
                )
            },
            style = MaterialTheme.typography.bodySmall
        )
    }
}
