package id.desainajadulu.fitur.pesanan.layar

import androidx.activity.compose.BackHandler
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.LazyListState
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.text.input.TextFieldState
import androidx.compose.foundation.text.input.clearText
import androidx.compose.foundation.text.input.rememberTextFieldState
import androidx.compose.material3.DropdownMenu
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.material3.FilterChip
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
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
import androidx.lifecycle.compose.LifecycleResumeEffect
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.createSavedStateHandle
import androidx.lifecycle.viewmodel.compose.viewModel
import androidx.lifecycle.viewmodel.initializer
import androidx.lifecycle.viewmodel.viewModelFactory
import id.desainajadulu.core.data.pesanan.FakePesananRepository
import id.desainajadulu.core.data.pesanan.JalurPesanan
import id.desainajadulu.core.data.pesanan.OrangPesanan
import id.desainajadulu.core.data.pesanan.PesananRepository
import id.desainajadulu.core.data.pesanan.SaringanPesanan
import id.desainajadulu.core.data.pesanan.SaringanTenggat
import id.desainajadulu.core.desain.R as RDesain
import id.desainajadulu.core.desain.TokenDad
import id.desainajadulu.core.desain.komponen.BilahAtas
import id.desainajadulu.core.desain.komponen.DaftarDad
import id.desainajadulu.core.desain.komponen.KolomTeks
import id.desainajadulu.core.desain.komponen.LayarKosong
import id.desainajadulu.core.desain.komponen.StatusPesanan
import id.desainajadulu.core.desain.komponen.TombolIkon
import id.desainajadulu.fitur.pesanan.R

const val TAG_DAFTAR_PESANAN = "daftar_pesanan"
private const val TANPA_GULIR = -1

/**
 * Daftar pesanan (PSN-09, TASK-040): chip status, tanda terlambat, saringan jalur, penanggung jawab, tenggat, dan
 * terlambat, pencarian, serta tarik untuk segarkan. Saringan, pencarian, dan posisi gulir disimpan di
 * [DaftarPesananViewModel] sehingga pulih setelah kembali dari detail, putar layar, atau aplikasi dimatikan sistem.
 *
 * [tampilkanTotal] `false` untuk peran tanpa hak lihat pembayaran; server juga sudah mengosongkan nilainya.
 */
@Composable
fun LayarDaftarPesanan(
    onBukaPesanan: (String) -> Unit,
    tampilkanTotal: Boolean = true,
    repositori: PesananRepository? = null,
    model: DaftarPesananViewModel = viewModel(
        factory = viewModelFactory {
            initializer { DaftarPesananViewModel(createSavedStateHandle(), repositori ?: FakePesananRepository()) }
        }
    )
) {
    val keadaan by model.keadaan.collectAsStateWithLifecycle()
    val saringan by model.saringan.collectAsStateWithLifecycle()
    val pencarianAktif by model.pencarianAktif.collectAsStateWithLifecycle()
    val kataCari = rememberTextFieldState(saringan.cari)
    LaunchedEffect(kataCari) { snapshotFlow { kataCari.text.toString() }.collect(model::ubahKataCari) }
    MuatSaatTampil(model)
    val statusGulir = ingatGulirTersimpan(model)
    // Permintaan gulir dijalankan setelah isi daftar berganti; tanpa ini LazyColumn menahan posisi pada item yang
    // sama (misalnya hasil pencarian terakhir) dan daftar tidak kembali ke posisi semula.
    var gulirKe by rememberSaveable { mutableIntStateOf(TANPA_GULIR) }
    LaunchedEffect(gulirKe, keadaan.memuat) {
        if (gulirKe != TANPA_GULIR && !keadaan.memuat) {
            statusGulir.scrollToItem(gulirKe)
            gulirKe = TANPA_GULIR
        }
    }
    val tutupPencarian = {
        kataCari.clearText()
        gulirKe = model.tutupPencarian()
    }
    val saring: (() -> Unit) -> Unit = { ubah ->
        ubah()
        gulirKe = 0
    }
    // Aturan 3.2: tombol kembali menutup pencarian dulu, tetap di daftar yang sama.
    BackHandler(enabled = pencarianAktif, onBack = tutupPencarian)

    Column(Modifier.fillMaxSize()) {
        KepalaDaftarPesanan(
            model = model,
            keadaan = keadaan,
            saringan = saringan,
            pencarianAktif = pencarianAktif,
            kataCari = kataCari,
            onCari = { model.bukaPencarian(statusGulir.firstVisibleItemIndex) },
            onTutupPencarian = tutupPencarian,
            saring = saring
        )
        DaftarDad(
            item = keadaan.pesanan,
            kunci = { it.nomor },
            memuat = keadaan.memuat,
            pesanGalat = keadaan.galat?.let { pesanGalat(it) },
            onCobaLagi = model::muat,
            menyegarkan = keadaan.menyegarkan,
            onSegarkan = model::segarkan,
            status = statusGulir,
            modifier = Modifier.weight(1f).testTag(TAG_DAFTAR_PESANAN),
            kosong = {
                KosongDaftar(
                    adaSaringan = saringan.aktif || saringan.cari.isNotBlank(),
                    onHapus = {
                        if (pencarianAktif) tutupPencarian()
                        saring { model.hapusSaringan() }
                    }
                )
            }
        ) { pesanan ->
            KartuPesanan(pesanan, tampilkanTotal = tampilkanTotal, onKlik = { onBukaPesanan(pesanan.id) })
        }
    }
}

