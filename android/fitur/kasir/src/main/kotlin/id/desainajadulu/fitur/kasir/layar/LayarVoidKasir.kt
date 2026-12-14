package id.desainajadulu.fitur.kasir.layar

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.text.input.InputTransformation
import androidx.compose.foundation.text.input.maxLengthTrim
import androidx.compose.foundation.text.input.rememberTextFieldState
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.PrimaryTabRow
import androidx.compose.material3.Surface
import androidx.compose.material3.Tab
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.LifecycleResumeEffect
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewmodel.compose.viewModel
import androidx.lifecycle.viewmodel.initializer
import androidx.lifecycle.viewmodel.viewModelFactory
import id.desainajadulu.core.data.kasir.FakeVoidKasirRepository
import id.desainajadulu.core.data.kasir.OrangKasir
import id.desainajadulu.core.data.kasir.VoidKasirRepository
import id.desainajadulu.core.desain.TokenDad
import id.desainajadulu.core.desain.komponen.BilahAtas
import id.desainajadulu.core.desain.komponen.DaftarDad
import id.desainajadulu.core.desain.komponen.DialogKonfirmasi
import id.desainajadulu.core.desain.komponen.FormatRupiah
import id.desainajadulu.core.desain.komponen.KolomTeks
import id.desainajadulu.core.desain.komponen.LayarKosong
import id.desainajadulu.core.desain.komponen.LembarBawahDad
import id.desainajadulu.core.desain.komponen.TombolUtama
import id.desainajadulu.fitur.kasir.R
import id.desainajadulu.fitur.kasir.model.AturanVoid
import id.desainajadulu.fitur.kasir.model.TabVoid

const val TAG_DAFTAR_TRANSAKSI_VOID = "daftar_transaksi_void"
const val TAG_DAFTAR_PERSETUJUAN_VOID = "daftar_persetujuan_void"
private val LEBAR_KARTU_VOID_MAKS = 720.dp

/** Identitas pengguna layar void: [peran] kode peran internal, dipakai hanya untuk data contoh. */
data class PenggunaVoid(val orang: OrangKasir, val peran: String?)

/**
 * Void transaksi kasir (TASK-117; keputusan Owner N21). Kasir memilih transaksi di sesinya dan mengajukan void
 * beralasan; Manager atau Owner memutuskan di tab persetujuan. [sesiId] `null` bila kasir tidak sedang dibuka
 * pengguna ini: hanya tab persetujuan yang tampil.
 */
@Composable
fun LayarVoidKasir(
    sesiId: String?,
    pengguna: PenggunaVoid,
    onPesan: (String) -> Unit,
    onKembali: () -> Unit,
    repositori: VoidKasirRepository? = null,
    model: VoidViewModel = viewModel(
        factory = viewModelFactory {
            initializer {
                VoidViewModel(repositori ?: FakeVoidKasirRepository(), sesiId, pengguna.orang, pengguna.peran)
            }
        }
    )
) {
    val keadaan by model.keadaan.collectAsStateWithLifecycle()
    LifecycleResumeEffect(model) {
        model.muat()
        onPauseOrDispose { }
    }
    PemberitahuanVoid(keadaan.pesan, onPesan, model::pesanDitampilkan)

    Surface(Modifier.fillMaxSize(), color = MaterialTheme.colorScheme.background) {
        Column(Modifier.fillMaxSize()) {
            BilahAtas(
                judul = stringResource(if (keadaan.adaSesi) R.string.void_judul else R.string.kasir_persetujuan_void),
                onKembali = onKembali
            )
            if (!keadaan.tersambungServer) {
                Text(
                    stringResource(R.string.void_label_data_contoh),
                    style = MaterialTheme.typography.labelMedium,
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                    modifier = Modifier.padding(
                        start = TokenDad.Jarak.j4,
                        end = TokenDad.Jarak.j4,
                        bottom = TokenDad.Jarak.j2
                    )
                )
            }
            if (keadaan.adaSesi) TabLayarVoid(keadaan, model::pilihTab)
            when (keadaan.tab) {
                TabVoid.TRANSAKSI -> DaftarTransaksiVoid(keadaan, model, Modifier.weight(1f).fillMaxWidth())
                TabVoid.PERSETUJUAN -> DaftarPersetujuanVoid(keadaan, model, Modifier.weight(1f).fillMaxWidth())
            }
        }
    }
    LembarVoid(keadaan, model)
}

