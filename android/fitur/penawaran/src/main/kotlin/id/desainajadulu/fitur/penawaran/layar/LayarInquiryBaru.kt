package id.desainajadulu.fitur.penawaran.layar

import androidx.activity.compose.BackHandler
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.text.input.rememberTextFieldState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.SnackbarHostState
import androidx.compose.material3.Switch
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.semantics.toggleableState
import androidx.compose.ui.state.ToggleableState
import androidx.compose.ui.text.input.KeyboardType
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewmodel.compose.viewModel
import androidx.lifecycle.viewmodel.initializer
import androidx.lifecycle.viewmodel.viewModelFactory
import id.desainajadulu.core.data.katalog.FakeKatalogRepository
import id.desainajadulu.core.data.katalog.KatalogRepository
import id.desainajadulu.core.data.pelanggan.FakePelangganRepository
import id.desainajadulu.core.data.pelanggan.PelangganRepository
import id.desainajadulu.core.data.pelanggan.RingkasanPelanggan
import id.desainajadulu.core.data.pelanggan.SumberPelanggan
import id.desainajadulu.core.data.penawaran.FakePenawaranRepository
import id.desainajadulu.core.data.penawaran.JalurPenawaran
import id.desainajadulu.core.data.penawaran.PenawaranRepository
import id.desainajadulu.core.data.penawaran.PenyimpanDrafInquiry
import id.desainajadulu.core.data.penawaran.PenyimpanDrafMemori
import id.desainajadulu.core.desain.TokenDad
import id.desainajadulu.core.desain.komponen.BilahAtas
import id.desainajadulu.core.desain.komponen.DialogKonfirmasi
import id.desainajadulu.core.desain.komponen.HostSnackbarDad
import id.desainajadulu.core.desain.komponen.KartuDad
import id.desainajadulu.core.desain.komponen.KerangkaMemuat
import id.desainajadulu.core.desain.komponen.KolomTeks
import id.desainajadulu.core.desain.komponen.LayarGalat
import id.desainajadulu.core.desain.komponen.TombolKedua
import id.desainajadulu.core.desain.komponen.TombolTeks
import id.desainajadulu.core.desain.komponen.TombolUtama
import id.desainajadulu.fitur.penawaran.R

const val TAG_INQUIRY = "inquiry-baru"
const val TAG_LANJUT_INQUIRY = "inquiry-lanjut"

private val TINGGI_PENANDA = TokenDad.Jarak.j1

/**
 * Formulir inquiry baru tiga langkah (F-030; PSN-10; desain Stitch `docs/desain/stitch/TASK-039.md`):
 * pelanggan → kebutuhan → item. Isian tersimpan otomatis di HP, jadi tombol kembali di langkah pertama menutup
 * layar tanpa dialog dan draf tetap ada ([onTutup] menerima `true` bila ada draf yang disimpan).
 */
