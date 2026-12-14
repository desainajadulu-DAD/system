package id.desainajadulu.fitur.pembayaran.layar

import androidx.activity.compose.BackHandler
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.text.input.clearText
import androidx.compose.foundation.text.input.rememberTextFieldState
import androidx.compose.foundation.verticalScroll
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
import androidx.compose.ui.text.font.FontWeight
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewmodel.compose.viewModel
import androidx.lifecycle.viewmodel.initializer
import androidx.lifecycle.viewmodel.viewModelFactory
import id.desainajadulu.core.data.pembayaran.DetailRefund
import id.desainajadulu.core.data.pembayaran.FakePembayaranRepository
import id.desainajadulu.core.data.pembayaran.KeuanganPesanan
import id.desainajadulu.core.data.pembayaran.PembayaranRepository
import id.desainajadulu.core.desain.TokenDad
import id.desainajadulu.core.desain.komponen.BilahAtas
import id.desainajadulu.core.desain.komponen.DialogBuangPerubahan
import id.desainajadulu.core.desain.komponen.FormatRupiah
import id.desainajadulu.core.desain.komponen.KartuDad
import id.desainajadulu.core.desain.komponen.KerangkaMemuat
import id.desainajadulu.core.desain.komponen.KolomRupiah
import id.desainajadulu.core.desain.komponen.KolomTeks
import id.desainajadulu.core.desain.komponen.LayarGalat
import id.desainajadulu.core.desain.komponen.LayarKosong
import id.desainajadulu.core.desain.komponen.TombolUtama
import id.desainajadulu.fitur.pembayaran.R
import id.desainajadulu.fitur.pembayaran.model.AturanPembayaran
import id.desainajadulu.fitur.pembayaran.model.GalatCatat
import id.desainajadulu.fitur.pembayaran.model.GalatRefund
import id.desainajadulu.fitur.pembayaran.model.namaStatusRefund
import id.desainajadulu.fitur.pembayaran.model.tanggalBayar
import id.desainajadulu.fitur.pembayaran.model.ukuranBerkas
import id.desainajadulu.fitur.pembayaran.model.waktuBayar
import id.desainajadulu.fitur.pembayaran.model.warnaStatusRefund

const val TAG_AJUKAN_REFUND = "ajukan_refund"
const val TAG_DETAIL_REFUND = "detail_refund"
private const val KODE_CATAT_TRANSFER = "CATAT_TRANSFER"

/**
 * Formulir ajukan refund (TASK-041, BYR-10). Nominal dibatasi dana bersih yang belum diajukan refund; pengajuan masuk
 * persetujuan Pembatalan dan refund dan tidak mengubah dana sebelum disetujui dan ditransfer.
 */
