package id.desainajadulu.fitur.pesanan.layar

import androidx.activity.compose.BackHandler
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ColumnScope
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.text.input.rememberTextFieldState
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
import androidx.compose.runtime.snapshotFlow
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewmodel.compose.viewModel
import androidx.lifecycle.viewmodel.initializer
import androidx.lifecycle.viewmodel.viewModelFactory
import id.desainajadulu.core.data.pesanan.FakePembatalanPesananRepository
import id.desainajadulu.core.data.pesanan.LangkahPembatalan
import id.desainajadulu.core.data.pesanan.PembatalanPesananRepository
import id.desainajadulu.core.data.pesanan.ResponsPembatalan
import id.desainajadulu.core.desain.TokenDad
import id.desainajadulu.core.desain.komponen.BilahAtas
import id.desainajadulu.core.desain.komponen.DialogBuangPerubahan
import id.desainajadulu.core.desain.komponen.DialogKonfirmasi
import id.desainajadulu.core.desain.komponen.FormatRupiah
import id.desainajadulu.core.desain.komponen.KartuDad
import id.desainajadulu.core.desain.komponen.KerangkaMemuat
import id.desainajadulu.core.desain.komponen.KolomRupiah
import id.desainajadulu.core.desain.komponen.KolomTeks
import id.desainajadulu.core.desain.komponen.LayarGalat
import id.desainajadulu.core.desain.komponen.LayarKosong
import id.desainajadulu.core.desain.komponen.TombolBahaya
import id.desainajadulu.fitur.pesanan.R

const val TAG_PEMBATALAN_PESANAN = "pembatalan_pesanan"
private const val KODE_TIDAK_DITEMUKAN = "TIDAK_DITEMUKAN"
private val LEBAR_ISI_MAKS = 720.dp

/**
 * Batalkan pesanan (TASK-043a; PSN-07, U13; Stitch `docs/desain/stitch/TASK-043a`). Menampilkan yang sudah berjalan
 * dan DP yang tidak dikembalikan, lalu langkah berikutnya dari server: ajukan, menunggu Owner, jalankan, atau alasan
 * tidak bisa dibatalkan. [onBerubah] dipanggil setelah pengajuan atau pembatalan berhasil agar detail dimuat ulang.
 */
@Composable
fun LayarPembatalanPesanan(
    idPesanan: String,
    onKeluar: () -> Unit,
    onBerubah: () -> Unit,
    onPesan: (teks: String, berhasil: Boolean) -> Unit,
    onAdaPerubahan: (Boolean) -> Unit = {},
    repositori: PembatalanPesananRepository? = null,
    model: PembatalanPesananViewModel = viewModel(
        key = "pembatalan-$idPesanan",
        factory = viewModelFactory {
            initializer { PembatalanPesananViewModel(repositori ?: FakePembatalanPesananRepository(), idPesanan) }
        }
    )
) {
    val keadaan by model.keadaan.collectAsStateWithLifecycle()
    var dialogBuang by rememberSaveable { mutableStateOf(false) }
    val adaIsian = keadaan.adaIsian && keadaan.data?.langkah == LangkahPembatalan.AJUKAN
    BackHandler(enabled = adaIsian) { dialogBuang = true }
    LaunchedEffect(adaIsian) { onAdaPerubahan(adaIsian) }
    EfekPembatalan(keadaan, onBerubah, onPesan, model::pesanDitampilkan)

    Column(Modifier.fillMaxSize()) {
        BilahAtas(judul = stringResource(R.string.batal_judul), onKembali = {
            if (adaIsian) dialogBuang = true else onKeluar()
        })
        val data = keadaan.data
        when {
            data != null -> IsiPembatalan(data, keadaan, model)
            keadaan.memuat -> KerangkaMemuat(Modifier.padding(TokenDad.Jarak.j4))
            keadaan.kodeGalatMuat == KODE_TIDAK_DITEMUKAN -> LayarKosong(
                judul = stringResource(R.string.pesanan_tidak_ditemukan),
                keterangan = keadaan.pesanGalatMuat.orEmpty()
            )
            else -> LayarGalat(
                keterangan = keadaan.pesanGalatMuat ?: stringResource(R.string.pesanan_galat_muat),
                onCobaLagi = model::muat
            )
        }
    }
    DialogPembatalan(keadaan, model)
    if (dialogBuang) {
        DialogBuangPerubahan(
            onSimpanDraf = null,
            onBuang = {
                dialogBuang = false
                onKeluar()
            },
            onBatal = { dialogBuang = false }
        )
    }
}