@Composable
fun LayarInquiryBaru(
    onTutup: (drafDisimpan: Boolean) -> Unit,
    onSelesai: (idInquiry: String) -> Unit,
    onTambahPelanggan: () -> Unit,
    repositori: PenawaranRepository? = null,
    pelanggan: PelangganRepository? = null,
    katalog: KatalogRepository? = null,
    penyimpan: PenyimpanDrafInquiry? = null,
    model: InquiryViewModel = viewModel(
        key = "inquiry-baru",
        factory = viewModelFactory {
            initializer {
                InquiryViewModel(
                    repositori ?: FakePenawaranRepository(),
                    pelanggan ?: FakePelangganRepository(),
                    katalog ?: FakeKatalogRepository(),
                    penyimpan ?: PenyimpanDrafMemori()
                )
            }
        }
    )
) {
    val keadaan by model.keadaan.collectAsStateWithLifecycle()
    val snackbar = remember { SnackbarHostState() }
    var dialogBuang by rememberSaveable { mutableStateOf(false) }
    val kembali = { if (!model.mundur()) onTutup(!keadaan.draf.kosong) }
    val pesanPulih = stringResource(R.string.inquiry_draf_dipulihkan)
    BackHandler(enabled = keadaan.selesai == null) { kembali() }
    LaunchedEffect(keadaan.selesai) { keadaan.selesai?.let(onSelesai) }
    LaunchedEffect(keadaan.dipulihkan) {
        if (keadaan.dipulihkan) {
            model.sudahMemberiTahuPemulihan()
            snackbar.showSnackbar(pesanPulih)
        }
    }
    Box(Modifier.fillMaxSize()) {
        Column(Modifier.fillMaxSize().imePadding().testTag(TAG_INQUIRY)) {
            BilahAtas(judul = stringResource(R.string.inquiry_judul), onKembali = kembali) {
                if (!keadaan.draf.kosong) {
                    TombolTeks(teks = stringResource(R.string.inquiry_buang_draf), onKlik = { dialogBuang = true })
                }
            }
            PenandaLangkah(keadaan.draf.langkah, keadaan)
            Column(
                Modifier
                    .weight(1f)
                    .verticalScroll(rememberScrollState())
                    .padding(TokenDad.Jarak.j4)
                    .widthIn(max = LEBAR_ISI_MAKSIMAL),
                verticalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j4)
            ) {
                when (keadaan.draf.langkah) {
                    LANGKAH_PELANGGAN -> LangkahPelanggan(keadaan, model, onTambahPelanggan)
                    LANGKAH_KEBUTUHAN -> LangkahKebutuhan(keadaan, model)
                    else -> LangkahItem(keadaan, model)
                }
            }
            BilahAksiInquiry(keadaan, onKembali = kembali, onLanjut = model::lanjut)
        }
        HostSnackbarDad(snackbar, Modifier.align(Alignment.BottomCenter))
    }
    if (dialogBuang) {
        DialogKonfirmasi(
            judul = stringResource(R.string.inquiry_buang_draf_judul),
            isi = stringResource(R.string.inquiry_buang_draf_isi),
            teksKonfirmasi = stringResource(R.string.inquiry_buang_draf),
            onKonfirmasi = {
                dialogBuang = false
                model.buangDraf()
            },
            onTutup = { dialogBuang = false }
        )
    }
}

/** Tiga ruas penanda langkah; pembaca layar membacakan "Langkah 2 dari 3" dan keadaan tiap langkah. */
@Composable
private fun PenandaLangkah(langkah: Int, keadaan: KeadaanInquiry) {
    val nama = listOf(
        stringResource(R.string.inquiry_langkah_pelanggan),
        stringResource(R.string.inquiry_langkah_kebutuhan),
        stringResource(R.string.inquiry_langkah_item)
    )
    val status = nama.mapIndexed { i, n ->
        when {
            i + 1 < langkah -> stringResource(R.string.inquiry_langkah_selesai, n)
            i + 1 == langkah -> stringResource(R.string.inquiry_langkah_aktif, n)
            else -> stringResource(R.string.inquiry_langkah_belum, n)
        }
    }
    val judul = stringResource(R.string.inquiry_langkah_ke, langkah)
    Column(
        Modifier
            .fillMaxWidth()
            .padding(horizontal = TokenDad.Jarak.j4, vertical = TokenDad.Jarak.j2)
            .semantics(mergeDescendants = true) { contentDescription = "$judul. ${status.joinToString(". ")}" }
    ) {
        Row(horizontalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j1)) {
            repeat(nama.size) { i ->
                val warna = if (i + 1 <=
                    langkah
                ) {
                    MaterialTheme.colorScheme.primary
                } else {
                    MaterialTheme.colorScheme.outlineVariant
                }
                Box(
                    Modifier
                        .weight(1f)
                        .height(TINGGI_PENANDA)
                        .background(warna, RoundedCornerShape(TINGGI_PENANDA))
                )
            }
        }
        Row(Modifier.fillMaxWidth().padding(top = TokenDad.Jarak.j1)) {
            Text(
                "$judul · ${nama[langkah - 1]}",
                style = MaterialTheme.typography.labelMedium,
                modifier = Modifier.weight(1f)
            )
            if (!keadaan.draf.kosong) {
                Text(stringResource(R.string.inquiry_draf_otomatis), style = MaterialTheme.typography.labelSmall)
            }
        }
    }
}

