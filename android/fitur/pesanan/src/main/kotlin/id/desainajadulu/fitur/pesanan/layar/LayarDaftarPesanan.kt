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
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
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
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.createSavedStateHandle
import androidx.lifecycle.viewmodel.compose.viewModel
import androidx.lifecycle.viewmodel.initializer
import androidx.lifecycle.viewmodel.viewModelFactory
import id.desainajadulu.core.data.pesanan.FakePesananRepository
import id.desainajadulu.core.data.pesanan.JalurPesanan
import id.desainajadulu.core.data.pesanan.PenanggungJawab
import id.desainajadulu.core.data.pesanan.PesananRepository
import id.desainajadulu.core.data.pesanan.RingkasPesanan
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
import id.desainajadulu.fitur.pesanan.model.SaringanPesanan

const val TAG_DAFTAR_PESANAN = "daftar_pesanan"
private const val TANPA_GULIR = -1

/**
 * Daftar pesanan (TASK-040, PSN-09). Saringan, kata pencarian, dan posisi gulir disimpan di
 * [DaftarPesananViewModel] sehingga pulih setelah kembali dari detail, pindah menu, putar layar, atau aplikasi
 * dimatikan sistem. Peran tanpa hak pembayaran tidak menerima data uang dari server, jadi kartunya tanpa sisa.
 */
@Composable
fun LayarDaftarPesanan(
    onBukaPesanan: (String) -> Unit,
    repositori: PesananRepository? = null,
    model: DaftarPesananViewModel = viewModel(
        factory = viewModelFactory {
            initializer { DaftarPesananViewModel(repositori ?: FakePesananRepository(), createSavedStateHandle()) }
        }
    )
) {
    val keadaan by model.keadaan.collectAsStateWithLifecycle()
    val saringan by model.saringan.collectAsStateWithLifecycle()
    val pencarianAktif by model.pencarianAktif.collectAsStateWithLifecycle()
    val kataCari = rememberTextFieldState(model.kataCari.value)
    LaunchedEffect(kataCari) { snapshotFlow { kataCari.text.toString() }.collect(model::ubahKataCari) }
    val statusGulir = rememberLazyListState(model.posisiGulir.first, model.posisiGulir.second)
    var gulirKe by rememberSaveable { mutableIntStateOf(TANPA_GULIR) }
    SinkronGulir(model, statusGulir, gulirKe, onSelesai = { gulirKe = TANPA_GULIR })
    val tutupPencarian = {
        kataCari.clearText()
        gulirKe = model.tutupPencarian()
    }
    val aturSaringan: (SaringanPesanan) -> Unit = {
        model.aturSaringan(it)
        gulirKe = 0
    }
    // Aturan 3.2: tombol kembali menutup pencarian dulu, tetap di daftar yang sama.
    BackHandler(enabled = pencarianAktif, onBack = tutupPencarian)

    Column(Modifier.fillMaxSize()) {
        BilahAtas(judul = stringResource(R.string.pesanan_judul)) {
            if (!pencarianAktif) {
                TombolIkon(
                    ikon = painterResource(R.drawable.pesanan_ikon_cari),
                    label = stringResource(R.string.pesanan_cari),
                    onKlik = { model.bukaPencarian(statusGulir.firstVisibleItemIndex) }
                )
            }
        }
        if (keadaan.pesanan.any { it.demo }) LabelDemo()
        if (pencarianAktif) KolomPencarian(kataCari, onTutup = tutupPencarian)
        BarisStatus(saringan.status, onPilih = { aturSaringan(saringan.copy(status = it)) })
        BarisSaringanLain(saringan, keadaan.pilihanPenanggungJawab, onUbah = aturSaringan)
        DaftarDad(
            item = keadaan.pesanan,
            kunci = RingkasPesanan::nomor,
            kosong = {
                LayarKosong(
                    judul = stringResource(R.string.pesanan_kosong_judul),
                    keterangan = stringResource(R.string.pesanan_kosong_keterangan),
                    teksAksi = stringResource(R.string.pesanan_kosong_aksi),
                    onAksi = {
                        aturSaringan(SaringanPesanan())
                        if (pencarianAktif) tutupPencarian()
                    }
                )
            },
            modifier = Modifier.weight(1f).testTag(TAG_DAFTAR_PESANAN),
            memuat = keadaan.memuat,
            pesanGalat = keadaan.galat?.let { stringResource(R.string.pesanan_galat_muat) },
            onCobaLagi = { model.segarkan(tampilkanIndikator = false) },
            menyegarkan = keadaan.menyegarkan,
            onSegarkan = { model.segarkan() },
            status = statusGulir
        ) { item -> KartuPesanan(item, onKlik = { onBukaPesanan(item.id) }) }
    }
}

/**
 * Menyimpan posisi gulir ke ViewModel dan menjalankan permintaan gulir [gulirKe] setelah hasil kueri baru tiba.
 * Tanpa menunggu, LazyColumn menahan posisi pada item yang sama (misalnya hasil pencarian terakhir) dan daftar
 * tidak kembali ke posisi semula.
 */
