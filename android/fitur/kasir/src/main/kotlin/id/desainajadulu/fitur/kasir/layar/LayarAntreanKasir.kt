package id.desainajadulu.fitur.kasir.layar

import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.text.input.InputTransformation
import androidx.compose.foundation.text.input.TextFieldState
import androidx.compose.foundation.text.input.clearText
import androidx.compose.foundation.text.input.maxLengthTrim
import androidx.compose.foundation.text.input.rememberTextFieldState
import androidx.compose.material3.FilterChip
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.snapshotFlow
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
import id.desainajadulu.core.data.kasir.FakeKasirRepository
import id.desainajadulu.core.data.kasir.KasirRepository
import id.desainajadulu.core.data.kasir.OrangKasir
import id.desainajadulu.core.data.kasir.PesananAntrean
import id.desainajadulu.core.desain.TokenDad
import id.desainajadulu.core.desain.komponen.BilahAtas
import id.desainajadulu.core.desain.komponen.DaftarDad
import id.desainajadulu.core.desain.komponen.DialogKonfirmasi
import id.desainajadulu.core.desain.komponen.KolomTeks
import id.desainajadulu.core.desain.komponen.LayarKosong
import id.desainajadulu.core.desain.komponen.LembarBawahDad
import id.desainajadulu.core.desain.komponen.TombolUtama
import id.desainajadulu.fitur.kasir.R
import id.desainajadulu.fitur.kasir.model.AksiAntrean
import id.desainajadulu.fitur.kasir.model.SaringanAntrean

const val TAG_DAFTAR_ANTREAN = "daftar_antrean"
private const val PANJANG_ALASAN_MAKS = 500
private val LEBAR_KARTU_MAKS = 720.dp

/**
 * Antrean pesanan kasir (TASK-116; `docs/workflow-tim.md` 4.1). Pengerja melihat pesanan yang harus dicetak beserta
 * catatannya, pemeriksa menandai hasil, dan kasir menyerahkan barang yang siap diambil. [onKembali] `null` bila layar
 * ini menu utama (tanpa tombol kembali).
 */
@Composable
fun LayarAntreanKasir(
    pelaku: OrangKasir,
    onPesan: (String) -> Unit,
    onKembali: (() -> Unit)? = null,
    repositori: KasirRepository? = null,
    model: AntreanViewModel = viewModel(
        factory = viewModelFactory { initializer { AntreanViewModel(repositori ?: FakeKasirRepository(), pelaku) } }
    )
) {
    val keadaan by model.keadaan.collectAsStateWithLifecycle()
    val kataCari = rememberTextFieldState(keadaan.kataCari)
    LaunchedEffect(kataCari) { snapshotFlow { kataCari.text.toString() }.collect(model::ubahKataCari) }
    LifecycleResumeEffect(model) {
        model.muat()
        onPauseOrDispose { }
    }
    PemberitahuanAntrean(keadaan.pesan, onPesan, model::pesanDitampilkan)

    // Permukaan sendiri agar latar dan warna teks benar di tema gelap, di mana pun layar ini dipasang.
    Surface(Modifier.fillMaxSize(), color = MaterialTheme.colorScheme.background) {
        Column(Modifier.fillMaxSize()) {
            BilahAtas(judul = stringResource(R.string.antrean_judul), onKembali = onKembali)
            if (!keadaan.tersambungServer) {
                Text(
                    stringResource(R.string.antrean_label_data_contoh),
                    style = MaterialTheme.typography.labelMedium,
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                    modifier = Modifier.padding(
                        start = TokenDad.Jarak.j4,
                        end = TokenDad.Jarak.j4,
                        bottom = TokenDad.Jarak.j2
                    )
                )
            }
            KolomTeks(
                status = kataCari,
                label = stringResource(R.string.antrean_cari),
                modifier = Modifier.fillMaxWidth().padding(horizontal = TokenDad.Jarak.j4)
            )
            SaringanTahap(keadaan, model::pilihSaringan)
            DaftarAntrean(keadaan, model, kataCari, onPesan, Modifier.weight(1f).fillMaxWidth())
        }
    }

    LembarAntrean(keadaan, model)
}