@Composable
fun LayarAjukanRefund(
    idPesanan: String,
    onKeluar: () -> Unit,
    onSelesai: (idRefund: String) -> Unit,
    onPesan: (teks: String, berhasil: Boolean) -> Unit,
    onAdaPerubahan: (Boolean) -> Unit = {},
    repositori: PembayaranRepository? = null,
    model: AjukanRefundViewModel = viewModel(
        key = "ajukan-refund-$idPesanan",
        factory = viewModelFactory { initializer { AjukanRefundViewModel(repositori ?: FakePembayaranRepository(), idPesanan) } }
    )
) {
    val keadaan by model.keadaan.collectAsStateWithLifecycle()
    var dialogBuang by rememberSaveable { mutableStateOf(false) }
    val adaIsian = keadaan.adaIsian && keadaan.selesaiId == null
    BackHandler(enabled = adaIsian) { dialogBuang = true }
    LaunchedEffect(adaIsian) { onAdaPerubahan(adaIsian) }
    LaunchedEffect(keadaan.selesaiId) { keadaan.selesaiId?.let(onSelesai) }
    EfekPesan(keadaan.gagal, onPesan, onSelesai = model::pesanDitampilkan)

    Column(Modifier.fillMaxSize()) {
        BilahAtas(judul = stringResource(R.string.refund_ajukan), onKembali = { if (adaIsian) dialogBuang = true else onKeluar() })
        val k = keadaan.keuangan
        when {
            k != null -> IsiAjukan(keadaan, k, model)
            keadaan.memuat -> KerangkaMemuat(Modifier.padding(TokenDad.Jarak.j4))
            else -> LayarGalat(keterangan = stringResource(R.string.bayar_galat_muat), onCobaLagi = model::muat)
        }
    }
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
private fun IsiAjukan(keadaan: KeadaanAjukanRefund, k: KeuanganPesanan, model: AjukanRefundViewModel) {
    val alasan = rememberTextFieldState(keadaan.alasan)
    LaunchedEffect(Unit) { snapshotFlow { alasan.text.toString() }.collect(model::ubahAlasan) }
    val galat = keadaan.galat.takeIf { keadaan.tampilkanGalat }
    val aktif = !keadaan.mengirim
    Column(Modifier.fillMaxSize()) {
        if (k.demo) LabelDemo()
        Column(
            Modifier.weight(1f).fillMaxWidth().verticalScroll(rememberScrollState()).testTag(TAG_AJUKAN_REFUND),
            horizontalAlignment = Alignment.CenterHorizontally
        ) {
            Column(
                Modifier.widthIn(max = LEBAR_ISI_MAKS).fillMaxWidth().padding(TokenDad.Jarak.j4),
                verticalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j4)
            ) {
                KartuDad(Modifier.fillMaxWidth()) {
                    BarisNilai(stringResource(R.string.bayar_terverifikasi), FormatRupiah.teks(k.terverifikasiRp))
                    BarisNilai(stringResource(R.string.bayar_direfund), FormatRupiah.teks(k.direfundRp))
                    BarisNilai(stringResource(R.string.refund_batas), FormatRupiah.teks(k.batasRefundRp), penting = true)
                }
                KolomRupiah(
                    nilai = keadaan.nominalRp,
                    onNilaiBerubah = model::ubahNominal,
                    label = stringResource(R.string.refund_nominal),
                    petunjuk = stringResource(R.string.refund_nominal_petunjuk, FormatRupiah.teks(k.batasRefundRp)),
                    pesanGalat = galat?.takeIf { it != GalatRefund.ALASAN_PENDEK }?.let { stringResource(it.pesan) },
                    aktif = aktif
                )
                KolomTeks(
                    status = alasan,
                    label = stringResource(R.string.refund_alasan),
                    petunjuk = stringResource(R.string.bayar_alasan_petunjuk, AturanPembayaran.PANJANG_ALASAN),
                    pesanGalat = galat?.takeIf { it == GalatRefund.ALASAN_PENDEK }?.let {
                        stringResource(it.pesan, AturanPembayaran.PANJANG_ALASAN)
                    },
                    aktif = aktif
                )
                Text(
                    stringResource(R.string.refund_keterangan),
                    style = MaterialTheme.typography.bodySmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant
                )
            }
        }
        TombolUtama(
            teks = stringResource(R.string.refund_kirim),
            onKlik = model::kirim,
            memuat = keadaan.mengirim,
            modifier =
            Modifier
                .widthIn(max = LEBAR_ISI_MAKS)
                .fillMaxWidth()
                .padding(horizontal = TokenDad.Jarak.j4, vertical = TokenDad.Jarak.j2)
                .align(Alignment.CenterHorizontally)
        )
    }
}

/** Rincian refund dan formulir catat transfer refund (Stitch layar 5). */
@Composable
fun LayarDetailRefund(
    idRefund: String,
    onKembali: () -> Unit,
    onPesan: (teks: String, berhasil: Boolean) -> Unit,
    repositori: PembayaranRepository? = null,
    unggah: UnggahBukti? = null,
    model: DetailRefundViewModel = viewModel(
        key = "refund-$idRefund",
        factory = viewModelFactory {
            initializer { DetailRefundViewModel(repositori ?: FakePembayaranRepository(), idRefund, unggah) }
        }
    )
) {
    val keadaan by model.keadaan.collectAsStateWithLifecycle()
    EfekPesan(keadaan.pesan, onPesan, onSelesai = model::pesanDitampilkan)
    Column(Modifier.fillMaxSize()) {
        BilahAtas(judul = stringResource(R.string.refund_detail_judul), onKembali = onKembali)
        val r = keadaan.refund
        when {
            r != null -> IsiDetailRefund(r, keadaan, model)
            keadaan.memuat -> KerangkaMemuat(Modifier.padding(TokenDad.Jarak.j4))
            keadaan.kodeGalat == KODE_TIDAK_DITEMUKAN -> LayarKosong(
                judul = stringResource(R.string.refund_tidak_ditemukan),
                keterangan = keadaan.pesanGalat.orEmpty()
            )
            else -> LayarGalat(keterangan = keadaan.pesanGalat ?: stringResource(R.string.bayar_galat_muat), onCobaLagi = model::muat)
        }
    }
}

