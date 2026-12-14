package id.desainajadulu.fitur.pembayaran.layar

import androidx.activity.compose.BackHandler
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.selection.selectable
import androidx.compose.foundation.selection.selectableGroup
import androidx.compose.foundation.text.input.rememberTextFieldState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.FilterChip
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.RadioButton
import androidx.compose.material3.SuggestionChip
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
import androidx.compose.ui.semantics.Role
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewmodel.compose.viewModel
import androidx.lifecycle.viewmodel.initializer
import androidx.lifecycle.viewmodel.viewModelFactory
import id.desainajadulu.core.data.pembayaran.FakePembayaranRepository
import id.desainajadulu.core.data.pembayaran.KeuanganPesanan
import id.desainajadulu.core.data.pembayaran.MetodeBayar
import id.desainajadulu.core.data.pembayaran.PembayaranRepository
import id.desainajadulu.core.desain.TokenDad
import id.desainajadulu.core.desain.komponen.BilahAtas
import id.desainajadulu.core.desain.komponen.DialogBuangPerubahan
import id.desainajadulu.core.desain.komponen.FormatRupiah
import id.desainajadulu.core.desain.komponen.KerangkaMemuat
import id.desainajadulu.core.desain.komponen.KolomRupiah
import id.desainajadulu.core.desain.komponen.KolomTeks
import id.desainajadulu.core.desain.komponen.LayarGalat
import id.desainajadulu.core.desain.komponen.TombolUtama
import id.desainajadulu.fitur.pembayaran.R
import id.desainajadulu.fitur.pembayaran.model.AturanPembayaran
import id.desainajadulu.fitur.pembayaran.model.GalatCatat
import id.desainajadulu.fitur.pembayaran.model.namaMetode

const val TAG_CATAT_PEMBAYARAN = "catat_pembayaran"

/**
 * Formulir catat pembayaran (TASK-041, BYR-03; Stitch layar 2). Metode yang belum diatur Owner tampil nonaktif
 * beserta alasannya dari server. Bila ada isian yang belum disimpan, tombol kembali membuka dialog "Buang perubahan?".
 */
