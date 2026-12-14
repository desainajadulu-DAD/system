package id.desainajadulu.internal.layar.pesanan

import androidx.activity.compose.BackHandler
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.text.input.TextFieldState
import androidx.compose.foundation.text.input.clearText
import androidx.compose.foundation.text.input.rememberTextFieldState
import androidx.compose.material3.FilterChip
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.runtime.snapshotFlow
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewmodel.compose.viewModel
import id.desainajadulu.core.desain.R as RDesain
import id.desainajadulu.core.desain.TokenDad
import id.desainajadulu.core.desain.komponen.ChipStatus
import id.desainajadulu.core.desain.komponen.DaftarDad
import id.desainajadulu.core.desain.komponen.KartuDad
import id.desainajadulu.core.desain.komponen.KolomTeks
import id.desainajadulu.core.desain.komponen.LayarKosong
import id.desainajadulu.core.desain.komponen.StatusPesanan
import id.desainajadulu.core.desain.komponen.TombolIkon
import id.desainajadulu.internal.R
import id.desainajadulu.internal.contoh.DataContohPesanan
import id.desainajadulu.internal.contoh.PesananContoh
import id.desainajadulu.internal.layar.BilahAtas

const val TAG_DAFTAR_PESANAN = "daftar_pesanan"
private const val TANPA_GULIR = -1

/**
 * Daftar pesanan. Saringan, kata pencarian, dan posisi gulir disimpan di [DaftarPesananViewModel]
 * sehingga pulih setelah kembali dari detail, pindah menu, putar layar, atau aplikasi dimatikan sistem.
 */
@Composable
fun LayarDaftarPesanan(onBukaPesanan: (String) -> Unit, model: DaftarPesananViewModel = viewModel()) {
    val saringan by model.saringan.collectAsStateWithLifecycle()
    val pencarianAktif by model.pencarianAktif.collectAsStateWithLifecycle()
    val kataCari = rememberTextFieldState(model.kataCari.value)
    LaunchedEffect(kataCari) { snapshotFlow { kataCari.text.toString() }.collect(model::ubahKataCari) }
    val statusGulir = rememberLazyListState(model.posisiGulir.first, model.posisiGulir.second)
    LaunchedEffect(statusGulir) {
        snapshotFlow { statusGulir.firstVisibleItemIndex to statusGulir.firstVisibleItemScrollOffset }
            .collect { (indeks, geser) -> model.simpanPosisiGulir(indeks, geser) }
    }
    // Permintaan gulir dijalankan setelah isi daftar berganti; tanpa ini LazyColumn menahan posisi
    // pada item yang sama (misalnya hasil pencarian terakhir) dan daftar tidak kembali ke posisi semula.
    var gulirKe by rememberSaveable { mutableIntStateOf(TANPA_GULIR) }
    LaunchedEffect(gulirKe) {
        if (gulirKe != TANPA_GULIR) {
            statusGulir.scrollToItem(gulirKe)
            gulirKe = TANPA_GULIR
        }
    }
    val bukaPencarian = { model.bukaPencarian(statusGulir.firstVisibleItemIndex) }
    val tutupPencarian = {
        kataCari.clearText()
        gulirKe = model.tutupPencarian()
    }
    val pilihSaringan = { status: StatusPesanan? ->
        model.pilihSaringan(status)
        gulirKe = 0
    }
    // Aturan 3.2: tombol kembali menutup pencarian dulu, tetap di daftar yang sama.
    BackHandler(enabled = pencarianAktif, onBack = tutupPencarian)

    val pesanan = DataContohPesanan.saring(saringan, kataCari.text.toString())
    Column(Modifier.fillMaxSize()) {
        BilahAtas(judul = stringResource(R.string.pesanan_judul)) {
            if (!pencarianAktif) {
                TombolIkon(
                    ikon = painterResource(R.drawable.ikon_cari),
                    label = stringResource(R.string.pesanan_cari),
                    onKlik = bukaPencarian
                )
            }
        }
        if (pencarianAktif) KolomPencarian(kataCari, onTutup = tutupPencarian)
        BarisSaringan(saringan, onPilih = pilihSaringan)
        DaftarDad(
            item = pesanan,
            kunci = PesananContoh::nomor,
            kosong = {
                LayarKosong(
                    judul = stringResource(R.string.pesanan_kosong_judul),
                    keterangan = stringResource(R.string.pesanan_kosong_keterangan),
                    teksAksi = stringResource(R.string.pesanan_kosong_aksi),
                    onAksi = {
                        pilihSaringan(null)
                        if (pencarianAktif) tutupPencarian()
                    }
                )
            },
            modifier = Modifier.weight(1f).testTag(TAG_DAFTAR_PESANAN),
            status = statusGulir
        ) { item -> KartuPesanan(item, onKlik = { onBukaPesanan(item.nomor) }) }
    }
}

@Composable
private fun KolomPencarian(kataCari: TextFieldState, onTutup: () -> Unit) {
    Row(
        modifier = Modifier.fillMaxWidth().padding(horizontal = TokenDad.Jarak.j4),
        verticalAlignment = Alignment.CenterVertically
    ) {
        KolomTeks(
            status = kataCari,
            label = stringResource(R.string.pesanan_cari_label),
            modifier = Modifier.weight(1f)
        )
        TombolIkon(
            ikon = painterResource(RDesain.drawable.dad_ikon_tutup),
            label = stringResource(R.string.pesanan_tutup_cari),
            onKlik = onTutup
        )
    }
}

@Composable
private fun BarisSaringan(saringan: StatusPesanan?, onPilih: (StatusPesanan?) -> Unit) {
    val labelSaringan = stringResource(R.string.pesanan_saringan)
    Row(
        modifier =
        Modifier
            .fillMaxWidth()
            .horizontalScroll(rememberScrollState())
            .padding(horizontal = TokenDad.Jarak.j4)
            .semantics { contentDescription = labelSaringan },
        horizontalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j2)
    ) {
        FilterChip(
            selected = saringan == null,
            onClick = { onPilih(null) },
            label = { Text(stringResource(R.string.pesanan_saringan_semua)) }
        )
        StatusPesanan.entries.forEach { status ->
            FilterChip(
                selected = saringan == status,
                onClick = { onPilih(status) },
                label = { Text(stringResource(status.label)) }
            )
        }
    }
}

@Composable
private fun KartuPesanan(pesanan: PesananContoh, onKlik: () -> Unit) {
    KartuDad(
        modifier = Modifier.fillMaxWidth().padding(horizontal = TokenDad.Jarak.j4, vertical = TokenDad.Jarak.j1),
        onKlik = onKlik
    ) {
        Row(verticalAlignment = androidx.compose.ui.Alignment.CenterVertically) {
            Column(Modifier.weight(1f).padding(end = TokenDad.Jarak.j2)) {
                Text(pesanan.nomor, style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.Bold)
                Text(
                    pesanan.pelanggan,
                    style = MaterialTheme.typography.bodyMedium,
                    color = MaterialTheme.colorScheme.onSurfaceVariant
                )
            }
            ChipStatus(pesanan.status)
        }
    }
}