@Composable
private fun KolomPencarian(kataCari: TextFieldState, onTutup: () -> Unit) {
    Row(
        modifier = Modifier.fillMaxWidth().padding(horizontal = TokenDad.Jarak.j4),
        verticalAlignment = Alignment.CenterVertically
    ) {
        KolomTeks(status = kataCari, label = stringResource(R.string.psn_cari_label), modifier = Modifier.weight(1f))
        TombolIkon(
            ikon = painterResource(RDesain.drawable.dad_ikon_tutup),
            label = stringResource(R.string.psn_tutup_cari),
            onKlik = onTutup
        )
    }
}

@Composable
private fun BarisSaringanStatus(terpilih: String?, onPilih: (String?) -> Unit) {
    val label = stringResource(R.string.psn_saringan_status)
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .horizontalScroll(rememberScrollState())
            .padding(horizontal = TokenDad.Jarak.j4)
            .semantics { contentDescription = label },
        horizontalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j2)
    ) {
        FilterChip(
            selected = terpilih == null,
            onClick = { onPilih(null) },
            label = { Text(stringResource(R.string.psn_semua)) }
        )
        StatusPesanan.entries.forEach { status ->
            FilterChip(
                selected = terpilih == status.name,
                onClick = { onPilih(status.name) },
                label = { Text(stringResource(status.label)) }
            )
        }
    }
}

// Empat saringan PSN-09 selain status, masing-masing dengan pilihannya.
@Suppress("LongParameterList")
@Composable
private fun BarisSaringanLain(
    saringan: SaringanPesanan,
    penanggungJawab: List<OrangPesanan>,
    onJalur: (String?) -> Unit,
    onPenanggungJawab: (String?) -> Unit,
    onTenggat: (String?) -> Unit,
    onTerlambat: (Boolean) -> Unit
) {
    val label = stringResource(R.string.psn_saringan_lain)
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .horizontalScroll(rememberScrollState())
            .padding(horizontal = TokenDad.Jarak.j4)
            .semantics { contentDescription = label },
        horizontalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j2)
    ) {
        FilterChip(
            selected = saringan.hanyaTerlambat,
            onClick = { onTerlambat(!saringan.hanyaTerlambat) },
            label = { Text(stringResource(R.string.psn_terlambat_saja)) }
        )
        ChipPilihan(
            label = saringan.jalur?.let { stringResource(R.string.psn_jalur_pilih, stringResource(labelJalur(it))) }
                ?: stringResource(R.string.psn_jalur_semua),
            terpilih = saringan.jalur != null,
            pilihan = listOf(null to stringResource(R.string.psn_jalur_semua)) +
                JalurPesanan.SEMUA.map { it to stringResource(labelJalur(it)) },
            onPilih = onJalur
        )
        val namaPj = penanggungJawab.firstOrNull { it.id == saringan.penanggungJawabId }?.nama
        ChipPilihan(
            label = namaPj?.let { stringResource(R.string.psn_pj_pilih, it) } ?: stringResource(R.string.psn_pj_semua),
            terpilih = saringan.penanggungJawabId != null,
            pilihan = listOf(null to stringResource(R.string.psn_semua)) + penanggungJawab.map { it.id to it.nama },
            onPilih = onPenanggungJawab
        )
        ChipPilihan(
            label = stringResource(labelTenggat(saringan.tenggat)),
            terpilih = saringan.tenggat != null,
            pilihan = listOf(null to stringResource(R.string.psn_semua)) +
                SaringanTenggat.SEMUA.map { it to stringResource(labelTenggat(it)) },
            onPilih = onTenggat
        )
    }
}

