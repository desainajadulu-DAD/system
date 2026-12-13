package id.desainajadulu.fitur.pelanggan.layar

import androidx.activity.compose.BackHandler
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.text.input.TextFieldState
import androidx.compose.foundation.text.input.rememberTextFieldState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.FilterChip
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.key
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.runtime.snapshotFlow
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.LiveRegionMode
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.liveRegion
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.input.KeyboardType
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewmodel.compose.viewModel
import androidx.lifecycle.viewmodel.initializer
import androidx.lifecycle.viewmodel.viewModelFactory
import id.desainajadulu.core.data.pelanggan.FakePelangganRepository
import id.desainajadulu.core.data.pelanggan.JenisPelanggan
import id.desainajadulu.core.data.pelanggan.PelangganRepository
import id.desainajadulu.core.data.pelanggan.PelangganTerdaftar
import id.desainajadulu.core.data.pelanggan.SumberPelanggan
import id.desainajadulu.core.desain.TokenDad
import id.desainajadulu.core.desain.komponen.BilahAtas
import id.desainajadulu.core.desain.komponen.DialogBuangPerubahan
import id.desainajadulu.core.desain.komponen.KerangkaMemuat
import id.desainajadulu.core.desain.komponen.KolomTeks
import id.desainajadulu.core.desain.komponen.LayarGalat
import id.desainajadulu.core.desain.komponen.TombolTeks
import id.desainajadulu.core.desain.komponen.TombolUtama
import id.desainajadulu.fitur.pelanggan.R

const val TAG_FORMULIR_PELANGGAN = "formulir_pelanggan"

/**
 * Formulir tambah dan ubah pelanggan (PLG-01, PLG-02, TASK-025b). [id] `null` berarti pelanggan baru.
 * Nomor WhatsApp dicek saat diketik; bila sudah terdaftar, simpan ditahan dan staf diarahkan ke data lama.
 * Kembali dengan perubahan belum disimpan membuka dialog "Buang perubahan?" (aturan 3.2).
 */
@Composable
fun LayarFormulirPelanggan(
    id: String?,
    onKeluar: () -> Unit,
    onTersimpan: (String) -> Unit,
    onBukaPelanggan: (String) -> Unit,
    repositori: PelangganRepository? = null,
    onAdaPerubahan: (Boolean) -> Unit = {},
    model: FormulirPelangganViewModel = viewModel(
        key = "formulir-pelanggan-${id ?: "baru"}",
        factory = viewModelFactory {
            initializer { FormulirPelangganViewModel(repositori ?: FakePelangganRepository(), id) }
        }
    )
) {
    val keadaan by model.keadaan.collectAsStateWithLifecycle()
    var dialogTerbuka by rememberSaveable { mutableStateOf(false) }
    val adaPerubahan = keadaan.adaPerubahan && keadaan.tersimpan == null
    val kembali = { if (adaPerubahan) dialogTerbuka = true else onKeluar() }
    BackHandler(enabled = adaPerubahan) { dialogTerbuka = true }
    LaunchedEffect(adaPerubahan) { onAdaPerubahan(adaPerubahan) }
    LaunchedEffect(keadaan.tersimpan) { keadaan.tersimpan?.let(onTersimpan) }

    Column(Modifier.fillMaxSize()) {
        BilahAtas(
            judul = stringResource(
                if (id ==
                    null
                ) {
                    R.string.pelanggan_formulir_baru
                } else {
                    R.string.pelanggan_formulir_ubah
                }
            ),
            onKembali = kembali
        )
        when {
            keadaan.memuatAwal -> KerangkaMemuat(Modifier.padding(TokenDad.Jarak.j4), jumlahBaris = 5)
            keadaan.galatAwal != null -> LayarGalat(
                judul = stringResource(R.string.pelanggan_galat_detail),
                keterangan = pesanGalat(checkNotNull(keadaan.galatAwal)),
                onCobaLagi = { id?.let(model::muatAwal) }
            )
            else -> IsiFormulir(keadaan, model, baru = id == null, onBukaPelanggan = onBukaPelanggan)
        }
    }
    if (dialogTerbuka) {
        DialogBuangPerubahan(
            onSimpanDraf = null,
            onBuang = {
                dialogTerbuka = false
                onKeluar()
            },
            onBatal = { dialogTerbuka = false }
        )
    }
}

@Composable
private fun IsiFormulir(
    keadaan: KeadaanFormulirPelanggan,
    model: FormulirPelangganViewModel,
    baru: Boolean,
    onBukaPelanggan: (String) -> Unit
) {
    val isian = keadaan.isian
    val galat = keadaan.galat.takeIf { keadaan.sudahDicoba }
    Column(
        modifier = Modifier
            .fillMaxSize()
            .verticalScroll(rememberScrollState())
            .padding(TokenDad.Jarak.j4)
            .widthIn(max = LEBAR_ISI_MAKSIMAL)
            .testTag(TAG_FORMULIR_PELANGGAN),
        verticalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j4)
    ) {
        BagianIdentitas(keadaan, model, galat, onBukaPelanggan)

        PilihanKode(
            judul = stringResource(R.string.pelanggan_jenis),
            kode = JenisPelanggan.SEMUA,
            terpilih = isian.jenis,
            label = { labelJenis(it) },
            galat = galat?.jenis,
            onPilih = { kode -> model.ubah { it.copy(jenis = kode) } }
        )
        PilihanKode(
            judul = stringResource(R.string.pelanggan_sumber),
            kode = SumberPelanggan.SEMUA,
            terpilih = isian.sumber,
            label = { labelSumber(it) },
            galat = galat?.sumber,
            onPilih = { kode -> model.ubah { it.copy(sumber = kode) } }
        )

        BagianAlamat(keadaan, model, galat)
        BagianIzin(isian.promosiWhatsapp, isian.portofolio, model)

        val galatSimpan = keadaan.galatSimpan
        when {
            galatSimpan != null -> TeksGalat(pesanGalat(galatSimpan))
            galat?.ada == true -> TeksGalat(stringResource(R.string.pelanggan_perbaiki_isian))
        }
        TombolUtama(
            teks = stringResource(if (baru) R.string.pelanggan_simpan else R.string.pelanggan_simpan_perubahan),
            onKlik = model::simpan,
            memuat = keadaan.menyimpan,
            aktif = keadaan.pemilikNomor == null,
            alasanNonaktif = keadaan.pemilikNomor?.let { stringResource(R.string.pelanggan_galat_nomor_terdaftar) },
            modifier = Modifier.fillMaxWidth()
        )
    }
}

