package id.desainajadulu.fitur.pesanan.layar

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ColumnScope
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewmodel.compose.viewModel
import androidx.lifecycle.viewmodel.initializer
import androidx.lifecycle.viewmodel.viewModelFactory
import id.desainajadulu.core.data.pesanan.DetailPesanan
import id.desainajadulu.core.data.pesanan.FakePesananRepository
import id.desainajadulu.core.data.pesanan.PesananRepository
import id.desainajadulu.core.data.pesanan.TindakanPesanan
import id.desainajadulu.core.desain.TokenDad
import id.desainajadulu.core.desain.komponen.BilahAtas
import id.desainajadulu.core.desain.komponen.DialogBerbahaya
import id.desainajadulu.core.desain.komponen.DialogKonfirmasi
import id.desainajadulu.core.desain.komponen.KerangkaMemuat
import id.desainajadulu.core.desain.komponen.LayarGalat
import id.desainajadulu.core.desain.komponen.LayarKosong
import id.desainajadulu.core.desain.komponen.LembarBawahDad
import id.desainajadulu.core.desain.komponen.TombolKedua
import id.desainajadulu.core.desain.komponen.TombolTeks
import id.desainajadulu.fitur.pesanan.R

const val TAG_DETAIL_PESANAN = "detail_pesanan"
private const val KODE_TIDAK_DITEMUKAN = "TIDAK_DITEMUKAN"
private const val KODE_AJUKAN_PEMBATALAN = "AJUKAN_PEMBATALAN"
private val LEBAR_ISI_MAKS = 720.dp

/**
 * Detail pesanan (TASK-040, PSN-05): kepala, pekerjaan per jalur dengan tindakannya, pembayaran, garis waktu, dan
 * catatan. Tindakan dan data uang datang dari server sesuai peran; layar tidak menambah tindakan sendiri.
 * Catatan diubah di layar formulir terpisah; [catatanMasuk] berisi teks yang baru disimpan formulir itu, dan
 * [onCatatanTersimpan] dipanggil setelah server menerimanya, sehingga draf baru dihapus bila penyimpanan berhasil.
 */

@Composable
fun LayarDetailPesanan(
    idPesanan: String,
    draf: String?,
    catatanMasuk: String?,
    onCatatanMasukDiproses: () -> Unit,
    onCatatanTersimpan: () -> Unit,
    onKembali: () -> Unit,
    onUbahCatatan: (nomor: String, catatanSekarang: String) -> Unit,
    onPesan: (teks: String, berhasil: Boolean) -> Unit,
    onKelolaPembayaran: (() -> Unit)? = null,
    onBatalkanPesanan: (() -> Unit)? = null,
    onPerubahanOrder: (() -> Unit)? = null,
    muatUlang: Boolean = false,
    onMuatUlangDiproses: () -> Unit = {},
    repositori: PesananRepository? = null,
    model: DetailPesananViewModel = viewModel(
        key = "pesanan-$idPesanan",
        factory = viewModelFactory {
            initializer { DetailPesananViewModel(repositori ?: FakePesananRepository(), idPesanan) }
        }
    )
) {
    val keadaan by model.keadaan.collectAsStateWithLifecycle()
    var tandaDialog by rememberSaveable { mutableStateOf<String?>(null) }
    var lembarTerbuka by rememberSaveable { mutableStateOf(false) }
    // Pembatalan punya layar sendiri (alasan dan biaya tercatat, TASK-043a); tindakan lain lewat dialog.
    val pilihTindakan = pemilihTindakan(onBatalkanPesanan) { tandaDialog = tanda(it) }
    EfekMuatUlang(muatUlang, model::muat, onMuatUlangDiproses)

    EfekDetail(
        model = model,
        catatanMasuk = catatanMasuk,
        onCatatanMasukDiproses = onCatatanMasukDiproses,
        onCatatanTersimpan = onCatatanTersimpan,
        onPesan = onPesan,
        onTutupDialog = { tandaDialog = null }
    )

    val pesanan = keadaan.pesanan
    Column(Modifier.fillMaxSize()) {
        BilahAtas(
            judul = pesanan?.let { stringResource(R.string.pesanan_detail_judul, it.nomor) }
                ?: stringResource(R.string.pesanan_detail_memuat),
            onKembali = onKembali
        )
        if (pesanan != null) {
            IsiDetail(
                pesanan = pesanan,
                draf = draf,
                tindakanBerjalan = keadaan.tindakanBerjalan,
                onPilihTindakan = pilihTindakan,
                onBukaAksi = { lembarTerbuka = true },
                onKelolaPembayaran = onKelolaPembayaran
            )
        } else {
            BelumAdaPesanan(keadaan, onCobaLagi = model::muat)
        }
    }

    // Aturan 3.2: tombol kembali saat bottom sheet terbuka hanya menutup bottom sheet.
    if (lembarTerbuka && pesanan != null) {
        LembarAksi(
            pesanan = pesanan,
            onUbahCatatan = {
                lembarTerbuka = false
                onUbahCatatan(pesanan.nomor, pesanan.catatan.orEmpty())
            },
            onPerubahanOrder = onPerubahanOrder?.let { buka ->
                {
                    lembarTerbuka = false
                    buka()
                }
            },
            onPilihTindakan = {
                lembarTerbuka = false
                pilihTindakan(it)
            },
            onTutup = { lembarTerbuka = false }
        )
    }
    DialogTindakanTerpilih(pesanan, tandaDialog, model) { tandaDialog = null }
}