@Composable
private fun BilahAksiInquiry(keadaan: KeadaanInquiry, onKembali: () -> Unit, onLanjut: () -> Unit) {
    val langkah = keadaan.draf.langkah
    val adaGalat = keadaan.galatTampil(langkah)?.adaDiLangkah(langkah) == true
    Column(Modifier.fillMaxWidth()) {
        HorizontalDivider()
        Column(Modifier.padding(TokenDad.Jarak.j4), verticalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j2)) {
            keadaan.galatKirim?.let { TeksGalat(pesanGalat(it)) }
            if (adaGalat) TeksGalat(stringResource(R.string.inquiry_perbaiki_isian))
            Row(horizontalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j2)) {
                if (langkah > LANGKAH_PELANGGAN) {
                    TombolKedua(
                        teks = stringResource(R.string.inquiry_kembali),
                        onKlik = onKembali,
                        aktif = !keadaan.mengirim,
                        modifier = Modifier.weight(1f)
                    )
                }
                TombolUtama(
                    teks = stringResource(
                        when (langkah) {
                            LANGKAH_PELANGGAN -> R.string.inquiry_lanjut_kebutuhan
                            LANGKAH_KEBUTUHAN -> R.string.inquiry_lanjut_item
                            else -> R.string.inquiry_simpan_buat_penawaran
                        }
                    ),
                    onKlik = onLanjut,
                    memuat = keadaan.mengirim,
                    modifier = Modifier.weight(2f).testTag(TAG_LANJUT_INQUIRY)
                )
            }
        }
    }
}

// ---------------------------------------------------------------------------------------------
// Langkah 1: pelanggan
// ---------------------------------------------------------------------------------------------

@Composable
private fun LangkahPelanggan(keadaan: KeadaanInquiry, model: InquiryViewModel, onTambahPelanggan: () -> Unit) {
    val terpilih = keadaan.draf.pelanggan
    if (terpilih != null) {
        JudulBagian(stringResource(R.string.inquiry_pelanggan_terpilih))
        KartuDad {
            Row(verticalAlignment = Alignment.CenterVertically) {
                Column(Modifier.weight(1f)) {
                    Text(terpilih.nama, style = MaterialTheme.typography.titleMedium)
                    terpilih.namaUsaha?.let { Text(it, style = MaterialTheme.typography.bodyMedium) }
                }
                TombolTeks(teks = stringResource(R.string.inquiry_ganti_pelanggan), onKlik = {
                    model.pilihPelanggan(null)
                })
            }
        }
        return
    }
    val kata = rememberTextFieldState(keadaan.kataCari)
    Selaraskan(kata) { if (it != model.keadaan.value.kataCari) model.cariPelanggan(it) }
    KolomTeks(
        status = kata,
        label = stringResource(R.string.inquiry_cari_pelanggan),
        petunjuk = stringResource(R.string.inquiry_cari_pelanggan_petunjuk),
        memuat = keadaan.memuatPelanggan,
        pesanGalat = keadaan.galatTampil(LANGKAH_PELANGGAN)?.pelanggan?.let {
            stringResource(R.string.inquiry_pilih_pelanggan_dulu)
        }
    )
    when {
        keadaan.galatPelanggan != null -> LayarGalat(
            judul = pesanGalat(checkNotNull(keadaan.galatPelanggan)),
            keterangan = "",
            onCobaLagi = { model.cariPelanggan(keadaan.kataCari) }
        )
        keadaan.memuatPelanggan && keadaan.hasilPelanggan.isEmpty() -> KerangkaMemuat(jumlahBaris = 3)
        keadaan.hasilPelanggan.isEmpty() -> Text(stringResource(R.string.inquiry_pelanggan_kosong))
        else -> keadaan.hasilPelanggan.forEach { KartuPelanggan(it) { model.pilihPelanggan(it) } }
    }
    TombolKedua(
        teks = stringResource(R.string.inquiry_tambah_pelanggan),
        onKlik = onTambahPelanggan,
        modifier = Modifier.fillMaxWidth()
    )
}

@Composable
private fun KartuPelanggan(p: RingkasanPelanggan, onPilih: () -> Unit) {
    KartuDad(onKlik = onPilih, modifier = Modifier.fillMaxWidth()) {
        Text(p.nama, style = MaterialTheme.typography.titleMedium)
        Text(
            listOfNotNull(p.namaUsaha, "+${p.whatsapp}").joinToString(" · "),
            style = MaterialTheme.typography.bodyMedium
        )
    }
}

// ---------------------------------------------------------------------------------------------
// Langkah 2: kebutuhan
// ---------------------------------------------------------------------------------------------