@Composable
private fun IsiDetailRefund(d: DetailRefund, keadaan: KeadaanDetailRefund, model: DetailRefundViewModel) {
    val r = d.refund
    Column(Modifier.fillMaxSize()) {
        if (r.demo) LabelDemo()
        Column(
            Modifier.weight(1f).fillMaxWidth().verticalScroll(rememberScrollState()).testTag(TAG_DETAIL_REFUND),
            horizontalAlignment = Alignment.CenterHorizontally
        ) {
            Column(
                Modifier.widthIn(max = LEBAR_ISI_MAKS).fillMaxWidth().padding(TokenDad.Jarak.j4),
                verticalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j3)
            ) {
                KartuDad(Modifier.fillMaxWidth()) {
                    Text(
                        stringResource(R.string.bayar_pesanan_pelanggan, d.pesanan.nomor, d.pesanan.pelanggan.nama),
                        style = MaterialTheme.typography.labelLarge
                    )
                    Text(
                        FormatRupiah.teks(r.nominalDisetujuiRp ?: r.nominalUsulanRp),
                        style = MaterialTheme.typography.headlineMedium,
                        fontWeight = FontWeight.Bold
                    )
                    ChipBayar(namaStatusRefund(r.status), warnaStatusRefund(r.status))
                }
                KartuDad(Modifier.fillMaxWidth()) {
                    JudulBagian(stringResource(R.string.bayar_rincian))
                    BarisNilai(stringResource(R.string.refund_usulan), FormatRupiah.teks(r.nominalUsulanRp))
                    r.nominalDisetujuiRp?.let { BarisNilai(stringResource(R.string.refund_disetujui), FormatRupiah.teks(it)) }
                    BarisNilai(stringResource(R.string.bayar_alasan), r.alasan)
                    BarisNilai(stringResource(R.string.refund_diajukan_oleh), "${r.diajukanOleh.nama} · ${waktuBayar(r.diajukanPada)}")
                    d.alasanDitolak?.let { BarisNilai(stringResource(R.string.bayar_alasan_tolak), it) }
                }
                d.transfer?.let { t ->
                    KartuDad(Modifier.fillMaxWidth()) {
                        JudulBagian(stringResource(R.string.refund_transfer_judul))
                        BarisNilai(stringResource(R.string.refund_tanggal_transfer), tanggalBayar(t.tanggalTransfer))
                        BarisNilai(stringResource(R.string.bayar_dicatat_oleh), "${t.oleh.nama} · ${waktuBayar(t.pada)}")
                        t.catatan?.let { BarisNilai(stringResource(R.string.bayar_catatan), it) }
                        d.bukti.forEachIndexed { i, b ->
                            BarisNilai(stringResource(R.string.bayar_foto_ke, i + 1), "${ukuranBerkas(b.ukuranByte)} · ${waktuBayar(b.diunggahPada)}")
                        }
                    }
                }
                KartuBuktiTertunda(keadaan.buktiTertunda, onBuang = model::buangTertunda)
                d.tindakan.firstOrNull { it.kode == KODE_CATAT_TRANSFER }?.let { t ->
                    if (t.boleh) {
                        FormulirTransfer(keadaan, t.label, model)
                    } else {
                        Text(t.alasanTidakBoleh.orEmpty(), style = MaterialTheme.typography.bodyMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
                    }
                }
            }
        }
    }
}

@Composable
private fun FormulirTransfer(keadaan: KeadaanDetailRefund, label: String, model: DetailRefundViewModel) {
    val catatan = rememberTextFieldState(keadaan.catatan)
    LaunchedEffect(Unit) { snapshotFlow { catatan.text.toString() }.collect(model::ubahCatatan) }
    LaunchedEffect(keadaan.catatan) { if (keadaan.catatan.isEmpty() && catatan.text.isNotEmpty()) catatan.clearText() }
    val galat = keadaan.galat.takeIf { keadaan.tampilkanGalat }
    val aktif = !keadaan.mengirim
    KartuDad(Modifier.fillMaxWidth()) {
        JudulBagian(label)
        KolomTanggal(
            label = stringResource(R.string.refund_tanggal_transfer),
            tanggal = keadaan.tanggalTransfer,
            hariIni = keadaan.hariIni,
            onPilih = model::ubahTanggal,
            pesanGalat = galat?.takeIf { it == GalatCatat.TANGGAL_MASA_DEPAN }?.let { stringResource(it.pesan) },
            aktif = aktif
        )
        PemilihFotoBukti(
            foto = keadaan.foto,
            onTambah = model::tambahFoto,
            onHapus = model::hapusFoto,
            pesanGalat = galat?.takeIf { it != GalatCatat.TANGGAL_MASA_DEPAN }?.let {
                stringResource(it.pesan, AturanPembayaran.FOTO_MAKSIMAL)
            },
            aktif = aktif
        )
        KolomTeks(status = catatan, label = stringResource(R.string.bayar_catatan), aktif = aktif)
        Row(Modifier.fillMaxWidth()) {
            TombolUtama(teks = label, onKlik = model::catatTransfer, memuat = keadaan.mengirim, modifier = Modifier.fillMaxWidth())
        }
    }
}
