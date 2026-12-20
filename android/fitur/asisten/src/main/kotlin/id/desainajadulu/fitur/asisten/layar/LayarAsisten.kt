package id.desainajadulu.fitur.asisten.layar

import androidx.activity.compose.BackHandler
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.input.clearText
import androidx.compose.foundation.text.input.rememberTextFieldState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalUriHandler
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.LiveRegionMode
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.liveRegion
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewmodel.compose.viewModel
import androidx.lifecycle.viewmodel.initializer
import androidx.lifecycle.viewmodel.viewModelFactory
import com.openui.compose.OpenUIView
import com.openui.compose.rememberOpenUIState
import id.desainajadulu.core.data.asisten.AsistenRepository
import id.desainajadulu.core.data.asisten.FakeAsistenRepository
import id.desainajadulu.core.data.asisten.PesanAsisten
import id.desainajadulu.core.desain.TokenDad
import id.desainajadulu.core.desain.komponen.KartuDad
import id.desainajadulu.core.desain.komponen.KolomTeks
import id.desainajadulu.core.desain.komponen.TombolKedua
import id.desainajadulu.core.desain.komponen.TombolTeks
import id.desainajadulu.core.desain.komponen.TombolUtama
import id.desainajadulu.fitur.asisten.R
import id.desainajadulu.fitur.asisten.pustaka.PustakaAsisten

const val TAG_LAYAR_ASISTEN = "layar_asisten"
const val TAG_JAWABAN_ASISTEN = "jawaban_asisten"

private val LEBAR_ISI_MAKS = 720.dp

/**
 * Layar Asisten Owner: obrolan yang jawabannya digambar OpenUI dengan komponen DAD (kartu, metrik, grafik,
 * tabel, tombol lanjutan, formulir). Hanya untuk Owner (pembatasan di menu aplikasi). Asisten hanya membaca
 * data; tidak ada tombol yang mengubah pesanan atau uang.
 *
 * @param onPesan menampilkan pesan singkat (snackbar) milik aplikasi.
 */
@Composable
fun LayarAsisten(
    onPesan: (String) -> Unit,
    modifier: Modifier = Modifier,
    repositori: AsistenRepository? = null,
    model: AsistenViewModel = modelAsisten(repositori)
) {
    val keadaan by model.keadaan.collectAsStateWithLifecycle()
    val pembuka = LocalUriHandler.current
    val pesanInternal = stringResource(R.string.asisten_tautan_internal)
    val pesanDitolak = stringResource(R.string.asisten_tautan_ditolak)
    // Kembali saat jawaban mengalir menghentikannya dulu; kembali berikutnya menutup layar.
    BackHandler(enabled = keadaan.mengalir) { model.hentikan() }

    val tanganiTautan: (PermintaanTautan?) -> Unit = { tautan ->
        when (tautan) {
            is PermintaanTautan.Luar -> pembuka.openUri(tautan.alamat)
            is PermintaanTautan.Internal -> onPesan(pesanInternal.format(tautan.jalur))
            PermintaanTautan.Ditolak -> onPesan(pesanDitolak)
            null -> Unit
        }
    }

    Surface(modifier.fillMaxSize().testTag(TAG_LAYAR_ASISTEN), color = MaterialTheme.colorScheme.surfaceContainerLow) {
        Column(Modifier.fillMaxSize().imePadding(), horizontalAlignment = Alignment.CenterHorizontally) {
            KepalaAsisten(adaPesan = keadaan.pesan.isNotEmpty(), onObrolanBaru = model::obrolanBaru)
            Box(Modifier.weight(1f).widthIn(max = LEBAR_ISI_MAKS)) {
                if (keadaan.pesan.isEmpty()) {
                    Pembuka(onPilih = { model.kirim(it) })
                } else {
                    DaftarPesan(keadaan, model, tanganiTautan)
                }
            }
            KolomKirim(keadaan.mengalir, onKirim = model::kirim, onHentikan = model::hentikan)
        }
    }
}

@Composable
private fun KepalaAsisten(adaPesan: Boolean, onObrolanBaru: () -> Unit) {
    Row(
        Modifier.widthIn(max = LEBAR_ISI_MAKS).fillMaxWidth().padding(TokenDad.Jarak.j4),
        verticalAlignment = Alignment.CenterVertically
    ) {
        Column(Modifier.weight(1f)) {
            Text(
                stringResource(R.string.asisten_judul),
                style = MaterialTheme.typography.headlineSmall,
                modifier = Modifier.semantics { heading() }
            )
            Text(
                stringResource(R.string.asisten_label_data_contoh),
                style = MaterialTheme.typography.labelMedium,
                color = MaterialTheme.colorScheme.onSurfaceVariant
            )
        }
        if (adaPesan) TombolTeks(stringResource(R.string.asisten_obrolan_baru), onObrolanBaru)
    }
}

@Composable
private fun Pembuka(onPilih: (String) -> Unit) {
    val pilihan = listOf(
        stringResource(R.string.asisten_pembuka_kasir),
        stringResource(R.string.asisten_pembuka_pesanan),
        stringResource(R.string.asisten_pembuka_cari),
        stringResource(R.string.asisten_pembuka_internet)
    )
    Column(
        Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(TokenDad.Jarak.j4),
        verticalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j4)
    ) {
        Text(stringResource(R.string.asisten_keterangan), style = MaterialTheme.typography.bodyLarge)
        FlowRow(
            horizontalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j2),
            verticalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j2)
        ) {
            pilihan.forEach { teks -> TombolKedua(teks, { onPilih(teks) }) }
        }
    }
}

