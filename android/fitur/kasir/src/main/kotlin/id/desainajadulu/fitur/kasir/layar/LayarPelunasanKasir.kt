package id.desainajadulu.fitur.kasir.layar

import androidx.activity.compose.BackHandler
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.text.input.InputTransformation
import androidx.compose.foundation.text.input.maxLengthTrim
import androidx.compose.foundation.text.input.rememberTextFieldState
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.runtime.snapshotFlow
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewmodel.compose.viewModel
import androidx.lifecycle.viewmodel.initializer
import androidx.lifecycle.viewmodel.viewModelFactory
import id.desainajadulu.core.data.HasilData
import id.desainajadulu.core.data.kasir.FakePelunasanKasirRepository
import id.desainajadulu.core.data.kasir.PelunasanKasirRepository
import id.desainajadulu.core.data.kasir.PesananPelunasan
import id.desainajadulu.core.desain.TokenDad
import id.desainajadulu.core.desain.komponen.BilahAtas
import id.desainajadulu.core.desain.komponen.ChipStatus
import id.desainajadulu.core.desain.komponen.DaftarDad
import id.desainajadulu.core.desain.komponen.DialogBuangPerubahan
import id.desainajadulu.core.desain.komponen.FormatRupiah
import id.desainajadulu.core.desain.komponen.KartuDad
import id.desainajadulu.core.desain.komponen.KolomTeks
import id.desainajadulu.core.desain.komponen.LayarKosong
import id.desainajadulu.core.desain.komponen.StatusPesanan
import id.desainajadulu.fitur.kasir.R
import id.desainajadulu.fitur.kasir.model.AturanPelunasan
import kotlinx.coroutines.delay

const val TAG_DAFTAR_CARI_PELUNASAN = "daftar_cari_pelunasan"
internal val LEBAR_ISI_PELUNASAN_MAKS = 720.dp
private const val JEDA_CARI_MS = 350L
private const val PANJANG_CARI_MAKS = 60

/**
 * Pelunasan pesanan proyek di kasir (TASK-118; keputusan N39 dan N60). Kasir mencari pesanan, melihat invoice terbuka
 * dan sisa tagihan, lalu menerima tunai, QRIS, atau transfer ke sesi kasirnya. [sesiId] `null` bila kasir belum dibuka
 * pengguna ini: tagihan tetap bisa dilihat, tombol Terima nonaktif dengan alasan.
 */
@Composable
fun LayarPelunasanKasir(
    sesiId: String?,
    onPesan: (String) -> Unit,
    onKembali: () -> Unit,
    repositori: PelunasanKasirRepository? = null,
    model: PelunasanViewModel = viewModel(
        factory = viewModelFactory {
            initializer { PelunasanViewModel(repositori ?: FakePelunasanKasirRepository(), sesiId) }
        }
    )
) {
    val keadaan by model.keadaan.collectAsStateWithLifecycle()
    var tanyaBuang by rememberSaveable { mutableStateOf(false) }
    val mundur = {
        when {
            keadaan.adaPerubahan && !keadaan.memproses -> tanyaBuang = true
            !model.kembali() -> onKembali()
        }
    }
    BackHandler(enabled = keadaan.dipilih != null, onBack = mundur)
    PemberitahuanPelunasan(keadaan.galatKirim, onPesan, model::galatDitampilkan)
    if (tanyaBuang) {
        DialogBuangPerubahan(
            onSimpanDraf = null,
            onBuang = {
                tanyaBuang = false
                model.kembali()
            },
            onBatal = { tanyaBuang = false }
        )
    }

    Surface(Modifier.fillMaxSize(), color = MaterialTheme.colorScheme.background) {
        Column(Modifier.fillMaxSize()) {
            BilahAtas(judul = judulPelunasan(keadaan), onKembali = mundur)
            if (!keadaan.tersambungServer) {
                Text(
                    stringResource(R.string.pelunasan_label_data_contoh),
                    style = MaterialTheme.typography.labelMedium,
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                    modifier = Modifier.padding(
                        start = TokenDad.Jarak.j4,
                        end = TokenDad.Jarak.j4,
                        bottom = TokenDad.Jarak.j2
                    )
                )
            }
            val isi = Modifier.weight(1f).fillMaxWidth()
            when {
                keadaan.hasilBayar != null -> HasilPelunasan(keadaan, model::selesai, isi)
                keadaan.dipilih != null -> HalamanTagihan(keadaan, model, isi)
                else -> HalamanCari(keadaan, model, isi)
            }
        }
    }
}

@Composable
private fun judulPelunasan(keadaan: KeadaanPelunasan): String = when {
    keadaan.hasilBayar != null -> stringResource(R.string.pelunasan_judul_hasil)
    keadaan.dipilih != null -> keadaan.dipilih.nomor
    else -> stringResource(R.string.pelunasan_judul)
}

