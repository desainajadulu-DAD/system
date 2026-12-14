package id.desainajadulu.fitur.penawaran.layar

import android.content.ClipData
import androidx.activity.compose.BackHandler
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.AssistChip
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.SnackbarHostState
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.key
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.ClipEntry
import androidx.compose.ui.platform.LocalClipboard
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.stringResource
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewmodel.compose.viewModel
import androidx.lifecycle.viewmodel.initializer
import androidx.lifecycle.viewmodel.viewModelFactory
import id.desainajadulu.core.data.penawaran.FakePenawaranRepository
import id.desainajadulu.core.data.penawaran.Penawaran
import id.desainajadulu.core.data.penawaran.PenawaranRepository
import id.desainajadulu.core.data.penawaran.PersetujuanPenawaran
import id.desainajadulu.core.desain.TokenDad
import id.desainajadulu.core.desain.komponen.BilahAtas
import id.desainajadulu.core.desain.komponen.DialogBuangPerubahan
import id.desainajadulu.core.desain.komponen.FormatRupiah
import id.desainajadulu.core.desain.komponen.HostSnackbarDad
import id.desainajadulu.core.desain.komponen.KerangkaMemuat
import id.desainajadulu.core.desain.komponen.LayarGalat
import id.desainajadulu.core.desain.komponen.TombolKedua
import id.desainajadulu.core.desain.komponen.TombolUtama
import id.desainajadulu.core.desain.komponen.tampilkanBerhasil
import id.desainajadulu.fitur.penawaran.R

const val TAG_PENAWARAN = "penawaran"
const val TAG_SIMPAN_PENAWARAN = "penawaran-simpan"
const val TAG_KIRIM_PENAWARAN = "penawaran-kirim"
const val TAG_VERSI_BARU = "penawaran-versi-baru"
const val TAG_PRATINJAU = "penawaran-pratinjau"

private const val STATUS_MENUNGGU = "MENUNGGU"
private const val STATUS_DITOLAK = "DITOLAK"

/**
 * Penyusun penawaran (F-031; PNW-01 sampai PNW-05; desain Stitch `docs/desain/stitch/TASK-039.md`).
 * [bolehKelola] `false` untuk Manager: penawaran hanya dibaca sebagai dokumen. Penawaran terkirim terkunci dan
 * hanya bisa diubah lewat versi baru.
 */
@Composable
fun LayarPenawaran(
    idPenawaran: String?,
    idInquiry: String?,
    bolehKelola: Boolean,
    onKembali: () -> Unit,
    repositori: PenawaranRepository? = null,
    model: PenawaranViewModel = viewModel(
        key = "penawaran-${idPenawaran ?: "baru-$idInquiry"}",
        factory = viewModelFactory {
            initializer { PenawaranViewModel(repositori ?: FakePenawaranRepository(), idPenawaran, idInquiry) }
        }
    )
) {
    val keadaan by model.keadaan.collectAsStateWithLifecycle()
    var dialogKeluar by rememberSaveable { mutableStateOf(false) }
    var pratinjau by rememberSaveable { mutableStateOf(false) }
    val snackbar = remember { SnackbarHostState() }
    val belumDisimpan = bolehKelola && keadaan.adaPerubahan
    val kembali = { if (belumDisimpan) dialogKeluar = true else onKembali() }
    BackHandler(enabled = belumDisimpan && !pratinjau) { dialogKeluar = true }
    TanganiPesan(keadaan.pesan, snackbar, model)

    Box(Modifier.fillMaxSize()) {
        Column(Modifier.fillMaxSize().imePadding().testTag(TAG_PENAWARAN)) {
            val p = keadaan.penawaran
            BilahAtas(
                judul = p?.let { stringResource(R.string.penawaran_judul, it.nomor, it.versi) }
                    ?: stringResource(R.string.penawaran_judul_baru),
                onKembali = kembali
            )
            when {
                keadaan.memuat -> KerangkaMemuat(Modifier.padding(TokenDad.Jarak.j4), jumlahBaris = 6)
                keadaan.galatMuat != null -> LayarGalat(
                    judul = stringResource(R.string.penawaran_galat_muat),
                    keterangan = pesanGalat(checkNotNull(keadaan.galatMuat)),
                    onCobaLagi = model::muat
                )
                else -> {
                    IsiPenawaran(keadaan, model, bolehKelola, Modifier.weight(1f))
                    BilahAksiPenawaran(keadaan, model, bolehKelola, onPratinjau = { pratinjau = true })
                }
            }
        }
        HostSnackbarDad(snackbar, Modifier.align(Alignment.BottomCenter))
    }
    val form = keadaan.form
    val ringkasan = keadaan.ringkasan
    if (pratinjau && form != null && ringkasan != null) {
        LayarPratinjauPenawaran(kepalaDokumen(keadaan), isiPratinjau(form), ringkasan, onTutup = { pratinjau = false })
    }
    if (dialogKeluar) {
        DialogBuangPerubahan(
            onSimpanDraf = null,
            onBuang = {
                dialogKeluar = false
                onKembali()
            },
            onBatal = { dialogKeluar = false }
        )
    }
}

