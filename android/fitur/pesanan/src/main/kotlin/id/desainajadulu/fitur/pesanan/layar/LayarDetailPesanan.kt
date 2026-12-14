package id.desainajadulu.fitur.pesanan.layar

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.stringResource
import androidx.lifecycle.compose.LifecycleResumeEffect
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewmodel.compose.viewModel
import androidx.lifecycle.viewmodel.initializer
import androidx.lifecycle.viewmodel.viewModelFactory
import id.desainajadulu.core.data.pesanan.DetailPesanan
import id.desainajadulu.core.data.pesanan.FakePesananRepository
import id.desainajadulu.core.data.pesanan.KodeTindakanPesanan
import id.desainajadulu.core.data.pesanan.PesananRepository
import id.desainajadulu.core.data.pesanan.TindakanPesanan
import id.desainajadulu.core.desain.TokenDad
import id.desainajadulu.core.desain.komponen.BilahAtas
import id.desainajadulu.core.desain.komponen.DialogKonfirmasi
import id.desainajadulu.core.desain.komponen.KerangkaMemuat
import id.desainajadulu.core.desain.komponen.LayarGalat
import id.desainajadulu.core.desain.komponen.LayarKosong
import id.desainajadulu.core.desain.komponen.LembarBawahDad
import id.desainajadulu.core.desain.komponen.TombolKedua
import id.desainajadulu.core.desain.komponen.TombolTeks
import id.desainajadulu.core.desain.komponen.TombolUtama
import id.desainajadulu.core.desain.komponen.VisualSnackbarDad
import id.desainajadulu.fitur.pesanan.R

/**
 * Detail pesanan (TASK-040): kepala dengan status, jalur, dan tanda terlambat; garis waktu status; item per jalur;
 * pembayaran; dan tindakan. Tindakan berasal dari server untuk peran pemanggil; [bolehUbah] `false` (peran hanya
 * baca) menyembunyikan semuanya walau server mengirim, dan server tetap menolak bila dipanggil langsung.
 * [tampilkanPembayaran] `false` untuk peran tanpa hak lihat pembayaran.
 */
// Parameter layar: navigasi, hasil formulir catatan, pesan, hak peran, dan sumber data.
@Suppress("LongParameterList")
@Composable
fun LayarDetailPesanan(
    id: String,
    onKembali: () -> Unit,
    onUbahCatatan: (nomor: String, catatanSekarang: String) -> Unit,
    catatan: CatatanMasuk,
    tampilkanPesan: (VisualSnackbarDad) -> Unit,
    bolehUbah: Boolean = true,
    tampilkanPembayaran: Boolean = true,
    repositori: PesananRepository? = null,
    model: DetailPesananViewModel = viewModel(
        key = "detail-pesanan-$id",
        factory = viewModelFactory { initializer { DetailPesananViewModel(id, repositori ?: FakePesananRepository()) } }
    )
) {
    val keadaan by model.keadaan.collectAsStateWithLifecycle()
    LifecycleResumeEffect(model) {
        model.muat()
        onPauseOrDispose { }
    }
    LaunchedEffect(catatan.baru, keadaan.pesanan == null) {
        val baru = catatan.baru
        if (baru != null && keadaan.pesanan != null) {
            model.simpanCatatan(baru)
            catatan.onBaruDiproses()
        }
    }
    TampilkanKabar(keadaan.kabar, tampilkanPesan, model::kabarDitampilkan)

    val p = keadaan.pesanan
    Column(Modifier.fillMaxSize()) {
        BilahAtas(
            judul =
            p?.let { stringResource(R.string.psn_detail_judul, it.nomor) }
                ?: stringResource(R.string.psn_detail_memuat),
            onKembali = onKembali
        )
        val galat = keadaan.galat
        when {
            p != null -> IsiDetail(
                p = p,
                draf = catatan.draf,
                tindakan = if (bolehUbah) p.tindakan else emptyList(),
                tampilkanPembayaran = tampilkanPembayaran,
                mengirim = keadaan.mengirim,
                onUbahStatus = model::ubahStatus,
                onUbahCatatan = { onUbahCatatan(p.nomor, p.catatan.orEmpty()) },
                modifier = Modifier.weight(1f)
            )
            keadaan.memuat -> KerangkaMemuat(Modifier.padding(TokenDad.Jarak.j4))
            galat?.kode == "TIDAK_DITEMUKAN" ->
                LayarKosong(judul = stringResource(R.string.psn_tidak_ditemukan), keterangan = pesanGalat(galat))
            galat != null -> LayarGalat(keterangan = pesanGalat(galat), onCobaLagi = model::muat)
        }
    }
}