/** Galat pengiriman ditampilkan sekali lewat snackbar; pesan server berbahasa Indonesia dipakai bila ada. */
@Composable
private fun PemberitahuanPelunasan(galat: HasilData.Galat?, onPesan: (String) -> Unit, onDitampilkan: () -> Unit) {
    val teks = galat?.let { it.pesan ?: stringResource(R.string.pelunasan_galat_umum) }
    LaunchedEffect(galat) {
        if (teks != null) {
            onPesan(teks)
            onDitampilkan()
        }
    }
}

@Composable
private fun HalamanCari(keadaan: KeadaanPelunasan, model: PelunasanViewModel, modifier: Modifier) {
    val kolom = rememberTextFieldState(keadaan.kataCari)
    LaunchedEffect(kolom) {
        snapshotFlow { kolom.text.toString() }.collect { kata ->
            model.ubahKataCari(kata)
            if (AturanPelunasan.bolehCari(kata)) {
                delay(JEDA_CARI_MS)
                model.cari()
            }
        }
    }
    Column(modifier) {
        Box(Modifier.fillMaxWidth().padding(horizontal = TokenDad.Jarak.j4), contentAlignment = Alignment.TopCenter) {
            KolomTeks(
                status = kolom,
                label = stringResource(R.string.pelunasan_cari_label),
                petunjuk = stringResource(R.string.pelunasan_cari_petunjuk),
                saringanMasukan = InputTransformation.maxLengthTrim(PANJANG_CARI_MAKS),
                ikonDepan = painterResource(R.drawable.kasir_ikon_cari),
                modifier = Modifier.widthIn(max = LEBAR_ISI_PELUNASAN_MAKS).fillMaxWidth()
            )
        }
        val hasil = keadaan.hasil
        if (hasil == null) {
            LayarKosong(
                judul = stringResource(R.string.pelunasan_awal_judul),
                keterangan = stringResource(R.string.pelunasan_awal_keterangan),
                modifier = Modifier.weight(1f)
            )
        } else {
            DaftarDad(
                item = hasil.isi,
                kunci = { it.id },
                memuat = hasil.memuat,
                pesanGalat = hasil.galat?.let { stringResource(R.string.pelunasan_galat_cari) },
                onCobaLagi = model::cari,
                modifier = Modifier.weight(1f).fillMaxWidth().testTag(TAG_DAFTAR_CARI_PELUNASAN),
                kosong = {
                    LayarKosong(
                        judul = stringResource(R.string.pelunasan_kosong_judul),
                        keterangan = stringResource(R.string.pelunasan_kosong_keterangan)
                    )
                }
            ) { pesanan ->
                Box(Modifier.fillMaxWidth(), contentAlignment = Alignment.TopCenter) {
                    KartuHasilCari(pesanan, { model.pilih(pesanan) }, Modifier.widthIn(max = LEBAR_ISI_PELUNASAN_MAKS))
                }
            }
        }
    }
}

@Composable
private fun KartuHasilCari(pesanan: PesananPelunasan, onPilih: () -> Unit, modifier: Modifier) {
    KartuDad(modifier = modifier.fillMaxWidth(), onKlik = onPilih) {
        Row(verticalAlignment = Alignment.CenterVertically) {
            Text(
                pesanan.nomor,
                style = MaterialTheme.typography.titleMedium,
                fontWeight = FontWeight.Bold,
                modifier = Modifier.weight(1f)
            )
            ChipStatusPelunasan(pesanan.status)
        }
        Text(
            pesanan.pelanggan ?: stringResource(R.string.pelunasan_tanpa_pelanggan),
            style = MaterialTheme.typography.bodyMedium,
            color = MaterialTheme.colorScheme.onSurfaceVariant
        )
        Row(horizontalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j4)) {
            Text(
                stringResource(R.string.pelunasan_total_singkat, FormatRupiah.teks(pesanan.totalRp)),
                style = MaterialTheme.typography.bodyMedium
            )
            Text(
                stringResource(R.string.pelunasan_sisa_singkat, FormatRupiah.teks(pesanan.sisaRp)),
                style = MaterialTheme.typography.bodyMedium,
                fontWeight = FontWeight.Bold
            )
        }
    }
}

/** Chip status pesanan; kode yang belum dikenal aplikasi ditampilkan apa adanya. */
@Composable
internal fun ChipStatusPelunasan(kode: String) {
    val status = StatusPesanan.entries.firstOrNull { it.name == kode }
    if (status != null) {
        ChipStatus(status)
    } else {
        Text(kode, style = MaterialTheme.typography.labelMedium)
    }
}