@Composable
private fun EfekPembatalan(
    keadaan: KeadaanPembatalan,
    onBerubah: () -> Unit,
    onPesan: (String, Boolean) -> Unit,
    onSelesai: () -> Unit
) {
    val nomor = keadaan.data?.pesanan?.nomor.orEmpty()
    val teksDiajukan = stringResource(R.string.batal_pesan_diajukan, nomor)
    val teksDibatalkan = stringResource(R.string.batal_pesan_dibatalkan, nomor)
    val teksGagal = stringResource(R.string.pesanan_galat_tindakan)
    LaunchedEffect(keadaan.pesan) {
        when (val p = keadaan.pesan) {
            PesanPembatalan.Diajukan -> {
                onBerubah()
                onPesan(teksDiajukan, true)
            }
            PesanPembatalan.Dibatalkan -> {
                onBerubah()
                onPesan(teksDibatalkan, true)
            }
            is PesanPembatalan.Gagal -> onPesan(p.pesan ?: teksGagal, false)
            null -> return@LaunchedEffect
        }
        onSelesai()
    }
}

@Composable
private fun IsiPembatalan(data: ResponsPembatalan, keadaan: KeadaanPembatalan, model: PembatalanPesananViewModel) {
    val tombol: (@Composable () -> Unit)? = when (data.langkah) {
        LangkahPembatalan.AJUKAN -> {
            {
                TombolBahaya(
                    teks = stringResource(
                        if (data.butuhPersetujuan) R.string.batal_ajukan else R.string.batal_langsung
                    ),
                    onKlik = model::mintaAjukan,
                    memuat = keadaan.mengirim,
                    modifier = Modifier.fillMaxWidth()
                )
            }
        }
        LangkahPembatalan.JALANKAN -> {
            {
                TombolBahaya(
                    teks = stringResource(R.string.batal_jalankan),
                    onKlik = model::mintaJalankan,
                    memuat = keadaan.mengirim,
                    modifier = Modifier.fillMaxWidth()
                )
            }
        }
        else -> null
    }
    KerangkaPembatalan(data.demo, tombol) {
        KartuKepalaPembatalan(data)
        KartuSudahBerjalan(data)
        when (data.langkah) {
            LangkahPembatalan.AJUKAN -> FormulirPembatalan(data, keadaan, model)
            else -> KeteranganLangkah(data)
        }
        data.terakhir?.let { KartuPengajuan(it) }
    }
}

@Composable
private fun KerangkaPembatalan(
    demo: Boolean,
    tombol: (@Composable () -> Unit)?,
    isi: @Composable ColumnScope.() -> Unit
) {
    Column(Modifier.fillMaxSize()) {
        if (demo) LabelDemo()
        Column(
            Modifier.weight(1f).fillMaxWidth().verticalScroll(rememberScrollState()).testTag(TAG_PEMBATALAN_PESANAN),
            horizontalAlignment = Alignment.CenterHorizontally
        ) {
            Column(
                Modifier.widthIn(max = LEBAR_ISI_MAKS).fillMaxWidth().padding(TokenDad.Jarak.j4),
                verticalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j3),
                content = isi
            )
        }
        if (tombol != null) {
            HorizontalDivider()
            Row(
                Modifier
                    .widthIn(max = LEBAR_ISI_MAKS)
                    .fillMaxWidth()
                    .padding(horizontal = TokenDad.Jarak.j4, vertical = TokenDad.Jarak.j2)
                    .align(Alignment.CenterHorizontally)
            ) { tombol() }
        }
    }
}

@Composable
private fun KartuKepalaPembatalan(data: ResponsPembatalan) {
    KartuDad(Modifier.fillMaxWidth()) {
        Text(
            stringResource(R.string.batal_pesanan_pelanggan, data.pesanan.nomor, data.pesanan.pelanggan.nama),
            style = MaterialTheme.typography.labelLarge
        )
        Text(data.pesanan.judul, style = MaterialTheme.typography.titleMedium)
        ChipStatusKode(data.pesanan.status)
    }
}

