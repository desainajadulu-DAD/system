package id.desainajadulu.fitur.kasir.layar

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.LiveRegionMode
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.liveRegion
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.LifecycleResumeEffect
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewmodel.compose.viewModel
import androidx.lifecycle.viewmodel.initializer
import androidx.lifecycle.viewmodel.viewModelFactory
import id.desainajadulu.core.data.kasir.FakeLaporanKasirRepository
import id.desainajadulu.core.data.kasir.LaporanKasirHarian
import id.desainajadulu.core.data.kasir.LaporanKasirRepository
import id.desainajadulu.core.desain.TokenDad
import id.desainajadulu.core.desain.komponen.BilahAtas
import id.desainajadulu.core.desain.komponen.KerangkaMemuat
import id.desainajadulu.core.desain.komponen.LayarGalat
import id.desainajadulu.core.desain.komponen.LayarKosong
import id.desainajadulu.core.desain.komponen.TombolTeks
import id.desainajadulu.core.umum.LocaleIndonesia
import id.desainajadulu.fitur.kasir.R
import java.time.LocalDate
import java.time.format.DateTimeFormatter

const val TAG_DAFTAR_LAPORAN_KASIR = "daftar_laporan_kasir"
private val LEBAR_LAPORAN_MAKS = 720.dp
private val FORMAT_TANGGAL_LAPORAN = DateTimeFormatter.ofPattern("EEEE, d MMMM yyyy", LocaleIndonesia)

/**
 * Laporan harian kasir untuk Owner dan Manager (TASK-119; LAP-03, LAP-05): penjualan per metode, selisih kas, void,
 * produk terlaris, dan non-tunai yang belum terverifikasi. Semua angka dari server; ekspor CSV ada di web manajemen.
 */
@Composable
fun LayarLaporanKasir(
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
    Surface(Modifier.fillMaxSize(), color = MaterialTheme.colorScheme.background) {
        Column(Modifier.fillMaxSize()) {
            BilahAtas(judul = stringResource(R.string.laporan_judul), onKembali = onKembali)
            if (!keadaan.tersambungServer) {
                Text(
                    stringResource(R.string.laporan_label_data_contoh),
                    style = MaterialTheme.typography.labelMedium,
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                    modifier = Modifier.padding(
                        start = TokenDad.Jarak.j4,
                        end = TokenDad.Jarak.j4,
                        bottom = TokenDad.Jarak.j2
                    )
                )
            }
            BarisTanggal(keadaan, model)
            IsiLaporan(keadaan, model, Modifier.weight(1f).fillMaxWidth())
        }
    }
}

@Composable
private fun BarisTanggal(keadaan: KeadaanLaporanKasir, model: LaporanKasirViewModel) {
    val sibuk = keadaan.memuat
    Row(
        Modifier.fillMaxWidth().padding(horizontal = TokenDad.Jarak.j2),
        verticalAlignment = Alignment.CenterVertically
    ) {
        TombolTeks(
            teks = stringResource(R.string.laporan_hari_sebelumnya),
            onKlik = model::hariSebelumnya,
            aktif = keadaan.tanggal != null && !sibuk
        )
        Text(
            keadaan.tanggal?.let { stringResource(R.string.laporan_tanggal_wib, teksTanggal(it)) }.orEmpty(),
            style = MaterialTheme.typography.titleSmall,
            textAlign = TextAlign.Center,
            modifier = Modifier.weight(1f).semantics { liveRegion = LiveRegionMode.Polite }
        )
        TombolTeks(
            teks = stringResource(R.string.laporan_hari_berikutnya),
            onKlik = model::hariBerikutnya,
            aktif = keadaan.bolehMaju && !sibuk,
            alasanNonaktif = if (keadaan.bolehMaju) null else stringResource(R.string.laporan_hari_berikutnya_mati)
        )
    }
}

@Composable
private fun IsiLaporan(keadaan: KeadaanLaporanKasir, model: LaporanKasirViewModel, modifier: Modifier) {
    val laporan = keadaan.laporan
    val galat = keadaan.galat
    Box(modifier, contentAlignment = Alignment.TopCenter) {
        when {
            galat != null ->
                LayarGalat(
                    keterangan = galat.pesan ?: stringResource(R.string.laporan_galat_muat),
                    onCobaLagi = model::muat
                )
            keadaan.memuat || laporan == null -> KerangkaMemuat(Modifier.padding(TokenDad.Jarak.j4), jumlahBaris = 6)
            else -> DaftarLaporan(laporan)
        }
    }
}

@Composable
private fun DaftarLaporan(laporan: LaporanKasirHarian) {
    val lebar = Modifier.widthIn(max = LEBAR_LAPORAN_MAKS).fillMaxWidth()
    LazyColumn(
        modifier = Modifier.fillMaxSize().testTag(TAG_DAFTAR_LAPORAN_KASIR),
        contentPadding = PaddingValues(TokenDad.Jarak.j4),
        verticalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j3),
        horizontalAlignment = Alignment.CenterHorizontally
    ) {
        item(key = "ringkasan") { KartuRingkasanLaporan(laporan, lebar) }
        if (laporan.total.sesiBelumDitutup > 0) {
            item(key = "info-dibuka") {
                Text(
                    stringResource(R.string.laporan_sesi_dibuka_info, laporan.total.sesiBelumDitutup),
                    style = MaterialTheme.typography.bodyMedium,
                    modifier = lebar
                )
            }
        }
        if (laporan.sesi.isEmpty()) {
            item(key = "kosong") {
                LayarKosong(
                    judul = stringResource(R.string.laporan_kosong_judul),
                    keterangan = stringResource(R.string.laporan_kosong_keterangan),
                    modifier = lebar
                )
            }
        } else {
            item(key = "judul-sesi") { JudulBagian(stringResource(R.string.laporan_bagian_sesi), lebar) }
            items(laporan.sesi, key = { it.id }) { KartuSesiLaporan(it, lebar) }
            item(key = "produk") { KartuProdukTerlaris(laporan.produkTerlaris, lebar) }
            item(key = "non-tunai") { KartuNonTunai(laporan.nonTunaiMenunggu, lebar) }
        }
        item(key = "ekspor") {
            Text(
                stringResource(R.string.laporan_ekspor_info),
                style = MaterialTheme.typography.bodySmall,
                color = MaterialTheme.colorScheme.onSurfaceVariant,
                modifier = lebar
            )
        }
    }
}

@Composable
internal fun JudulBagian(teks: String, modifier: Modifier = Modifier) {
    Text(
        teks,
        style = MaterialTheme.typography.titleMedium,
        modifier = modifier.padding(top = TokenDad.Jarak.j2).semantics { heading() }
    )
}

/** `2026-12-10` menjadi `Kamis, 10 Desember 2026`; teks asli bila tidak terbaca. */
internal fun teksTanggal(tanggal: String): String =
    runCatching { LocalDate.parse(tanggal).format(FORMAT_TANGGAL_LAPORAN) }.getOrDefault(tanggal)