private fun pemilihTindakan(
    onBatalkanPesanan: (() -> Unit)?,
    bukaDialog: (TindakanPesanan) -> Unit
): (TindakanPesanan) -> Unit = { t ->
    if (t.kode == KODE_AJUKAN_PEMBATALAN && onBatalkanPesanan != null) onBatalkanPesanan() else bukaDialog(t)
}

/** Memuat ulang detail setelah layar lain (misalnya pembatalan) mengubah pesanan ini. */
@Composable
private fun EfekMuatUlang(muatUlang: Boolean, muat: () -> Unit, onDiproses: () -> Unit) {
    LaunchedEffect(muatUlang) {
        if (muatUlang) {
            muat()
            onDiproses()
        }
    }
}

@Composable
private fun DialogTindakanTerpilih(
    pesanan: DetailPesanan?,
    tandaTerpilih: String?,
    model: DetailPesananViewModel,
    onTutup: () -> Unit
) {
    val keadaan by model.keadaan.collectAsStateWithLifecycle()
    val dipilih = pesanan?.tindakan?.firstOrNull { tanda(it) == tandaTerpilih } ?: return
    DialogTindakan(
        tindakan = dipilih,
        memuat = keadaan.tindakanBerjalan != null,
        onJalankan = { alasan -> model.jalankan(dipilih, alasan) },
        onTutup = { if (keadaan.tindakanBerjalan == null) onTutup() }
    )
}

/**
 * Efek samping detail: mengirim catatan yang baru disimpan formulir, lalu meneruskan hasil tindakan atau catatan
 * sebagai snackbar. Pesan dihapus dari ViewModel setelah ditampilkan agar tidak muncul lagi saat layar dipulihkan.
 */
@Composable
private fun EfekDetail(
    model: DetailPesananViewModel,
    catatanMasuk: String?,
    onCatatanMasukDiproses: () -> Unit,
    onCatatanTersimpan: () -> Unit,
    onPesan: (teks: String, berhasil: Boolean) -> Unit,
    onTutupDialog: () -> Unit
) {
    val keadaan by model.keadaan.collectAsStateWithLifecycle()
    LaunchedEffect(catatanMasuk, keadaan.pesanan != null) {
        if (catatanMasuk != null && keadaan.pesanan != null) {
            model.simpanCatatan(catatanMasuk)
            onCatatanMasukDiproses()
        }
    }
    val teksTindakanTersimpan = stringResource(R.string.pesanan_tindakan_tersimpan)
    val teksCatatanTersimpan = stringResource(R.string.pesanan_catatan_tersimpan)
    val teksGagal = stringResource(R.string.pesanan_galat_tindakan)
    LaunchedEffect(keadaan.pesan) {
        when (val pesan = keadaan.pesan) {
            PesanDetail.TindakanTersimpan -> onPesan(teksTindakanTersimpan, true)
            PesanDetail.CatatanTersimpan -> {
                onCatatanTersimpan()
                onPesan(teksCatatanTersimpan, true)
            }
            is PesanDetail.Gagal -> onPesan(pesan.pesan ?: teksGagal, false)
            null -> return@LaunchedEffect
        }
        onTutupDialog()
        model.pesanDitampilkan()
    }
}

/** Keadaan sebelum detail tersedia: memuat, tidak ditemukan, atau galat. */
@Composable
private fun BelumAdaPesanan(keadaan: KeadaanDetailPesanan, onCobaLagi: () -> Unit) {
    when {
        keadaan.memuat -> KerangkaMemuat(Modifier.padding(TokenDad.Jarak.j4))
        keadaan.kodeGalatMuat == KODE_TIDAK_DITEMUKAN -> LayarKosong(
            judul = stringResource(R.string.pesanan_tidak_ditemukan),
            keterangan = keadaan.pesanGalatMuat.orEmpty()
        )
        else -> LayarGalat(keterangan = stringResource(R.string.pesanan_galat_muat), onCobaLagi = onCobaLagi)
    }
}

private fun tanda(t: TindakanPesanan) = "${t.kode}:${t.pekerjaanId}"