/** Chip saringan yang membuka menu pilihan; pilihan `null` berarti tanpa saringan. */
@Composable
private fun ChipPilihan(
    label: String,
    terpilih: Boolean,
    pilihan: List<Pair<String?, String>>,
    onPilih: (String?) -> Unit
) {
    var terbuka by remember { mutableStateOf(false) }
    Box {
        FilterChip(selected = terpilih, onClick = { terbuka = true }, label = { Text(label) })
        DropdownMenu(expanded = terbuka, onDismissRequest = { terbuka = false }) {
            pilihan.forEach { (nilai, teks) ->
                DropdownMenuItem(
                    text = { Text(teks) },
                    onClick = {
                        terbuka = false
                        onPilih(nilai)
                    }
                )
            }
        }
    }
}

@Composable
private fun KosongDaftar(adaSaringan: Boolean, onHapus: () -> Unit) {
    if (adaSaringan) {
        LayarKosong(
            judul = stringResource(R.string.psn_kosong_judul),
            keterangan = stringResource(R.string.psn_kosong_saring),
            teksAksi = stringResource(R.string.psn_hapus_saringan),
            onAksi = onHapus
        )
    } else {
        LayarKosong(
            judul = stringResource(R.string.psn_kosong_judul),
            keterangan = stringResource(R.string.psn_kosong_semua)
        )
    }
}

/** Bilah atas, kolom pencarian, dua baris saringan, dan jumlah pesanan di atas daftar. */
// Parameter: keadaan dan saringan dari model, plus aksi pencarian dan penyaring yang juga dipakai daftar.
@Suppress("LongParameterList")
@Composable
private fun KepalaDaftarPesanan(
    model: DaftarPesananViewModel,
    keadaan: KeadaanDaftarPesanan,
    saringan: SaringanPesanan,
    pencarianAktif: Boolean,
    kataCari: TextFieldState,
    onCari: () -> Unit,
    onTutupPencarian: () -> Unit,
    saring: (() -> Unit) -> Unit
) {
    BilahAtas(judul = stringResource(R.string.psn_judul)) {
        if (!pencarianAktif) {
            TombolIkon(
                ikon = painterResource(R.drawable.psn_ikon_cari),
                label = stringResource(R.string.psn_cari),
                onKlik = onCari
            )
        }
    }
    if (pencarianAktif) KolomPencarian(kataCari, onTutup = onTutupPencarian)
    BarisSaringanStatus(saringan.status, onPilih = { s -> saring { model.pilihStatus(s) } })
    BarisSaringanLain(
        saringan = saringan,
        penanggungJawab = keadaan.penanggungJawab,
        onJalur = { j -> saring { model.pilihJalur(j) } },
        onPenanggungJawab = { id -> saring { model.pilihPenanggungJawab(id) } },
        onTenggat = { t -> saring { model.pilihTenggat(t) } },
        onTerlambat = { b -> saring { model.ubahTerlambat(b) } }
    )
    if (!keadaan.memuat && keadaan.galat == null) {
        Text(
            stringResource(R.string.psn_jumlah, keadaan.pesanan.size),
            style = MaterialTheme.typography.bodySmall,
            color = MaterialTheme.colorScheme.onSurfaceVariant,
            modifier = Modifier.padding(horizontal = TokenDad.Jarak.j4, vertical = TokenDad.Jarak.j1)
        )
    }
}

/** Status gulir yang dipulihkan dari [DaftarPesananViewModel] dan disimpan kembali setiap kali berubah. */
@Composable
private fun ingatGulirTersimpan(model: DaftarPesananViewModel): LazyListState {
    val statusGulir = rememberLazyListState(model.posisiGulir.first, model.posisiGulir.second)
    LaunchedEffect(statusGulir) {
        snapshotFlow { statusGulir.firstVisibleItemIndex to statusGulir.firstVisibleItemScrollOffset }
            .collect { (indeks, geser) -> model.simpanPosisiGulir(indeks, geser) }
    }
    return statusGulir
}

/** Memuat ulang daftar setiap kali layar kembali tampil (misalnya setelah status diubah di detail). */
@Composable
private fun MuatSaatTampil(model: DaftarPesananViewModel) {
    LifecycleResumeEffect(model) {
        model.muat()
        onPauseOrDispose { }
    }
}