/** Pesan sekali tampil: tersimpan, tautan disalin ke papan klip, versi baru dibuat. */
@Composable
private fun TanganiPesan(pesan: PesanPenawaran?, snackbar: SnackbarHostState, model: PenawaranViewModel) {
    val papanKlip = LocalClipboard.current
    val teksTersimpan = stringResource(R.string.penawaran_tersimpan)
    val teksDisalin = stringResource(R.string.penawaran_tautan_disalin)
    val teksVersi = stringResource(
        R.string.penawaran_versi_baru_dibuat,
        (pesan as? PesanPenawaran.VersiBaru)?.versi ?: 0
    )
    LaunchedEffect(pesan) {
        when (pesan) {
            null -> return@LaunchedEffect
            PesanPenawaran.Tersimpan -> {
                model.sudahMenampilkanPesan()
                snackbar.tampilkanBerhasil(teksTersimpan)
            }
            is PesanPenawaran.TautanSiap -> {
                model.sudahMenampilkanPesan()
                papanKlip.setClipEntry(ClipEntry(ClipData.newPlainText(teksDisalin, pesan.url)))
                snackbar.tampilkanBerhasil(teksDisalin)
            }
            is PesanPenawaran.VersiBaru -> {
                model.sudahMenampilkanPesan()
                snackbar.tampilkanBerhasil(teksVersi)
            }
        }
    }
}

internal fun kepalaDokumen(k: KeadaanPenawaran): KepalaDokumen {
    val p = k.penawaran
    return KepalaDokumen(
        nomor = p?.nomor,
        versi = p?.versi,
        pelanggan = p?.pelanggan ?: checkNotNull(k.inquiry).pelanggan,
        tanggal = p?.diubahPada?.take(TANGGAL_ISO)
    )
}

private const val TANGGAL_ISO = 10

@Composable
private fun IsiPenawaran(
    keadaan: KeadaanPenawaran,
    model: PenawaranViewModel,
    bolehKelola: Boolean,
    modifier: Modifier
) {
    val form = keadaan.form ?: return
    Column(
        modifier
            .verticalScroll(rememberScrollState())
            .padding(TokenDad.Jarak.j4)
            .widthIn(max = LEBAR_ISI_MAKSIMAL),
        verticalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j4)
    ) {
        KepalaPenawaran(keadaan)
        if (!bolehKelola || !keadaan.bisaDiubah) {
            if (bolehKelola) {
                Text(
                    stringResource(R.string.penawaran_terkunci),
                    style = MaterialTheme.typography.bodyMedium
                )
            }
            DokumenPenawaran(kepalaDokumen(keadaan), isiPratinjau(form), checkNotNull(keadaan.ringkasan))
            return@Column
        }
        // Kolom isian dibuat ulang setiap kali data server berganti (simpan, muat ulang, versi baru).
        key(keadaan.penawaran?.id, keadaan.penawaran?.versiData) {
            BagianBaris(form, keadaan.galatTampil, model)
            BagianBiaya(form, keadaan.galatTampil, model)
            BagianDiskon(form, keadaan.galatTampil, model)
            BagianTermin(form, keadaan, model)
            BagianKetentuan(form, keadaan.galatTampil, model)
        }
        RingkasanTotal(keadaan)
    }
}

@Composable
private fun KepalaPenawaran(keadaan: KeadaanPenawaran) {
    val p = keadaan.penawaran
    val pelanggan = p?.pelanggan ?: keadaan.inquiry?.pelanggan
    Column(verticalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j1)) {
        pelanggan?.let {
            Text(it.nama, style = MaterialTheme.typography.titleMedium)
            it.namaUsaha?.let { u -> Text(u, style = MaterialTheme.typography.bodyMedium) }
        }
        val nomorInquiry = p?.inquiry?.nomor ?: keadaan.inquiry?.nomor
        nomorInquiry?.let {
            Text(stringResource(R.string.penawaran_dari_inquiry, it), style = MaterialTheme.typography.bodySmall)
        }
        // Chip status di baris sendiri agar nama pelanggan tidak terpotong di layar sempit (catatan Stitch).
        FlowRow(horizontalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j2)) {
            AssistChip(onClick = {}, label = { Text(labelStatus(p?.status ?: "DRAF")) })
            p?.persetujuan?.forEach { ChipPersetujuan(it) }
        }
    }
}