@Composable
private fun FormulirPembatalan(data: ResponsPembatalan, keadaan: KeadaanPembatalan, model: PembatalanPesananViewModel) {
    val alasan = rememberTextFieldState(keadaan.alasan)
    val catatan = rememberTextFieldState(keadaan.catatan)
    LaunchedEffect(Unit) { snapshotFlow { alasan.text.toString() }.collect(model::ubahAlasan) }
    LaunchedEffect(Unit) { snapshotFlow { catatan.text.toString() }.collect(model::ubahCatatan) }
    val aktif = !keadaan.mengirim
    val galat = keadaan.galat
    KartuDad(Modifier.fillMaxWidth()) {
        JudulBagian(stringResource(R.string.batal_formulir))
        KolomTeks(
            status = alasan,
            label = stringResource(R.string.batal_alasan),
            petunjuk = stringResource(R.string.batal_alasan_petunjuk, AturanPembatalan.ALASAN_MIN),
            pesanGalat = when (galat) {
                GalatPembatalan.ALASAN_PENDEK -> stringResource(
                    R.string.batal_galat_alasan_pendek,
                    AturanPembatalan.ALASAN_MIN
                )
                GalatPembatalan.ALASAN_PANJANG -> stringResource(
                    R.string.batal_galat_terlalu_panjang,
                    AturanPembatalan.TEKS_MAKS
                )
                else -> null
            },
            aktif = aktif,
            satuBaris = false
        )
        KolomRupiah(
            nilai = keadaan.biayaRp,
            onNilaiBerubah = model::ubahBiaya,
            label = stringResource(R.string.batal_biaya),
            petunjuk = stringResource(R.string.batal_biaya_petunjuk),
            aktif = aktif
        )
        KolomTeks(
            status = catatan,
            label = stringResource(R.string.batal_catatan_biaya),
            pesanGalat = if (galat == GalatPembatalan.CATATAN_PANJANG) {
                stringResource(R.string.batal_galat_terlalu_panjang, AturanPembatalan.TEKS_MAKS)
            } else {
                null
            },
            aktif = aktif,
            satuBaris = false
        )
        TeksSamar(
            stringResource(if (data.butuhPersetujuan) R.string.batal_ket_persetujuan else R.string.batal_ket_owner)
        )
    }
}

@Composable
private fun KeteranganLangkah(data: ResponsPembatalan) {
    val nomorApv = data.terakhir?.persetujuan?.nomor.orEmpty()
    val teks = when (data.langkah) {
        LangkahPembatalan.MENUNGGU_PERSETUJUAN -> stringResource(R.string.batal_ket_menunggu, nomorApv)
        LangkahPembatalan.JALANKAN -> stringResource(R.string.batal_ket_jalankan, nomorApv)
        LangkahPembatalan.SUDAH_DIBATALKAN -> if (data.ringkasan.kelebihanDpRp > 0) {
            stringResource(R.string.batal_ket_selesai_kelebihan, FormatRupiah.teks(data.ringkasan.kelebihanDpRp))
        } else {
            stringResource(R.string.batal_ket_selesai)
        }
        else -> data.alasanTidakBoleh.orEmpty()
    }
    KartuDad(Modifier.fillMaxWidth()) {
        Text(teks, style = MaterialTheme.typography.bodyMedium)
    }
}

@Composable
private fun DialogPembatalan(keadaan: KeadaanPembatalan, model: PembatalanPesananViewModel) {
    val data = keadaan.data ?: return
    val jenis = keadaan.konfirmasi ?: return
    val dp = FormatRupiah.teks(data.ringkasan.dpTidakDikembalikanRp)
    val langsung = !data.butuhPersetujuan
    val (judul, isi, label) = when (jenis) {
        KonfirmasiPembatalan.AJUKAN -> Triple(
            stringResource(
                if (langsung) R.string.batal_dialog_langsung else R.string.batal_dialog_ajukan,
                data.pesanan.nomor
            ),
            stringResource(if (langsung) R.string.batal_dialog_isi_langsung else R.string.batal_dialog_isi_ajukan, dp),
            stringResource(if (langsung) R.string.batal_langsung else R.string.batal_ajukan)
        )
        KonfirmasiPembatalan.JALANKAN -> Triple(
            stringResource(R.string.batal_dialog_jalankan, data.pesanan.nomor),
            stringResource(R.string.batal_dialog_isi_langsung, dp),
            stringResource(R.string.batal_jalankan)
        )
    }
    DialogKonfirmasi(
        judul = judul,
        isi = isi,
        teksKonfirmasi = label,
        onKonfirmasi = model::konfirmasi,
        onTutup = model::tutupKonfirmasi,
        memuat = keadaan.mengirim,
        teksBatal = stringResource(R.string.batal_kembali)
    )
}