@Composable
private fun TampilkanKabar(kabar: KabarPesanan?, tampilkanPesan: (VisualSnackbarDad) -> Unit, onSelesai: () -> Unit) {
    val teks = when (kabar) {
        null -> null
        is KabarPesanan.StatusDipindah -> stringResource(R.string.psn_status_dipindah, labelStatus(kabar.status))
        KabarPesanan.CatatanDisimpan -> stringResource(R.string.psn_catatan_disimpan)
        is KabarPesanan.Gagal -> pesanGalat(kabar.galat)
    }
    LaunchedEffect(kabar) {
        if (kabar != null && teks != null) {
            tampilkanPesan(VisualSnackbarDad(teks, berhasil = kabar !is KabarPesanan.Gagal))
            onSelesai()
        }
    }
}

// Isi detail beserta tindakan; dipisah dari layar agar bisa dites tanpa ViewModel.
@Suppress("LongParameterList")
@Composable
internal fun IsiDetail(
    p: DetailPesanan,
    draf: String?,
    tindakan: List<TindakanPesanan>,
    tampilkanPembayaran: Boolean,
    mengirim: String?,
    onUbahStatus: (String) -> Unit,
    onUbahCatatan: () -> Unit,
    modifier: Modifier = Modifier
) {
    var lembarTerbuka by rememberSaveable { mutableStateOf(false) }
    var konfirmasi by rememberSaveable { mutableStateOf<String?>(null) }
    val ubahStatus = tindakan.filter { it.kode == KodeTindakanPesanan.UBAH_STATUS }
    val utama = ubahStatus.firstOrNull()
    val lain = tindakan - setOfNotNull(utama)

    Column(modifier.fillMaxWidth()) {
        Column(
            Modifier.weight(1f).verticalScroll(rememberScrollState()).padding(TokenDad.Jarak.j4),
            verticalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j4)
        ) {
            KartuKepala(p, draf)
            KartuGarisWaktu(p)
            KartuItem(p)
            val bayar = p.pembayaran
            if (tampilkanPembayaran && bayar != null) KartuPembayaran(bayar)
        }
        BilahTindakan(utama, adaLain = lain.isNotEmpty(), mengirim, onUtama = { konfirmasi = it }, onLain = {
            lembarTerbuka = true
        })
    }
    // Aturan 3.2: tombol kembali saat bottom sheet terbuka hanya menutup bottom sheet.
    if (lembarTerbuka) {
        LembarBawahDad(judul = stringResource(R.string.psn_aksi), onTutup = { lembarTerbuka = false }) {
            lain.forEach { t ->
                TombolTeks(
                    teks = t.label,
                    onKlik = {
                        lembarTerbuka = false
                        if (t.kode == KodeTindakanPesanan.UBAH_CATATAN) onUbahCatatan() else konfirmasi = t.statusTujuan
                    },
                    modifier = Modifier.padding(horizontal = TokenDad.Jarak.j4)
                )
            }
        }
    }
    val tujuan = konfirmasi
    val pilihan = tindakan.firstOrNull { it.statusTujuan == tujuan }
    if (tujuan != null && pilihan != null) {
        DialogKonfirmasi(
            judul = stringResource(R.string.psn_konfirmasi_judul, pilihan.label),
            isi = stringResource(R.string.psn_konfirmasi_isi, p.nomor, labelStatus(p.status), labelStatus(tujuan)),
            teksKonfirmasi = stringResource(R.string.psn_konfirmasi_ya),
            onKonfirmasi = {
                konfirmasi = null
                onUbahStatus(tujuan)
            },
            onTutup = { konfirmasi = null }
        )
    }
}

@Composable
private fun BilahTindakan(
    utama: TindakanPesanan?,
    adaLain: Boolean,
    mengirim: String?,
    onUtama: (String) -> Unit,
    onLain: () -> Unit
) {
    Surface(tonalElevation = TokenDad.Bayangan.level2) {
        Column(
            Modifier.fillMaxWidth().padding(TokenDad.Jarak.j4),
            verticalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j2)
        ) {
            val tujuan = utama?.statusTujuan
            if (utama != null && tujuan != null) {
                TombolUtama(
                    teks = utama.label,
                    onKlik = { onUtama(tujuan) },
                    memuat = mengirim == tujuan,
                    aktif = mengirim == null,
                    modifier = Modifier.fillMaxWidth()
                )
            }
            if (adaLain) {
                TombolKedua(
                    teks = stringResource(R.string.psn_aksi),
                    onKlik = onLain,
                    modifier = Modifier.fillMaxWidth()
                )
            }
            if (utama == null && !adaLain) {
                Text(
                    stringResource(R.string.psn_tanpa_tindakan),
                    style = MaterialTheme.typography.bodySmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant
                )
            }
        }
    }
}
