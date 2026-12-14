package id.desainajadulu.fitur.kasir.layar

import androidx.activity.compose.BackHandler
import androidx.activity.compose.LocalOnBackPressedDispatcherOwner
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ColumnScope
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.input.TextFieldState
import androidx.compose.foundation.text.input.rememberTextFieldState
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.LifecycleResumeEffect
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewmodel.compose.viewModel
import androidx.lifecycle.viewmodel.initializer
import androidx.lifecycle.viewmodel.viewModelFactory
import id.desainajadulu.core.data.kasir.FakeKasirRepository
import id.desainajadulu.core.data.kasir.KasirRepository
import id.desainajadulu.core.data.pelanggan.FakePelangganRepository
import id.desainajadulu.core.data.pelanggan.PelangganRepository
import id.desainajadulu.core.desain.LocalWarnaTambahanDad
import id.desainajadulu.core.desain.TokenDad
import id.desainajadulu.core.desain.komponen.DialogKonfirmasi
import id.desainajadulu.fitur.kasir.R
import id.desainajadulu.fitur.kasir.data.BasisDataKasir
import id.desainajadulu.fitur.kasir.data.GudangKasirRoom
import id.desainajadulu.fitur.kasir.model.LangkahKasir

const val TAG_LAYAR_KASIR = "layar_kasir"
const val TAG_PANEL_KERANJANG = "panel_keranjang"

/** Lebar minimal untuk tata letak dua panel (tablet dan HP mendatar). */
private val LEBAR_DUA_PANEL = 600.dp
private val LEBAR_PANEL_KANAN = 380.dp

/**
 * Layar kasir (TASK-071a; KSR-01 sampai KSR-03, KSR-09) bergaya aplikasi kasir modern dengan merek DAD:
 * latar ungu sangat muda, spanduk ungu, ubin kategori, kartu produk bergambar, dan panel pesanan putih.
 * Tanpa intro logo atau animasi penahan: kasir harus bisa langsung bekerja.
 *
 * HP: daftar produk → keranjang → bayar → selesai, satu layar per langkah.
 * Tablet: daftar produk di kiri, panel pesanan (saldo laci, keranjang, atau pembayaran) di kanan.
 */
@Composable
fun LayarKasir(
    onPesan: (String) -> Unit,
    modifier: Modifier = Modifier,
    namaKasir: String? = null,
    repositori: KasirRepository? = null,
    repositoriPelanggan: PelangganRepository? = null,
    onBukaAntrean: (() -> Unit)? = null,
    onBukaVoid: ((sesiId: String?) -> Unit)? = null,
    onBukaLaporan: (() -> Unit)? = null,
    model: KasirViewModel = modelKasir(repositori, repositoriPelanggan)
) {
    val keadaan by model.keadaan.collectAsStateWithLifecycle()
    val kataCari = rememberTextFieldState()
    AturanKembaliKasir(keadaan, model)
    PemberitahuanDrafDipulihkan(keadaan.barangDipulihkan, onPesan)
    PemberitahuanGalat(keadaan.galat, onPesan, onDitampilkan = model.sambungan::galatDitampilkan)
    val alasanBelumBisaTutup = stringResource(R.string.kasir_tutup_alasan_keranjang)
    val onTutupKasir = { if (!model.tutup.mulai()) onPesan(alasanBelumBisaTutup) }
    // Kembali dari layar void: ringkasan sesi (void disetujui, tunai dikembalikan) diambil ulang dari server.
    LifecycleResumeEffect(model) {
        model.sambungan.segarkanSesi()
        onPauseOrDispose { }
    }

    CompositionLocalProvider(LocalKasirResmi provides keadaan.tersambungServer) {
        IsiLayarKasir(
            IsiKasir(
                keadaan,
                model,
                kataCari,
                namaKasir,
                onPesan,
                onTutupKasir,
                onBukaAntrean,
                onBukaVoid,
                onBukaLaporan
            ),
            modifier
        )
    }
}