@Composable
private fun TabLayarVoid(keadaan: KeadaanVoid, onPilih: (TabVoid) -> Unit) {
    PrimaryTabRow(selectedTabIndex = keadaan.tab.ordinal) {
        Tab(
            selected = keadaan.tab == TabVoid.TRANSAKSI,
            onClick = { onPilih(TabVoid.TRANSAKSI) },
            text = { Text(stringResource(R.string.void_tab_transaksi)) }
        )
        Tab(
            selected = keadaan.tab == TabVoid.PERSETUJUAN,
            onClick = { onPilih(TabVoid.PERSETUJUAN) },
            text = { Text(stringResource(R.string.void_tab_persetujuan, keadaan.menunggu.isi.size)) }
        )
    }
}

/** Pesan hasil tindakan ditampilkan sekali lewat snackbar. */
@Composable
private fun PemberitahuanVoid(pesan: PesanVoid?, onPesan: (String) -> Unit, onDitampilkan: () -> Unit) {
    val teks = pesan?.let {
        when (it.kode) {
            "DIAJUKAN" -> stringResource(R.string.void_berhasil_diajukan)
            "DISETUJUI" -> stringResource(R.string.void_berhasil_disetujui)
            "DITOLAK" -> stringResource(R.string.void_berhasil_ditolak)
            else -> it.pesan ?: stringResource(R.string.void_galat_umum)
        }
    }
    LaunchedEffect(pesan) {
        if (teks != null) {
            onPesan(teks)
            onDitampilkan()
        }
    }
}

@Composable
private fun DaftarTransaksiVoid(keadaan: KeadaanVoid, model: VoidViewModel, modifier: Modifier) {
    val daftar = keadaan.transaksi
    DaftarDad(
        item = daftar.isi,
        kunci = { it.id },
        memuat = daftar.memuat,
        pesanGalat = daftar.galat?.let { stringResource(R.string.void_galat_muat_transaksi) },
        onCobaLagi = model::muat,
        modifier = modifier.testTag(TAG_DAFTAR_TRANSAKSI_VOID),
        kosong = {
            LayarKosong(
                judul = stringResource(R.string.void_kosong_transaksi_judul),
                keterangan = stringResource(R.string.void_kosong_transaksi_keterangan)
            )
        }
    ) { transaksi ->
        Box(Modifier.fillMaxWidth(), contentAlignment = Alignment.TopCenter) {
            KartuTransaksiSesi(
                transaksi = transaksi,
                memproses = keadaan.memproses == transaksi.id,
                sibuk = keadaan.memproses != null,
                onAjukan = { model.mulaiAjukan(transaksi) },
                modifier = Modifier.widthIn(max = LEBAR_KARTU_VOID_MAKS)
            )
        }
    }
}

@Composable
private fun DaftarPersetujuanVoid(keadaan: KeadaanVoid, model: VoidViewModel, modifier: Modifier) {
    val daftar = keadaan.menunggu
    DaftarDad(
        item = daftar.isi,
        kunci = { it.id },
        memuat = daftar.memuat,
        pesanGalat = daftar.galat?.let { stringResource(R.string.void_galat_muat_persetujuan) },
        onCobaLagi = model::muat,
        modifier = modifier.testTag(TAG_DAFTAR_PERSETUJUAN_VOID),
        kosong = {
            LayarKosong(
                judul = stringResource(R.string.void_kosong_persetujuan_judul),
                keterangan = stringResource(R.string.void_kosong_persetujuan_keterangan)
            )
        }
    ) { pengajuan ->
        Box(Modifier.fillMaxWidth(), contentAlignment = Alignment.TopCenter) {
            KartuPengajuanVoid(
                pengajuan = pengajuan,
                memproses = keadaan.memproses == pengajuan.id,
                sibuk = keadaan.memproses != null,
                onSetujui = { model.mulaiSetujui(pengajuan) },
                onTolak = { model.mulaiTolak(pengajuan) },
                modifier = Modifier.widthIn(max = LEBAR_KARTU_VOID_MAKS)
            )
        }
    }
}

