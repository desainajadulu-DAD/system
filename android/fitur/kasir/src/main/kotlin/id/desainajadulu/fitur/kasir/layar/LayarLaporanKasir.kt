package id.desainajadulu.fitur.kasir.layar

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyListScope
import androidx.compose.foundation.lazy.items
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.LifecycleResumeEffect
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewmodel.compose.viewModel
import androidx.lifecycle.viewmodel.initializer
import androidx.lifecycle.viewmodel.viewModelFactory
import id.desainajadulu.core.data.kasir.FakeLaporanKasirRepository
import id.desainajadulu.core.data.kasir.LaporanHarianKasir
import id.desainajadulu.core.data.kasir.LaporanKasirRepository
import id.desainajadulu.core.desain.TokenDad
import id.desainajadulu.core.desain.komponen.BilahAtas
import id.desainajadulu.core.desain.komponen.KerangkaMemuat
import id.desainajadulu.core.desain.komponen.LayarGalat
import id.desainajadulu.core.desain.komponen.LayarKosong
import id.desainajadulu.core.desain.komponen.TombolIkon
import id.desainajadulu.core.desain.komponen.TombolKedua
import id.desainajadulu.core.umum.ZonaWib
import id.desainajadulu.core.umum.formatTanggal
import id.desainajadulu.fitur.kasir.R
import java.time.LocalDate

const val TAG_DAFTAR_LAPORAN = "daftar_laporan_kasir"
const val TAG_TANGGAL_LAPORAN = "tanggal_laporan_kasir"
private val LEBAR_LAPORAN_MAKS = 840.dp

/**
 * Laporan harian kasir untuk Owner dan Manager (TASK-119; keputusan N44): penjualan bersih per metode, void,
 * selisih tutup kasir, produk terlaris, dan non-tunai yang belum terverifikasi. Tanggal digeser per hari; CSV
 * dibagikan ke aplikasi lain untuk dibuka di spreadsheet.
 */
@Composable
fun LayarLaporanKasir(
    onPesan: (String) -> Unit,
    onKembali: () -> Unit,
    repositori: LaporanKasirRepository? = null,
    model: LaporanKasirViewModel = viewModel(
        factory = viewModelFactory { initializer { LaporanKasirViewModel(repositori ?: FakeLaporanKasirRepository()) } }
    )
) {
    val keadaan by model.keadaan.collectAsStateWithLifecycle()
    LifecycleResumeEffect(model) {
        model.muat()
        onPauseOrDispose { }
    }
    BagikanSaatSiap(keadaan, model, onPesan)

    Surface(Modifier.fillMaxSize(), color = MaterialTheme.colorScheme.background) {
        Column(Modifier.fillMaxSize()) {
            BilahAtas(judul = stringResource(R.string.laporan_judul), onKembali = onKembali)
            if (!keadaan.tersambungServer) {
                Text(
                    stringResource(R.string.laporan_data_contoh),
                    style = MaterialTheme.typography.labelMedium,
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                    modifier = Modifier.padding(horizontal = TokenDad.Jarak.j4)
                )
            }
            BilahTanggal(keadaan, model)
            IsiLaporan(keadaan, model, Modifier.weight(1f).fillMaxWidth())
        }
    }
}

/** Bagikan berkas begitu CSV siap, dan tampilkan galat CSV sekali. */
@Composable
private fun BagikanSaatSiap(keadaan: KeadaanLaporanKasir, model: LaporanKasirViewModel, onPesan: (String) -> Unit) {
    val konteks = LocalContext.current
    val judulPilihan = stringResource(R.string.laporan_bagikan_pilihan)
    val teksGagalBagikan = stringResource(R.string.laporan_bagikan_gagal)
    val teksGalatCsv = keadaan.galatCsv?.let { it.pesan ?: stringResource(R.string.laporan_galat_csv) }
    LaunchedEffect(keadaan.berkas) {
        val berkas = keadaan.berkas ?: return@LaunchedEffect
        if (!bagikanBerkasLaporan(konteks, berkas, judulPilihan)) onPesan(teksGagalBagikan)
        model.berkasDibagikan()
    }
    LaunchedEffect(teksGalatCsv) {
        if (teksGalatCsv != null) {
            onPesan(teksGalatCsv)
            model.galatCsvDitampilkan()
        }
    }
}