@Composable
private fun IsiLayarKasir(isi: IsiKasir, modifier: Modifier) {
    val keadaan = isi.keadaan
    val model = isi.model
    Surface(
        modifier = modifier.fillMaxSize().testTag(TAG_LAYAR_KASIR),
        color = LocalWarnaTambahanDad.current.latarGradasiAwal
    ) {
        val hasilTutup = keadaan.hasilTutup
        when {
            // Penyimpanan HP dibaca sangat cepat; layar kosong sesaat lebih baik daripada formulir yang berkedip.
            !keadaan.dimuat -> Unit
            hasilTutup != null -> BagianHasilTutup(hasilTutup, onSelesai = model.tutup::selesai)
            !keadaan.kasirBuka ->
                BagianBukaKasir(
                    onBuka = model::bukaKasir,
                    modifier = Modifier.fillMaxSize(),
                    memproses = keadaan.memproses,
                    onBukaVoid = isi.onBukaVoid?.let { buka -> { buka(null) } },
                    onBukaLaporan = isi.onBukaLaporan
                )
            keadaan.tutup != null -> BagianTutupKasir(keadaan, model.tutup)
            else ->
                BoxWithConstraints(Modifier.fillMaxSize()) {
                    if (maxWidth >= LEBAR_DUA_PANEL) TataLetakDuaPanel(isi) else TataLetakSatuPanel(isi)
                }
        }
    }
}

/** ViewModel kasir dengan penyimpanan Room milik aplikasi. */
@Composable
private fun modelKasir(repositori: KasirRepository?, repositoriPelanggan: PelangganRepository?): KasirViewModel {
    val aplikasi = LocalContext.current.applicationContext
    return viewModel(
        factory =
        viewModelFactory {
            initializer {
                KasirViewModel(
                    gudang = GudangKasirRoom(BasisDataKasir.dari(aplikasi).dao()),
                    repositori = repositori ?: FakeKasirRepository(),
                    repositoriPelanggan = repositoriPelanggan ?: FakePelangganRepository()
                )
            }
        }
    )
}

/** Galat server ditampilkan sekali lewat snackbar; isian dan keranjang tetap utuh agar kasir bisa mengulang. */
@Composable
private fun PemberitahuanGalat(galat: GalatKasir?, onPesan: (String) -> Unit, onDitampilkan: () -> Unit) {
    val bawaan = stringResource(R.string.kasir_galat_server)
    LaunchedEffect(galat) {
        if (galat != null) {
            onPesan(galat.pesan ?: bawaan)
            onDitampilkan()
        }
    }
}

/** Snackbar sekali saat keranjang yang belum selesai dipulihkan (UI UX Pro Max: confirmation messages). */
@Composable
private fun PemberitahuanDrafDipulihkan(jumlahBarang: Int, onPesan: (String) -> Unit) {
    var sudahDiberitahu by rememberSaveable { mutableStateOf(false) }
    val pesan = stringResource(R.string.kasir_draf_dipulihkan, jumlahBarang)
    LaunchedEffect(jumlahBarang) {
        if (jumlahBarang > 0 && !sudahDiberitahu) {
            sudahDiberitahu = true
            onPesan(pesan)
        }
    }
}

/** Semua yang dibutuhkan tata letak kasir, agar fungsi tata letak tidak menerima banyak parameter lepas. */
internal class IsiKasir(
    val keadaan: KeadaanKasir,
    val model: KasirViewModel,
    val kataCari: TextFieldState,
    val namaKasir: String?,
    val onPesan: (String) -> Unit,
    val onTutupKasir: () -> Unit,
    val onBukaAntrean: (() -> Unit)? = null,
    /** Layar void (TASK-117) untuk sesi yang sedang dibuka, atau `null` (persetujuan saja) bila kasir belum dibuka. */
    val onBukaVoid: ((String?) -> Unit)? = null,
    /** Laporan harian kasir (TASK-119), hanya untuk Owner dan Manager. */
    val onBukaLaporan: (() -> Unit)? = null
)

@Composable
private fun TataLetakSatuPanel(isi: IsiKasir) {
    val keadaan = isi.keadaan
    val model = isi.model
    when (keadaan.langkah) {
        LangkahKasir.BELANJA ->
            Column(Modifier.fillMaxSize()) {
                BagianProduk(keadaan, model, isi, lebar = false, Modifier.weight(1f))
                BilahRingkasanKeranjang(keadaan.keranjang, onLihat = model::lihatKeranjang)
            }
        LangkahKasir.KERANJANG ->
            PermukaanLangkah { BagianKeranjang(keadaan.keranjang, model, Modifier.weight(1f)) }
        LangkahKasir.BAYAR -> PermukaanLangkah { BagianBayar(keadaan, model, Modifier.weight(1f)) }
        LangkahKasir.SELESAI ->
            BagianSelesai(keadaan.transaksiTerakhir, model::transaksiBaru, isi.onPesan, isi.namaKasir)
    }
}