/** Lembar alasan void, dialog konfirmasi setuju, dan lembar alasan tolak. */
@Composable
private fun LembarVoid(keadaan: KeadaanVoid, model: VoidViewModel) {
    val memproses = keadaan.memproses != null
    keadaan.ajukan?.let { t ->
        val tunai = t.metode == "TUNAI"
        LembarAlasanVoid(
            judul = stringResource(R.string.void_ajukan_judul, t.nomor),
            info = if (tunai) {
                stringResource(R.string.void_ajukan_info_tunai, FormatRupiah.teks(t.totalRp))
            } else {
                stringResource(R.string.void_ajukan_info_non_tunai, labelMetodeKode(t.metode))
            },
            teks = TeksLembarVoid(
                R.string.void_alasan_label,
                R.string.void_alasan_petunjuk,
                R.string.void_alasan_wajib,
                R.string.void_kirim_ajukan
            ),
            memproses = memproses,
            onKirim = model::kirimAjukan,
            onTutup = model::tutupLembar
        )
    }
    keadaan.setujui?.let { v ->
        val total = FormatRupiah.teks(v.transaksi.totalRp)
        DialogKonfirmasi(
            judul = stringResource(R.string.void_setujui_judul, v.transaksi.nomor),
            isi = if (v.transaksi.metode == "TUNAI") {
                stringResource(R.string.void_setujui_isi_tunai, total)
            } else {
                stringResource(R.string.void_setujui_isi_non_tunai, total)
            },
            teksKonfirmasi = stringResource(R.string.void_setujui_ya),
            onKonfirmasi = model::konfirmasiSetujui,
            onTutup = model::tutupLembar,
            memuat = memproses
        )
    }
    keadaan.tolak?.let { v ->
        LembarAlasanVoid(
            judul = stringResource(R.string.void_tolak_judul),
            info = stringResource(R.string.void_alasan_pengajuan, v.alasan),
            teks = TeksLembarVoid(
                R.string.void_tolak_label,
                R.string.void_tolak_petunjuk,
                R.string.void_tolak_wajib,
                R.string.void_kirim_tolak
            ),
            memproses = memproses,
            onKirim = model::kirimTolak,
            onTutup = model::tutupLembar
        )
    }
}

/** Sumber teks lembar alasan agar satu komponen dipakai untuk mengajukan dan menolak. */
private class TeksLembarVoid(val label: Int, val petunjuk: Int, val wajib: Int, val kirim: Int)

@Composable
private fun LembarAlasanVoid(
    judul: String,
    info: String,
    teks: TeksLembarVoid,
    memproses: Boolean,
    onKirim: (String) -> Unit,
    onTutup: () -> Unit
) {
    val isian = rememberTextFieldState()
    val sah = AturanVoid.alasanSah(isian.text.toString())
    LembarBawahDad(judul = judul, onTutup = onTutup) {
        Column(verticalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j3)) {
            Text(info, style = MaterialTheme.typography.bodyMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
            KolomTeks(
                status = isian,
                label = stringResource(teks.label),
                petunjuk = stringResource(teks.petunjuk),
                saringanMasukan = InputTransformation.maxLengthTrim(AturanVoid.PANJANG_ALASAN_MAKS),
                satuBaris = false,
                modifier = Modifier.fillMaxWidth()
            )
            TombolUtama(
                teks = stringResource(teks.kirim),
                onKlik = { onKirim(isian.text.toString()) },
                aktif = sah,
                memuat = memproses,
                alasanNonaktif = if (sah) null else stringResource(teks.wajib),
                modifier = Modifier.fillMaxWidth()
            )
            TextButton(onClick = onTutup, enabled = !memproses, modifier = Modifier.fillMaxWidth()) {
                Text(stringResource(R.string.void_batal))
            }
        }
    }
}
