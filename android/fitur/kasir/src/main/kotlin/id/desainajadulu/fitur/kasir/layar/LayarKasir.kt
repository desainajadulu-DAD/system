package id.desainajadulu.fitur.kasir.layar

import androidx.activity.compose.BackHandler
import androidx.activity.compose.LocalOnBackPressedDispatcherOwner
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.width
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.VerticalDivider
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewmodel.compose.viewModel
import id.desainajadulu.core.desain.TokenDad
import id.desainajadulu.core.desain.komponen.DialogKonfirmasi
import id.desainajadulu.core.desain.komponen.FormatRupiah
import id.desainajadulu.fitur.kasir.R

const val TAG_LAYAR_KASIR = "layar_kasir"
const val TAG_PANEL_KERANJANG = "panel_keranjang"

/** Lebar minimal untuk tata letak dua panel (tablet dan HP mendatar). */
private val LEBAR_DUA_PANEL = 600.dp
private val LEBAR_PANEL_KANAN = 380.dp

/**
 * Layar kasir (TASK-071a; KSR-01 sampai KSR-03, KSR-09). Tanpa intro logo atau animasi penahan:
 * kasir harus bisa langsung bekerja.
 *
 * HP: daftar produk → keranjang → bayar → selesai, satu layar per langkah.
 * Tablet: daftar produk di kiri, keranjang atau pembayaran di kanan.
 */
@Composable
fun LayarKasir(onPesan: (String) -> Unit, modifier: Modifier = Modifier, model: KasirViewModel = viewModel()) {
    val keadaan by model.keadaan.collectAsStateWithLifecycle()
    AturanKembaliKasir(keadaan, model)

    Surface(modifier = modifier.fillMaxSize().testTag(TAG_LAYAR_KASIR), color = MaterialTheme.colorScheme.background) {
        Column(Modifier.fillMaxSize()) {
            KepalaKasir(keadaan.saldoAwalRp)
            if (!keadaan.kasirBuka) {
                BagianBukaKasir(onBuka = model::bukaKasir, modifier = Modifier.weight(1f))
            } else {
                BoxWithConstraints(Modifier.weight(1f)) {
                    if (maxWidth >= LEBAR_DUA_PANEL) {
                        TataLetakDuaPanel(keadaan, model, onPesan)
                    } else {
                        TataLetakSatuPanel(keadaan, model, onPesan)
                    }
                }
            }
        }
    }
}

@Composable
private fun TataLetakSatuPanel(keadaan: KeadaanKasir, model: KasirViewModel, onPesan: (String) -> Unit) {
    when (keadaan.langkah) {
        LangkahKasir.BELANJA ->
            Column(Modifier.fillMaxSize()) {
                BagianProduk(keadaan, model, Modifier.weight(1f))
                BilahRingkasanKeranjang(keadaan.keranjang, onLihat = model::lihatKeranjang)
            }
        LangkahKasir.KERANJANG -> BagianKeranjang(keadaan.keranjang, model, Modifier.fillMaxSize())
        LangkahKasir.BAYAR -> BagianBayar(keadaan, model, Modifier.fillMaxSize())
        LangkahKasir.SELESAI -> BagianSelesai(keadaan.transaksiTerakhir, model::transaksiBaru, onPesan)
    }
}

@Composable
private fun TataLetakDuaPanel(keadaan: KeadaanKasir, model: KasirViewModel, onPesan: (String) -> Unit) {
    if (keadaan.langkah == LangkahKasir.SELESAI) {
        BagianSelesai(keadaan.transaksiTerakhir, model::transaksiBaru, onPesan)
        return
    }
    Row(Modifier.fillMaxSize()) {
        BagianProduk(keadaan, model, Modifier.weight(1f))
        VerticalDivider()
        Box(Modifier.width(LEBAR_PANEL_KANAN).fillMaxHeight().testTag(TAG_PANEL_KERANJANG)) {
            if (keadaan.langkah == LangkahKasir.BAYAR) {
                BagianBayar(keadaan, model, Modifier.fillMaxSize())
            } else {
                BagianKeranjang(keadaan.keranjang, model, Modifier.fillMaxSize(), tampilkanKembali = false)
            }
        }
    }
}

/** Judul layar dan status kasir. Label "Data contoh" tampil selama harga belum dari master produk resmi. */
@Composable
private fun KepalaKasir(saldoAwalRp: Long?) {
    Column(Modifier.fillMaxWidth().padding(horizontal = TokenDad.Jarak.j4, vertical = TokenDad.Jarak.j3)) {
        Text(stringResource(R.string.kasir_judul), style = MaterialTheme.typography.headlineSmall)
        if (saldoAwalRp != null) {
            Text(
                stringResource(R.string.kasir_status_buka, FormatRupiah.teks(saldoAwalRp)),
                style = MaterialTheme.typography.bodyMedium,
                color = MaterialTheme.colorScheme.onSurfaceVariant
            )
        }
        LabelDataContoh(Modifier.padding(top = TokenDad.Jarak.j1))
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

    BackHandler(enabled = keadaan.langkah != LangkahKasir.BELANJA && keadaan.langkah != LangkahKasir.SELESAI) {
        model.mundur()
    }
    BackHandler(enabled = keadaan.langkah == LangkahKasir.BELANJA && adaTransaksi) { tanyaTinggalkan = true }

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
                model.batalkanTransaksi()
            },
            onTutup = { tanyaTinggalkan = false }
        )
    }
}