@Composable
fun LayarCatatPembayaran(
    idPesanan: String,
    onKeluar: () -> Unit,
    onSelesai: (HasilCatat) -> Unit,
    onPesan: (teks: String, berhasil: Boolean) -> Unit,
    onAdaPerubahan: (Boolean) -> Unit = {},
    repositori: PembayaranRepository? = null,
    unggah: UnggahBukti? = null,
    model: CatatPembayaranViewModel = viewModel(
        key = "catat-$idPesanan",
        factory = viewModelFactory {
            initializer { CatatPembayaranViewModel(repositori ?: FakePembayaranRepository(), idPesanan, unggah) }
        }
    )
) {
    val keadaan by model.keadaan.collectAsStateWithLifecycle()
    var dialogBuang by rememberSaveable { mutableStateOf(false) }
    val adaIsian = keadaan.formulir.adaIsian && keadaan.selesai == null
    val kembali = { if (adaIsian) dialogBuang = true else onKeluar() }
    BackHandler(enabled = adaIsian) { dialogBuang = true }
    LaunchedEffect(adaIsian) { onAdaPerubahan(adaIsian) }
    LaunchedEffect(keadaan.selesai) { keadaan.selesai?.let(onSelesai) }
    val teksGagal = stringResource(R.string.bayar_galat_simpan)
    LaunchedEffect(keadaan.gagal) {
        keadaan.gagal?.let {
            onPesan(it.pesan ?: teksGagal, false)
            model.pesanDitampilkan()
        }
    }

    Column(Modifier.fillMaxSize()) {
        BilahAtas(judul = stringResource(R.string.bayar_catat_judul), onKembali = kembali)
        val k = keadaan.keuangan
        when {
            k != null -> IsiFormulir(keadaan, k, model)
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
private fun IsiFormulir(keadaan: KeadaanCatat, k: KeuanganPesanan, model: CatatPembayaranViewModel) {
    val f = keadaan.formulir
    val galat = keadaan.galat.takeIf { keadaan.tampilkanGalat }
    val aktif = !keadaan.mengirim
    val namaPengirim = rememberTextFieldState(f.namaPengirim)
    val catatan = rememberTextFieldState(f.catatan)
    LaunchedEffect(Unit) { snapshotFlow { namaPengirim.text.toString() }.collect(model::ubahNamaPengirim) }
    LaunchedEffect(Unit) { snapshotFlow { catatan.text.toString() }.collect(model::ubahCatatan) }

    Column(Modifier.fillMaxSize()) {
        if (k.demo) LabelDemo()
        Column(
            Modifier.weight(1f).fillMaxWidth().verticalScroll(rememberScrollState()).testTag(TAG_CATAT_PEMBAYARAN),
            horizontalAlignment = Alignment.CenterHorizontally
        ) {
            Column(
                Modifier.widthIn(max = LEBAR_ISI_MAKS).fillMaxWidth().padding(TokenDad.Jarak.j4),
                verticalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j4)
            ) {
                Text(
                    stringResource(R.string.bayar_catat_untuk, k.pesanan.nomor, FormatRupiah.teks(k.sisaRp)),
                    style = MaterialTheme.typography.bodyMedium,
                    color = MaterialTheme.colorScheme.onSurfaceVariant
                )
                PilihMetode(k, f.metode, aktif, model::pilihMetode, galat.pesanUntuk(GalatCatat.METODE_KOSONG, GalatCatat.METODE_TIDAK_TERSEDIA))
                KolomRupiah(
                    nilai = f.nominalRp,
                    onNilaiBerubah = model::ubahNominal,
                    label = stringResource(R.string.bayar_nominal),
                    pesanGalat = galat.pesanUntuk(GalatCatat.NOMINAL_KOSONG),
                    aktif = aktif
                )
                NominalCepat(k, aktif, model::ubahNominal)
                KolomTanggal(
                    label = stringResource(R.string.bayar_tanggal),
                    tanggal = f.tanggalBayar,
                    hariIni = keadaan.hariIni,
                    onPilih = model::ubahTanggal,
                    pesanGalat = galat.pesanUntuk(GalatCatat.TANGGAL_MASA_DEPAN),
                    aktif = aktif
                )
                if (f.metode != null && f.metode != MetodeBayar.TUNAI) {
                    PilihRekening(k, f.rekeningTujuanId, aktif, model::pilihRekening, galat.pesanUntuk(GalatCatat.REKENING_KOSONG))
                    KolomTeks(
                        status = namaPengirim,
                        label = stringResource(R.string.bayar_nama_pengirim),
                        petunjuk = stringResource(R.string.bayar_nama_pengirim_petunjuk),
                        aktif = aktif
                    )
                    PemilihFotoBukti(
                        foto = f.foto,
                        onTambah = model::tambahFoto,
                        onHapus = model::hapusFoto,
                        pesanGalat = galat.pesanUntuk(GalatCatat.FOTO_KOSONG, GalatCatat.FOTO_TERLALU_BANYAK),
                        aktif = aktif
                    )
                }
                KolomTeks(status = catatan, label = stringResource(R.string.bayar_catatan), aktif = aktif)
                Text(
                    stringResource(R.string.bayar_catat_keterangan),
                    style = MaterialTheme.typography.bodySmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant
                )
            }
        }
        TombolUtama(
            teks = stringResource(R.string.bayar_simpan),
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

@Composable
private fun GalatCatat?.pesanUntuk(vararg jenis: GalatCatat): String? = this?.takeIf { it in jenis }?.let {
    if (it == GalatCatat.FOTO_TERLALU_BANYAK) {
        stringResource(it.pesan, AturanPembayaran.FOTO_MAKSIMAL)
    } else {
        stringResource(it.pesan)
    }
}

@Composable
private fun PilihMetode(k: KeuanganPesanan, dipilih: String?, aktif: Boolean, onPilih: (String) -> Unit, pesanGalat: String?) {
    Column(verticalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j1)) {
        Text(stringResource(R.string.bayar_metode), style = MaterialTheme.typography.labelLarge)
        Row(horizontalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j2)) {
            k.metode.forEach { m ->
                FilterChip(
                    selected = m.kode == dipilih,
                    onClick = { onPilih(m.kode) },
                    label = { Text(stringResource(namaMetode(m.kode))) },
                    enabled = aktif && m.tersedia,
                    modifier = Modifier.heightIn(min = TokenDad.Jarak.areaSentuhMinimal)
                )
            }
        }
        k.metode.filter { !it.tersedia }.forEach { m ->
            Text(
                stringResource(R.string.bayar_metode_alasan, stringResource(namaMetode(m.kode)), m.alasanTidakTersedia.orEmpty()),
                style = MaterialTheme.typography.bodySmall,
                color = MaterialTheme.colorScheme.onSurfaceVariant
            )
        }
        if (pesanGalat != null) Text(pesanGalat, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.error)
    }
}

@Composable
private fun NominalCepat(k: KeuanganPesanan, aktif: Boolean, onPilih: (Long) -> Unit) {
    val pilihan = AturanPembayaran.nominalCepat(k)
    if (pilihan.isEmpty()) return
    FlowRow(horizontalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j2)) {
        pilihan.forEach { (label, nilai) ->
            SuggestionChip(
                onClick = { onPilih(nilai) },
                label = { Text(stringResource(label, FormatRupiah.teks(nilai))) },
                enabled = aktif,
                modifier = Modifier.heightIn(min = TokenDad.Jarak.areaSentuhMinimal)
            )
        }
    }
}

@Composable
private fun PilihRekening(k: KeuanganPesanan, dipilih: String?, aktif: Boolean, onPilih: (String) -> Unit, pesanGalat: String?) {
    Column(Modifier.selectableGroup(), verticalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j1)) {
        Text(stringResource(R.string.bayar_rekening), style = MaterialTheme.typography.labelLarge)
        AturanPembayaran.rekeningUntuk(k, MetodeBayar.TRANSFER).forEach { r ->
            Row(
                Modifier
                    .fillMaxWidth()
                    .heightIn(min = TokenDad.Jarak.areaSentuhMinimal)
                    .selectable(selected = r.id == dipilih, enabled = aktif, role = Role.RadioButton, onClick = { onPilih(r.id) }),
                verticalAlignment = Alignment.CenterVertically
            ) {
                RadioButton(selected = r.id == dipilih, onClick = null, enabled = aktif)
                Text(r.label, style = MaterialTheme.typography.bodyMedium, modifier = Modifier.padding(start = TokenDad.Jarak.j2))
            }
        }
        Text(
            pesanGalat ?: stringResource(R.string.bayar_rekening_petunjuk),
            style = MaterialTheme.typography.bodySmall,
            color = if (pesanGalat != null) MaterialTheme.colorScheme.error else MaterialTheme.colorScheme.onSurfaceVariant
        )
    }
}