@Composable
private fun LangkahKebutuhan(keadaan: KeadaanInquiry, model: InquiryViewModel) {
    val d = keadaan.draf
    val galat = keadaan.galatTampil(LANGKAH_KEBUTUHAN)
    PilihanChip(
        judul = stringResource(R.string.inquiry_kanal),
        kode = SumberPelanggan.SEMUA,
        terpilih = setOfNotNull(d.kanal),
        label = { labelKanal(it) },
        galat = galat?.kanal?.let { stringResource(R.string.inquiry_galat_pilih_kanal) },
        onPilih = { kode -> model.ubah { it.copy(kanal = kode) } }
    )
    PilihanChip(
        judul = stringResource(R.string.inquiry_jalur),
        petunjuk = stringResource(R.string.inquiry_jalur_petunjuk),
        kode = JalurPenawaran.SEMUA,
        terpilih = d.jalur.toSet(),
        label = { labelJalur(it) },
        galat = galat?.jalur?.let { stringResource(R.string.inquiry_galat_pilih_jalur) },
        onPilih = model::alihJalur
    )
    val kebutuhan = rememberTextFieldState(d.kebutuhan)
    Selaraskan(kebutuhan) { t -> model.ubah { it.copy(kebutuhan = t) } }
    KolomTeks(
        status = kebutuhan,
        label = stringResource(R.string.inquiry_kebutuhan),
        petunjuk = stringResource(R.string.inquiry_kebutuhan_petunjuk),
        satuBaris = false,
        pesanGalat = galat?.kebutuhan?.let { pesanGalatIsian(it, R.string.inquiry_galat_kebutuhan_pendek) }
    )
    if (JalurPenawaran.PROYEK in d.jalur) BagianSurvei(keadaan, model)
    KolomTanggal(
        label = stringResource(R.string.inquiry_tenggat),
        nilai = d.tenggat,
        onPilih = { t -> model.ubah { it.copy(tenggat = t) } }
    )
}

/** Survei lokasi hanya untuk Jalur Proyek; alamat, tanggal, dan jam wajib bila diaktifkan. */
@Composable
private fun BagianSurvei(keadaan: KeadaanInquiry, model: InquiryViewModel) {
    val d = keadaan.draf
    val galat = keadaan.galatTampil(LANGKAH_KEBUTUHAN)
    val judulSurvei = stringResource(R.string.inquiry_perlu_survei)
    Row(
        Modifier
            .fillMaxWidth()
            .semantics(mergeDescendants = true) {
                toggleableState = ToggleableState(d.perluSurvei)
                contentDescription = judulSurvei
            },
        verticalAlignment = Alignment.CenterVertically
    ) {
        Column(Modifier.weight(1f)) {
            Text(judulSurvei, style = MaterialTheme.typography.titleSmall)
            Text(stringResource(R.string.inquiry_perlu_survei_petunjuk), style = MaterialTheme.typography.bodySmall)
        }
        Switch(checked = d.perluSurvei, onCheckedChange = { b -> model.ubah { it.copy(perluSurvei = b) } })
    }
    if (!d.perluSurvei) return
    val alamat = rememberTextFieldState(d.alamatSurvei)
    val tautan = rememberTextFieldState(d.tautanMapsSurvei)
    val jam = rememberTextFieldState(d.jamSurvei)
    Selaraskan(alamat) { t -> model.ubah { it.copy(alamatSurvei = t) } }
    Selaraskan(tautan) { t -> model.ubah { it.copy(tautanMapsSurvei = t) } }
    Selaraskan(jam) { t -> model.ubah { it.copy(jamSurvei = t) } }
    KolomTeks(
        status = alamat,
        label = stringResource(R.string.inquiry_alamat_survei),
        satuBaris = false,
        pesanGalat = galat?.alamatSurvei?.let { pesanGalatIsian(it, R.string.inquiry_galat_alamat) }
    )
    KolomTeks(
        status = tautan,
        label = stringResource(R.string.inquiry_tautan_maps),
        opsiKeyboard = KeyboardOptions(keyboardType = KeyboardType.Uri),
        pesanGalat = galat?.tautanMaps?.let { pesanGalatIsian(it) }
    )
    Row(horizontalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j2)) {
        KolomTanggal(
            label = stringResource(R.string.inquiry_tanggal_survei),
            nilai = d.tanggalSurvei,
            onPilih = { t -> model.ubah { it.copy(tanggalSurvei = t) } },
            galat = galat?.tanggalSurvei?.let { stringResource(R.string.inquiry_galat_tanggal) },
            modifier = Modifier.weight(1f)
        )
        KolomTeks(
            status = jam,
            label = stringResource(R.string.inquiry_jam_survei),
            petunjuk = stringResource(R.string.inquiry_jam_survei_petunjuk),
            opsiKeyboard = KeyboardOptions(keyboardType = KeyboardType.Number),
            pesanGalat = galat?.jamSurvei?.let { pesanGalatIsian(it) },
            modifier = Modifier.weight(1f)
        )
    }
}