@Composable
private fun DaftarPesan(keadaan: KeadaanAsisten, model: AsistenViewModel, tanganiTautan: (PermintaanTautan?) -> Unit) {
    val daftar = rememberLazyListState()
    val terakhir = keadaan.pesan.lastOrNull()
    LaunchedEffect(keadaan.pesan.size, terakhir?.isi?.length) {
        if (keadaan.pesan.isNotEmpty()) daftar.scrollToItem(keadaan.pesan.lastIndex)
    }
    LazyColumn(
        Modifier.fillMaxSize(),
        state = daftar,
        contentPadding = androidx.compose.foundation.layout.PaddingValues(TokenDad.Jarak.j4),
        verticalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j3)
    ) {
        items(keadaan.pesan, key = { it.id }) { pesan ->
            if (pesan.peran == PesanAsisten.PENGGUNA) {
                GelembungPengguna(pesan.tampil ?: pesan.isi)
            } else {
                JawabanAsisten(pesan, keadaan.mengalir && pesan == terakhir, keadaan.status, model, tanganiTautan)
            }
        }
        val galat = keadaan.galat
        if (galat != null) {
            item(key = "galat") { KartuGalat(galat, onCobaLagi = model::cobaLagi) }
        }
    }
}

@Composable
private fun GelembungPengguna(teks: String) {
    val label = stringResource(R.string.asisten_pesan_anda)
    Box(Modifier.fillMaxWidth(), contentAlignment = Alignment.CenterEnd) {
        Text(
            teks,
            Modifier
                .widthIn(max = 520.dp)
                .background(MaterialTheme.colorScheme.primary, RoundedCornerShape(TokenDad.Sudut.besar))
                .padding(horizontal = TokenDad.Jarak.j4, vertical = TokenDad.Jarak.j3)
                .semantics { contentDescription = "$label: $teks" },
            color = MaterialTheme.colorScheme.onPrimary,
            style = MaterialTheme.typography.bodyMedium
        )
    }
}

@Composable
private fun JawabanAsisten(
    pesan: PesanObrolan,
    mengalir: Boolean,
    status: String?,
    model: AsistenViewModel,
    tanganiTautan: (PermintaanTautan?) -> Unit
) {
    if (pesan.isi.isEmpty()) {
        Text(
            status ?: stringResource(R.string.asisten_menyusun),
            Modifier.semantics { liveRegion = LiveRegionMode.Polite },
            style = MaterialTheme.typography.bodyMedium,
            color = MaterialTheme.colorScheme.onSurfaceVariant
        )
        return
    }
    val keadaanOpenUi = rememberOpenUIState(pesan.keadaanTersimpan)
    KartuDad(Modifier.fillMaxWidth().testTag(TAG_JAWABAN_ASISTEN)) {
        OpenUIView(
            pesan.isi,
            mengalir,
            PustakaAsisten,
            state = keadaanOpenUi,
            onAction = { tanganiTautan(model.tanganiAksi(it)) },
            onStateUpdate = { model.simpanKeadaan(pesan.id, it.toJson()) }
        )
    }
}

@Composable
private fun KartuGalat(pesan: String, onCobaLagi: () -> Unit) {
    KartuDad(Modifier.fillMaxWidth()) {
        Text(
            stringResource(R.string.asisten_galat_judul),
            style = MaterialTheme.typography.titleSmall,
            color = MaterialTheme.colorScheme.error
        )
        Text(
            pesan,
            Modifier.semantics {
                liveRegion = LiveRegionMode.Assertive
            },
            style = MaterialTheme.typography.bodyMedium
        )
        TombolKedua(stringResource(R.string.asisten_coba_lagi), onCobaLagi, Modifier.padding(top = TokenDad.Jarak.j2))
    }
}

@Composable
private fun KolomKirim(mengalir: Boolean, onKirim: (String) -> Unit, onHentikan: () -> Unit) {
    val draf = rememberTextFieldState()
    Row(
        Modifier.widthIn(max = LEBAR_ISI_MAKS).fillMaxWidth().padding(TokenDad.Jarak.j4),
        verticalAlignment = Alignment.Bottom,
        horizontalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j2)
    ) {
        KolomTeks(
            draf,
            stringResource(R.string.asisten_kolom_pesan),
            Modifier.weight(1f),
            petunjuk = stringResource(R.string.asisten_petunjuk_pesan),
            satuBaris = false
        )
        if (mengalir) {
            TombolKedua(stringResource(R.string.asisten_hentikan), onHentikan)
        } else {
            TombolUtama(
                stringResource(R.string.asisten_kirim),
                {
                    onKirim(draf.text.toString())
                    draf.clearText()
                },
                aktif = draf.text.isNotBlank()
            )
        }
    }
}

/** ViewModel asisten; tanpa repositori dari aplikasi memakai data contoh. */
@Composable
private fun modelAsisten(repositori: AsistenRepository?): AsistenViewModel = viewModel(
    factory = viewModelFactory { initializer { AsistenViewModel(repositori ?: FakeAsistenRepository()) } }
)