/** Langkah keranjang dan bayar di HP: permukaan putih dengan label data contoh tetap terlihat. */
@Composable
private fun PermukaanLangkah(isi: @Composable ColumnScope.() -> Unit) {
    Surface(color = MaterialTheme.colorScheme.surfaceContainerLowest, modifier = Modifier.fillMaxSize()) {
        Column(Modifier.fillMaxSize()) {
            LabelDataContoh(Modifier.padding(start = TokenDad.Jarak.j4, top = TokenDad.Jarak.j3))
            isi()
        }
    }
}

@Composable
private fun TataLetakDuaPanel(isi: IsiKasir) {
    val keadaan = isi.keadaan
    val model = isi.model
    if (keadaan.langkah == LangkahKasir.SELESAI) {
        BagianSelesai(keadaan.transaksiTerakhir, model::transaksiBaru, isi.onPesan, isi.namaKasir)
        return
    }
    Row(Modifier.fillMaxSize()) {
        BagianProduk(keadaan, model, isi, lebar = true, Modifier.weight(1f))
        Surface(
            color = MaterialTheme.colorScheme.surfaceContainerLowest,
            shadowElevation = TokenDad.Bayangan.level3,
            shape = RoundedCornerShape(topStart = SUDUT_KARTU_KASIR, bottomStart = SUDUT_KARTU_KASIR),
            modifier = Modifier.width(LEBAR_PANEL_KANAN).fillMaxHeight().testTag(TAG_PANEL_KERANJANG)
        ) {
            if (keadaan.langkah == LangkahKasir.BAYAR) {
                BagianBayar(keadaan, model, Modifier.fillMaxSize())
            } else {
                BagianKeranjang(
                    keadaan.keranjang,
                    model,
                    Modifier.fillMaxSize().padding(top = TokenDad.Jarak.j3),
                    tampilkanKembali = false,
                    saldoAwalRp = keadaan.saldoAwalRp
                )
            }
        }
    }
}

/**
 * Aturan tombol kembali (`docs/desain/komponen-dan-navigasi.md`): mundur satu langkah transaksi dulu.
 * Dari daftar produk dengan keranjang terisi, kasir diminta konfirmasi sebelum transaksi ditinggalkan.
 */
@Composable
private fun AturanKembaliKasir(keadaan: KeadaanKasir, model: KasirViewModel) {
    var tanyaTinggalkan by rememberSaveable { mutableStateOf(false) }
    var teruskanKembali by rememberSaveable { mutableStateOf(false) }
    val pengirim = LocalOnBackPressedDispatcherOwner.current?.onBackPressedDispatcher
    val adaTransaksi = !keadaan.keranjang.kosong && keadaan.langkah != LangkahKasir.SELESAI

    val diLayarTutup = keadaan.tutup != null || keadaan.hasilTutup != null
    BackHandler(enabled = keadaan.hasilTutup != null) { model.tutup.selesai() }
    BackHandler(enabled = keadaan.tutup != null && keadaan.hasilTutup == null) { model.tutup.batal() }
    BackHandler(
        enabled = !diLayarTutup && keadaan.langkah != LangkahKasir.BELANJA && keadaan.langkah != LangkahKasir.SELESAI
    ) {
        model.mundur()
    }
    BackHandler(enabled = !diLayarTutup && keadaan.langkah == LangkahKasir.BELANJA && adaTransaksi) {
        tanyaTinggalkan = true
    }

    // Setelah keranjang dikosongkan, penangan di atas nonaktif sehingga kembali diteruskan ke navigasi aplikasi.
    LaunchedEffect(teruskanKembali, adaTransaksi) {
        if (teruskanKembali && !adaTransaksi) {
            teruskanKembali = false
            pengirim?.onBackPressed()
        }
    }

    if (tanyaTinggalkan) {
        DialogKonfirmasi(
            judul = stringResource(R.string.kasir_tinggalkan_judul),
            isi = stringResource(R.string.kasir_tinggalkan_isi, keadaan.keranjang.jumlahBarang),
            teksKonfirmasi = stringResource(R.string.kasir_tinggalkan_ya),
            onKonfirmasi = {
                tanyaTinggalkan = false
                teruskanKembali = true
                model.transaksiBaru()
            },
            onTutup = { tanyaTinggalkan = false }
        )
    }
}