/** Nama, nama usaha, dan nomor WhatsApp, dengan peringatan bila nomor sudah dipakai pelanggan lain (PLG-02). */
@Composable
private fun BagianIdentitas(
    keadaan: KeadaanFormulirPelanggan,
    model: FormulirPelangganViewModel,
    galat: GalatFormulir?,
    onBukaPelanggan: (String) -> Unit
) {
    val nama = rememberTextFieldState(keadaan.isian.nama)
    val usaha = rememberTextFieldState(keadaan.isian.namaUsaha)
    val nomor = rememberTextFieldState(keadaan.isian.whatsapp)
    Selaraskan(nama) { t -> model.ubah { it.copy(nama = t) } }
    Selaraskan(usaha) { t -> model.ubah { it.copy(namaUsaha = t) } }
    Selaraskan(nomor) { t -> model.ubah { it.copy(whatsapp = t) } }

    KolomTeks(
        status = nama,
        label = stringResource(R.string.pelanggan_nama),
        pesanGalat = galat?.nama?.let {
            stringResource(pesanGalatKolom(it))
        }
    )
    KolomTeks(
        status = usaha,
        label = stringResource(R.string.pelanggan_nama_usaha),
        pesanGalat = galat?.namaUsaha?.let { stringResource(pesanGalatKolom(it)) }
    )
    KolomTeks(
        status = nomor,
        label = stringResource(R.string.pelanggan_nomor),
        petunjuk = stringResource(R.string.pelanggan_nomor_petunjuk),
        opsiKeyboard = KeyboardOptions(keyboardType = KeyboardType.Phone),
        // Nomor terdaftar sudah dijelaskan kartu peringatan di bawah; galat lain tampil setelah Simpan.
        pesanGalat = galat?.whatsapp?.takeIf {
            it != GalatKolom.NOMOR_TERDAFTAR
        }?.let { stringResource(pesanGalatKolom(it)) }
    )
    keadaan.pemilikNomor?.let { PeringatanNomorTerdaftar(it, onBukaPelanggan) }
}

/** Mengalirkan isi kolom teks ke ViewModel; isi awal tidak dihitung sebagai perubahan. */
@Composable
internal fun Selaraskan(status: TextFieldState, onUbah: (String) -> Unit) {
    LaunchedEffect(status) { snapshotFlow { status.text.toString() }.collect(onUbah) }
}

@Composable
internal fun TeksGalat(teks: String) {
    Text(
        teks,
        color = MaterialTheme.colorScheme.error,
        style = MaterialTheme.typography.bodyMedium,
        modifier = Modifier.semantics { liveRegion = LiveRegionMode.Polite }
    )
}

@Composable
private fun PeringatanNomorTerdaftar(pemilik: PelangganTerdaftar, onBukaPelanggan: (String) -> Unit) {
    Surface(
        color = MaterialTheme.colorScheme.errorContainer,
        contentColor = MaterialTheme.colorScheme.onErrorContainer,
        shape = MaterialTheme.shapes.medium,
        modifier = Modifier.fillMaxWidth().semantics { liveRegion = LiveRegionMode.Polite }
    ) {
        Column(Modifier.padding(TokenDad.Jarak.j4), verticalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j2)) {
            Text(
                stringResource(R.string.pelanggan_nomor_terdaftar_judul, pemilik.nama),
                style = MaterialTheme.typography.titleSmall
            )
            Text(stringResource(R.string.pelanggan_nomor_terdaftar_isi), style = MaterialTheme.typography.bodyMedium)
            TombolTeks(
                teks = stringResource(R.string.pelanggan_buka_data_lama, pemilik.nama),
                onKlik = { onBukaPelanggan(pemilik.id) }
            )
        }
    }
}

@Composable
private fun PilihanKode(
    judul: String,
    kode: List<String>,
    terpilih: String?,
    label: @Composable (String) -> String,
    galat: GalatKolom?,
    onPilih: (String) -> Unit
) {
    Column(verticalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j2)) {
        Text(judul, style = MaterialTheme.typography.titleSmall, modifier = Modifier.semantics { heading() })
        FlowRow(horizontalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j2)) {
            kode.forEach { k ->
                FilterChip(selected = terpilih == k, onClick = { onPilih(k) }, label = { Text(label(k)) })
            }
        }
        galat?.let { TeksGalat(stringResource(pesanGalatKolom(it))) }
    }
}