@Composable
private fun BilahTanggal(keadaan: KeadaanLaporanKasir, model: LaporanKasirViewModel) {
    val tanggal = runCatching {
        formatTanggal(LocalDate.parse(keadaan.tanggal).atStartOfDay(ZonaWib).toInstant())
    }.getOrDefault(keadaan.tanggal)
    Row(
        Modifier.fillMaxWidth().padding(horizontal = TokenDad.Jarak.j2, vertical = TokenDad.Jarak.j1),
        verticalAlignment = Alignment.CenterVertically
    ) {
        TombolIkon(
            ikon = painterResource(R.drawable.kasir_ikon_kembali),
            label = stringResource(R.string.laporan_hari_sebelumnya),
            onKlik = { model.geserTanggal(-1) }
        )
        Text(
            stringResource(R.string.laporan_tanggal, tanggal),
            style = MaterialTheme.typography.titleSmall,
            textAlign = TextAlign.Center,
            modifier = Modifier.weight(1f).testTag(TAG_TANGGAL_LAPORAN)
        )
        TombolIkon(
            ikon = painterResource(R.drawable.kasir_ikon_maju),
            label = stringResource(R.string.laporan_hari_berikutnya),
            onKlik = { model.geserTanggal(1) },
            aktif = keadaan.bolehMaju
        )
    }
}

@Composable
private fun IsiLaporan(keadaan: KeadaanLaporanKasir, model: LaporanKasirViewModel, modifier: Modifier) {
    val laporan = keadaan.laporan
    when {
        keadaan.galat != null -> LayarGalat(
            keterangan = keadaan.galat.pesan ?: stringResource(R.string.laporan_galat_muat),
            onCobaLagi = model::muat,
            modifier = modifier,
            memuat = keadaan.memuat
        )
        laporan == null -> KerangkaMemuat(modifier.padding(TokenDad.Jarak.j4), jumlahBaris = 6)
        laporan.sesi.isEmpty() -> LayarKosong(
            judul = stringResource(R.string.laporan_kosong_judul),
            keterangan = stringResource(R.string.laporan_kosong_isi),
            modifier = modifier
        )
        else -> LazyColumn(
            modifier.testTag(TAG_DAFTAR_LAPORAN),
            horizontalAlignment = Alignment.CenterHorizontally,
            verticalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j3)
        ) {
            isiLaporan(laporan, keadaan.menyiapkanCsv, model::siapkanCsv)
        }
    }
}

private fun LazyListScope.isiLaporan(laporan: LaporanHarianKasir, menyiapkanCsv: Boolean, onBagikan: () -> Unit) {
    val lebar = Modifier.widthIn(max = LEBAR_LAPORAN_MAKS).fillMaxWidth().padding(horizontal = TokenDad.Jarak.j4)
    item("ringkasan") { RingkasanLaporan(laporan, lebar) }
    item("bagikan") {
        TombolKedua(stringResource(R.string.laporan_bagikan), onBagikan, lebar, memuat = menyiapkanCsv)
    }
    item("judul-sesi") { JudulBagianLaporan(stringResource(R.string.laporan_judul_sesi), lebar) }
    items(laporan.sesi, key = { "sesi-${it.id}" }) { KartuSesiLaporan(it, lebar) }
    item("produk") { BagianProdukTerlaris(laporan.produkTerlaris, lebar) }
    item("non-tunai") { BagianNonTunai(laporan.nonTunaiMenunggu, lebar.padding(bottom = TokenDad.Jarak.j5)) }
}