@Composable
private fun SinkronGulir(
    model: DaftarPesananViewModel,
    statusGulir: LazyListState,
    gulirKe: Int,
    onSelesai: () -> Unit
) {
    val keadaan by model.keadaan.collectAsStateWithLifecycle()
    val saringan by model.saringan.collectAsStateWithLifecycle()
    val kata by model.kataCari.collectAsStateWithLifecycle()
    LaunchedEffect(statusGulir) {
        snapshotFlow { statusGulir.firstVisibleItemIndex to statusGulir.firstVisibleItemScrollOffset }
            .collect { (indeks, geser) -> model.simpanPosisiGulir(indeks, geser) }
    }
    LaunchedEffect(gulirKe, keadaan.kueri) {
        if (gulirKe != TANPA_GULIR && keadaan.kueri == saringan.keKueri(kata)) {
            statusGulir.scrollToItem(gulirKe.coerceAtMost((keadaan.pesanan.size - 1).coerceAtLeast(0)))
            onSelesai()
        }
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
private fun BarisStatus(terpilih: StatusPesanan?, onPilih: (StatusPesanan?) -> Unit) {
    val label = stringResource(R.string.pesanan_saringan)
    Row(
        modifier =
        Modifier
            .fillMaxWidth()
            .horizontalScroll(rememberScrollState())
            .padding(horizontal = TokenDad.Jarak.j4)
            .semantics { contentDescription = label },
        horizontalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j2)
    ) {
        FilterChip(
            selected = terpilih == null,
            onClick = { onPilih(null) },
            label = { Text(stringResource(R.string.pesanan_saringan_semua)) }
        )
        StatusPesanan.entries.forEach { status ->
            FilterChip(
                selected = terpilih == status,
                onClick = { onPilih(status) },
                label = { Text(stringResource(status.label)) }
            )
        }
    }
}

@Composable
private fun BarisSaringanLain(
    saringan: SaringanPesanan,
    pilihanPj: List<PenanggungJawab>,
    onUbah: (SaringanPesanan) -> Unit
) {
    val label = stringResource(R.string.pesanan_saringan_lain)
    Row(
        modifier =
        Modifier
            .fillMaxWidth()
            .horizontalScroll(rememberScrollState())
            .padding(horizontal = TokenDad.Jarak.j4)
            .semantics { contentDescription = label },
        horizontalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j2)
    ) {
        ChipPilihan(
            teks = saringan.jalur?.let { stringResource(R.string.pesanan_jalur_terpilih, namaJalur(it)) }
                ?: stringResource(R.string.pesanan_jalur_semua),
            terpilih = saringan.jalur != null,
            pilihan = listOf(JalurPesanan.CETAK, JalurPesanan.PROYEK, JalurPesanan.GABUNGAN).map {
                it to namaJalur(it)
            },
            onPilih = { onUbah(saringan.copy(jalur = it)) }
        )
        if (pilihanPj.isNotEmpty()) {
            val namaPj = pilihanPj.firstOrNull { it.id == saringan.penanggungJawab }?.nama
            ChipPilihan(
                teks = namaPj?.let { stringResource(R.string.pesanan_pj_terpilih, it) }
                    ?: stringResource(R.string.pesanan_pj_semua),
                terpilih = saringan.penanggungJawab != null,
                pilihan = pilihanPj.map { it.id to it.nama },
                onPilih = { onUbah(saringan.copy(penanggungJawab = it)) }
            )
        }
        ChipPilihan(
            teks = saringan.tenggat?.let { namaTenggat(it) } ?: stringResource(R.string.pesanan_tenggat_semua),
            terpilih = saringan.tenggat != null,
            pilihan = listOf(SaringanTenggat.HARI_INI, SaringanTenggat.TUJUH_HARI).map { it to namaTenggat(it) },
            onPilih = { onUbah(saringan.copy(tenggat = it)) }
        )
        FilterChip(
            selected = saringan.terlambat,
            onClick = { onUbah(saringan.copy(terlambat = !saringan.terlambat)) },
            label = { Text(stringResource(R.string.pesanan_terlambat_saja)) }
        )
    }
}

/** Chip saringan yang membuka menu pilihan; pilihan pertama "Semua" menghapus saringan ini. */
@Composable
private fun ChipPilihan(
    teks: String,
    terpilih: Boolean,
    pilihan: List<Pair<String, String>>,
    onPilih: (String?) -> Unit
) {
    var terbuka by rememberSaveable { mutableStateOf(false) }
    Box {
        FilterChip(selected = terpilih, onClick = { terbuka = true }, label = { Text(teks) })
        DropdownMenu(expanded = terbuka, onDismissRequest = { terbuka = false }) {
            DropdownMenuItem(
                text = { Text(stringResource(R.string.pesanan_semua)) },
                onClick = {
                    terbuka = false
                    onPilih(null)
                }
            )
            pilihan.forEach { (nilai, nama) ->
                DropdownMenuItem(
                    text = { Text(nama) },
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
private fun namaTenggat(kode: String): String = when (kode) {
    SaringanTenggat.HARI_INI -> stringResource(R.string.pesanan_tenggat_hari_ini)
    SaringanTenggat.TUJUH_HARI -> stringResource(R.string.pesanan_tenggat_tujuh_hari)
    else -> kode
}