/** Pesan hasil aksi ditampilkan sekali lewat snackbar, lalu dihapus dari keadaan. */
@Composable
private fun PemberitahuanAntrean(pesan: PesanAntrean?, onPesan: (String) -> Unit, onDitampilkan: () -> Unit) {
    val teks = pesan?.let { teksPesanAntrean(it) }
    LaunchedEffect(pesan) {
        if (teks != null) {
            onPesan(teks)
            onDitampilkan()
        }
    }
}

@Composable
private fun DaftarAntrean(
    keadaan: KeadaanAntrean,
    model: AntreanViewModel,
    kataCari: TextFieldState,
    onPesan: (String) -> Unit,
    modifier: Modifier
) {
    DaftarDad(
        item = keadaan.tampil,
        kunci = { it.nomor },
        memuat = keadaan.memuat,
        pesanGalat = keadaan.galat?.let { stringResource(R.string.antrean_galat_muat) },
        onCobaLagi = model::muat,
        modifier = modifier.testTag(TAG_DAFTAR_ANTREAN),
        kosong = {
            KosongAntrean(
                keadaan = keadaan,
                onHapusPencarian = {
                    kataCari.clearText()
                    model.pilihSaringan(SaringanAntrean.SEMUA)
                }
            )
        }
    ) { pesanan ->
        Box(Modifier.fillMaxWidth(), contentAlignment = Alignment.TopCenter) {
            KartuAntrean(
                pesanan = pesanan,
                memproses = keadaan.memproses == pesanan.nomor,
                sibuk = keadaan.memproses != null,
                onAksi = { model.tekan(pesanan, it) },
                onGagalWhatsApp = { onPesan(it) },
                modifier = Modifier.widthIn(max = LEBAR_KARTU_MAKS)
            )
        }
    }
}

/** Lembar alasan perbaikan dan konfirmasi serah terima. */
@Composable
private fun LembarAntrean(keadaan: KeadaanAntrean, model: AntreanViewModel) {
    keadaan.perbaikan?.let { pesanan ->
        LembarPerbaikan(
            pesanan,
            memproses = keadaan.memproses != null,
            onSimpan = model::simpanPerbaikan,
            onTutup = model::tutupLembar
        )
    }
    keadaan.serahkan?.let { pesanan ->
        DialogKonfirmasi(
            judul = stringResource(R.string.antrean_serahkan_judul, pesanan.nomorAmbil),
            isi = stringResource(R.string.antrean_serahkan_isi, pesanan.nomor),
            teksKonfirmasi = stringResource(R.string.antrean_serahkan_ya),
            onKonfirmasi = model::konfirmasiSerahkan,
            onTutup = model::tutupLembar,
            memuat = keadaan.memproses != null
        )
    }
}

@Composable
private fun SaringanTahap(keadaan: KeadaanAntrean, onPilih: (SaringanAntrean) -> Unit) {
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .horizontalScroll(rememberScrollState())
            .padding(horizontal = TokenDad.Jarak.j4, vertical = TokenDad.Jarak.j2),
        horizontalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j2)
    ) {
        SaringanAntrean.entries.forEach { saringan ->
            FilterChip(
                selected = keadaan.saringan == saringan,
                onClick = { onPilih(saringan) },
                label = { Text(labelSaringan(saringan, keadaan.jumlah(saringan))) }
            )
        }
    }
}