@Composable
private fun ChipPersetujuan(a: PersetujuanPenawaran) {
    val teks = when (a.status) {
        STATUS_MENUNGGU -> stringResource(
            R.string.penawaran_persetujuan_menunggu,
            labelPeran(a.menungguPeran)
        )
        STATUS_DITOLAK -> stringResource(R.string.penawaran_persetujuan_ditolak, a.alasanDitolak.orEmpty())
        else -> stringResource(R.string.penawaran_persetujuan_disetujui)
    }
    AssistChip(onClick = {}, label = { Text("${a.nomor} · $teks") })
}

@Composable
private fun labelPeran(peran: String?): String = when (peran) {
    "OWNER" -> stringResource(R.string.penawaran_peran_owner)
    "MANAGER" -> stringResource(R.string.penawaran_peran_manager)
    else -> peran.orEmpty()
}

@Composable
private fun RingkasanTotal(keadaan: KeadaanPenawaran) {
    val r = keadaan.ringkasan ?: return
    Column(verticalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j2)) {
        JudulBagian(stringResource(R.string.penawaran_ringkasan))
        BarisDokumen(stringResource(R.string.penawaran_subtotal), FormatRupiah.teks(r.subtotalRp))
        if (r.diskonRp > 0) {
            BarisDokumen(
                stringResource(R.string.penawaran_diskon),
                stringResource(R.string.penawaran_minus, FormatRupiah.teks(r.diskonRp))
            )
        }
        BarisDokumen(stringResource(R.string.penawaran_total), FormatRupiah.teks(r.totalRp), tebal = true)
        Text(stringResource(R.string.penawaran_pratinjau_hitung), style = MaterialTheme.typography.bodySmall)
    }
}

@Composable
private fun BilahAksiPenawaran(
    keadaan: KeadaanPenawaran,
    model: PenawaranViewModel,
    bolehKelola: Boolean,
    onPratinjau: () -> Unit
) {
    val p = keadaan.penawaran
    Column(Modifier.fillMaxWidth()) {
        HorizontalDivider()
        Column(Modifier.padding(TokenDad.Jarak.j4), verticalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j2)) {
            keadaan.galatAksi?.let { TeksGalat(pesanGalat(it)) }
            if (keadaan.galatTampil?.ada == true) TeksGalat(stringResource(R.string.inquiry_perbaiki_isian))
            Row(horizontalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j2)) {
                TombolKedua(
                    teks = stringResource(R.string.penawaran_pratinjau),
                    onKlik = onPratinjau,
                    modifier = Modifier.weight(1f).testTag(TAG_PRATINJAU)
                )
                val aksiUtama = Modifier.weight(1f)
                when {
                    !bolehKelola -> Unit
                    p == null -> TombolSimpan(keadaan, model, baru = true, aksiUtama)
                    keadaan.bisaDiubah && keadaan.adaPerubahan -> TombolSimpan(keadaan, model, baru = false, aksiUtama)
                    keadaan.bisaDiubah || p.tautan != null -> TombolKirim(p, keadaan.mengirim, model, aksiUtama)
                    else -> Unit
                }
            }
            if (bolehKelola && p != null && !keadaan.bisaDiubah) {
                TombolKedua(
                    teks = stringResource(R.string.penawaran_versi_baru),
                    onKlik = model::versiBaru,
                    memuat = keadaan.mengirim,
                    modifier = Modifier.fillMaxWidth().testTag(TAG_VERSI_BARU)
                )
            }
        }
    }
}

@Composable
private fun TombolSimpan(keadaan: KeadaanPenawaran, model: PenawaranViewModel, baru: Boolean, modifier: Modifier) {
    TombolUtama(
        teks = stringResource(if (baru) R.string.penawaran_simpan else R.string.penawaran_simpan_perubahan),
        onKlik = model::simpan,
        memuat = keadaan.menyimpan,
        modifier = modifier.testTag(TAG_SIMPAN_PENAWARAN)
    )
}

/** Kirim lalu salin tautan; nonaktif dengan alasan dari server (`alasanTidakBisaDikirim`). */
@Composable
private fun TombolKirim(p: Penawaran, mengirim: Boolean, model: PenawaranViewModel, modifier: Modifier) {
    val terkirim = p.tautan != null
    TombolUtama(
        teks = stringResource(if (terkirim) R.string.penawaran_salin_lagi else R.string.penawaran_salin_tautan),
        onKlik = model::kirim,
        memuat = mengirim,
        aktif = p.bolehDikirim || terkirim,
        alasanNonaktif = p.alasanTidakBisaDikirim,
        modifier = modifier.testTag(TAG_KIRIM_PENAWARAN)
    )
}