@Composable
private fun IsiDetail(
    pesanan: DetailPesanan,
    draf: String?,
    tindakanBerjalan: TindakanPesanan?,
    onPilihTindakan: (TindakanPesanan) -> Unit,
    onBukaAksi: () -> Unit,
    onKelolaPembayaran: (() -> Unit)?
) {
    Column(Modifier.fillMaxSize()) {
        if (pesanan.demo) LabelDemo()
        Column(
            modifier =
            Modifier
                .weight(1f)
                .fillMaxWidth()
                .verticalScroll(rememberScrollState())
                .testTag(TAG_DETAIL_PESANAN),
            horizontalAlignment = Alignment.CenterHorizontally
        ) {
            Column(
                modifier = Modifier.widthIn(max = LEBAR_ISI_MAKS).fillMaxWidth().padding(TokenDad.Jarak.j4),
                verticalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j3)
            ) {
                KartuKepala(pesanan)
                // Tindakan maju untuk seluruh pesanan (misalnya Mulai desain) tampil langsung; tindakan yang butuh
                // alasan (pembatalan) disimpan di lembar "Aksi pesanan" agar tidak tertekan tanpa sengaja.
                pesanan.tindakan.filter { it.pekerjaanId == null && !it.butuhAlasan }.forEach { t ->
                    TombolTindakan(t, tindakanBerjalan, onPilihTindakan)
                }
                JudulBagian(stringResource(R.string.pesanan_pekerjaan))
                pesanan.pekerjaan.forEach { p ->
                    KartuPekerjaan(
                        pekerjaan = p,
                        tindakan = pesanan.tindakan.filter { it.pekerjaanId == p.id },
                        tindakanBerjalan = tindakanBerjalan,
                        onPilihTindakan = onPilihTindakan
                    )
                }
                pesanan.pembayaran?.let { KartuPembayaran(it) }
                // Pintu masuk pembayaran (TASK-041) hanya untuk peran dengan hak BYR; graf menentukan callback-nya.
                if (pesanan.pembayaran != null && onKelolaPembayaran != null) {
                    TombolKedua(
                        teks = stringResource(R.string.pesanan_kelola_pembayaran),
                        onKlik = onKelolaPembayaran,
                        modifier = Modifier.fillMaxWidth()
                    )
                }
                KartuGarisWaktu(pesanan)
                KartuCatatan(pesanan.catatan, draf)
            }
        }
        // Menempel di bawah agar aksi pesanan selalu terjangkau tanpa menggulir ke dasar detail yang panjang.
        HorizontalDivider()
        TombolKedua(
            teks = stringResource(R.string.pesanan_aksi),
            onKlik = onBukaAksi,
            modifier =
            Modifier
                .widthIn(max = LEBAR_ISI_MAKS)
                .fillMaxWidth()
                .padding(horizontal = TokenDad.Jarak.j4, vertical = TokenDad.Jarak.j2)
                .align(Alignment.CenterHorizontally)
        )
    }
}

@Composable
private fun LembarAksi(
    pesanan: DetailPesanan,
    onUbahCatatan: () -> Unit,
    onPerubahanOrder: (() -> Unit)?,
    onPilihTindakan: (TindakanPesanan) -> Unit,
    onTutup: () -> Unit
) {
    val tindakanPesanan = pesanan.tindakan.filter { it.pekerjaanId == null && it.butuhAlasan }
    LembarBawahDad(judul = stringResource(R.string.pesanan_aksi), onTutup = onTutup) {
        AksiLembar {
            if (pesanan.bolehUbahCatatan) {
                TombolTeks(teks = stringResource(R.string.pesanan_ubah_catatan), onKlik = onUbahCatatan)
            }
            // Perubahan order (TASK-043b-2) punya layar sendiri; tombol di sana ditentukan server per peran.
            onPerubahanOrder?.let { TombolTeks(teks = stringResource(R.string.ubah_buka), onKlik = it) }
            tindakanPesanan.forEach { t -> TombolTindakan(t, null, onPilihTindakan) }
            if (!pesanan.bolehUbahCatatan && onPerubahanOrder == null && tindakanPesanan.isEmpty()) {
                Text(stringResource(R.string.pesanan_tidak_ada_aksi), style = MaterialTheme.typography.bodyMedium)
            }
        }
    }
}

@Composable
private fun AksiLembar(isi: @Composable ColumnScope.() -> Unit) {
    Column(
        modifier = Modifier.fillMaxWidth().padding(horizontal = TokenDad.Jarak.j4),
        verticalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j2),
        content = isi
    )
}

@Composable
private fun DialogTindakan(
    tindakan: TindakanPesanan,
    memuat: Boolean,
    onJalankan: (alasan: String?) -> Unit,
    onTutup: () -> Unit
) {
    val judul = stringResource(R.string.pesanan_konfirmasi_judul, tindakan.label)
    if (tindakan.butuhAlasan) {
        DialogBerbahaya(
            judul = judul,
            isi = stringResource(R.string.pesanan_alasan_isi),
            teksKonfirmasi = tindakan.label,
            onKonfirmasi = { alasan -> onJalankan(alasan) },
            onTutup = onTutup,
            memuat = memuat
        )
    } else {
        DialogKonfirmasi(
            judul = judul,
            isi = stringResource(R.string.pesanan_konfirmasi_isi),
            teksKonfirmasi = stringResource(R.string.pesanan_konfirmasi_ya),
            onKonfirmasi = { onJalankan(null) },
            onTutup = onTutup,
            memuat = memuat
        )
    }
}