@Composable
private fun KosongAntrean(keadaan: KeadaanAntrean, onHapusPencarian: () -> Unit) {
    when {
        keadaan.kataCari.isNotBlank() -> LayarKosong(
            judul = stringResource(R.string.antrean_kosong_cari_judul),
            keterangan = stringResource(R.string.antrean_kosong_cari_keterangan),
            teksAksi = stringResource(R.string.antrean_hapus_pencarian),
            onAksi = onHapusPencarian
        )
        keadaan.saringan != SaringanAntrean.SEMUA -> LayarKosong(
            judul = stringResource(R.string.antrean_kosong_saringan_judul),
            keterangan = stringResource(R.string.antrean_kosong_keterangan)
        )
        else -> LayarKosong(
            judul = stringResource(R.string.antrean_kosong_judul),
            keterangan = stringResource(R.string.antrean_kosong_keterangan)
        )
    }
}

@Composable
private fun LembarPerbaikan(
    pesanan: PesananAntrean,
    memproses: Boolean,
    onSimpan: (String) -> Unit,
    onTutup: () -> Unit
) {
    val teks = rememberTextFieldState()
    val kosong = teks.text.isBlank()
    LembarBawahDad(judul = stringResource(R.string.antrean_perbaikan_judul), onTutup = onTutup) {
        Column(verticalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j3)) {
            Text(
                "${stringResource(R.string.antrean_nomor_ambil)} ${pesanan.nomorAmbil} · ${pesanan.nomor}",
                style = MaterialTheme.typography.bodyMedium,
                color = MaterialTheme.colorScheme.onSurfaceVariant
            )
            KolomTeks(
                status = teks,
                label = stringResource(R.string.antrean_perbaikan_label),
                petunjuk = stringResource(R.string.antrean_perbaikan_petunjuk),
                saringanMasukan = InputTransformation.maxLengthTrim(PANJANG_ALASAN_MAKS),
                satuBaris = false,
                modifier = Modifier.fillMaxWidth()
            )
            TombolUtama(
                teks = stringResource(R.string.antrean_perbaikan_simpan),
                onKlik = { onSimpan(teks.text.toString()) },
                aktif = !kosong,
                memuat = memproses,
                alasanNonaktif = if (kosong) stringResource(R.string.antrean_perbaikan_wajib) else null,
                modifier = Modifier.fillMaxWidth()
            )
            TextButton(onClick = onTutup, enabled = !memproses, modifier = Modifier.fillMaxWidth()) {
                Text(stringResource(R.string.kasir_catatan_batal))
            }
        }
    }
}

@Composable
private fun labelSaringan(saringan: SaringanAntrean, jumlah: Int): String = stringResource(
    when (saringan) {
        SaringanAntrean.SEMUA -> R.string.antrean_saringan_semua
        SaringanAntrean.DIKERJAKAN -> R.string.antrean_saringan_dikerjakan
        SaringanAntrean.DIPERIKSA -> R.string.antrean_saringan_diperiksa
        SaringanAntrean.SIAP_DIAMBIL -> R.string.antrean_saringan_siap
        SaringanAntrean.MENUNGGU_VERIFIKASI -> R.string.antrean_saringan_menunggu
    },
    jumlah
)

@Composable
private fun teksPesanAntrean(pesan: PesanAntrean): String = when (pesan.kode) {
    AksiAntrean.MULAI.name -> stringResource(R.string.antrean_berhasil_mulai)
    AksiAntrean.SELESAI_DIKERJAKAN.name, AksiAntrean.SELESAI_DIPERBAIKI.name -> stringResource(
        R.string.antrean_berhasil_selesai
    )
    AksiAntrean.LULUS_PERIKSA.name -> stringResource(R.string.antrean_berhasil_lulus)
    AksiAntrean.PERLU_PERBAIKAN.name -> stringResource(R.string.antrean_berhasil_perbaikan)
    AksiAntrean.SERAHKAN.name -> stringResource(R.string.antrean_berhasil_serahkan)
    KODE_PESANAN_BERUBAH -> stringResource(R.string.antrean_galat_berubah)
    else -> pesan.pesan ?: stringResource(R.string.antrean_galat_aksi)
}
