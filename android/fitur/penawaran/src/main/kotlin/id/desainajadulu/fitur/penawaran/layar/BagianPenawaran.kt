package id.desainajadulu.fitur.penawaran.layar

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.text.input.rememberTextFieldState
import androidx.compose.material3.Checkbox
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.key
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.role
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.semantics.toggleableState
import androidx.compose.ui.state.ToggleableState
import androidx.compose.ui.text.input.KeyboardType
import id.desainajadulu.core.data.penawaran.JalurPenawaran
import id.desainajadulu.core.data.penawaran.JenisDiskon
import id.desainajadulu.core.desain.R as RDesain
import id.desainajadulu.core.desain.TokenDad
import id.desainajadulu.core.desain.komponen.FormatRupiah
import id.desainajadulu.core.desain.komponen.KartuDad
import id.desainajadulu.core.desain.komponen.KolomRupiah
import id.desainajadulu.core.desain.komponen.KolomTeks
import id.desainajadulu.core.desain.komponen.TombolIkon
import id.desainajadulu.core.desain.komponen.TombolTeks
import id.desainajadulu.fitur.penawaran.R

const val TAG_TAMBAH_TERMIN = "penawaran-tambah-termin"
const val TAG_TAMBAH_BIAYA = "penawaran-tambah-biaya"

private const val DISKON_TANPA = "TANPA"

/** Baris dari item inquiry: harga satuan per baris ditulis staf (harga MANUAL, keputusan N47). */
@Composable
internal fun BagianBaris(form: FormPenawaran, galat: GalatPenawaran?, model: PenawaranViewModel) {
    JudulBagian(stringResource(R.string.penawaran_item_judul, form.baris.size))
    form.baris.forEachIndexed { i, b ->
        val gantiBaris = { ubah: (BarisForm) -> BarisForm ->
            model.ubah { f -> f.copy(baris = f.baris.mapIndexed { j, x -> if (j == i) ubah(x) else x }) }
        }
        KartuDad(modifier = Modifier.fillMaxWidth()) {
            Column(verticalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j2)) {
                Text(b.deskripsi, style = MaterialTheme.typography.titleSmall)
                val ukuran = b.ukuran?.let {
                    " · " +
                        stringResource(R.string.inquiry_item_ukuran, it.lebarCm, it.tinggiCm)
                }
                Text(
                    stringResource(R.string.inquiry_item_ringkas, labelJalur(b.jalur), b.jumlah, b.satuan) +
                        ukuran.orEmpty(),
                    style = MaterialTheme.typography.bodySmall
                )
                KolomRupiah(
                    nilai = b.hargaSatuanRp,
                    onNilaiBerubah = { h -> gantiBaris { it.copy(hargaSatuanRp = h) } },
                    label = stringResource(R.string.penawaran_harga_satuan),
                    petunjuk = stringResource(R.string.penawaran_harga_satuan_petunjuk, b.satuan),
                    pesanGalat = stringResource(R.string.penawaran_galat_harga).takeIf {
                        galat?.harga?.contains(i) ==
                            true
                    }
                )
                val spesifikasi = rememberTextFieldState(b.spesifikasi)
                Selaraskan(spesifikasi) { t -> gantiBaris { it.copy(spesifikasi = t) } }
                KolomTeks(
                    status = spesifikasi,
                    label = stringResource(R.string.penawaran_spesifikasi),
                    satuBaris = false
                )
                Text(
                    stringResource(
                        R.string.penawaran_subtotal_baris,
                        FormatRupiah.teks(
                            (b.hargaSatuanRp ?: 0) * b.jumlah
                        )
                    ),
                    style = MaterialTheme.typography.titleSmall
                )
            }
        }
    }
}

@Composable
internal fun BagianBiaya(form: FormPenawaran, galat: GalatPenawaran?, model: PenawaranViewModel) {
    JudulBagian(stringResource(R.string.penawaran_biaya_tambahan))
    form.biaya.forEach { b ->
        key(b.kunci) {
            val gantiBiaya = { ubah: (BiayaForm) -> BiayaForm ->
                model.ubah { f -> f.copy(biaya = f.biaya.map { if (it.kunci == b.kunci) ubah(it) else it }) }
            }
            val deskripsi = rememberTextFieldState(b.deskripsi)
            Selaraskan(deskripsi) { t -> gantiBiaya { it.copy(deskripsi = t) } }
            val salah = galat?.biaya?.contains(b.kunci) == true
            Row(verticalAlignment = Alignment.Top, horizontalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j2)) {
                KolomTeks(
                    status = deskripsi,
                    label = stringResource(R.string.penawaran_deskripsi_biaya),
                    pesanGalat = stringResource(R.string.inquiry_galat_wajib).takeIf {
                        salah &&
                            b.deskripsi.trim().length < 2
                    },
                    modifier = Modifier.weight(1f)
                )
                KolomRupiah(
                    nilai = b.nominalRp,
                    onNilaiBerubah = { n -> gantiBiaya { it.copy(nominalRp = n) } },
                    label = stringResource(R.string.penawaran_nominal),
                    pesanGalat = stringResource(R.string.inquiry_galat_wajib).takeIf {
                        salah && (b.nominalRp ?: 0) < 1
                    },
                    modifier = Modifier.weight(1f)
                )
                TombolIkon(
                    ikon = painterResource(RDesain.drawable.dad_ikon_tutup),
                    label = stringResource(R.string.penawaran_hapus),
                    onKlik = { model.hapusBiaya(b.kunci) }
                )
            }
        }
    }
    TombolTeks(
        teks = stringResource(R.string.penawaran_tambah_biaya),
        onKlik = model::tambahBiaya,
        modifier = Modifier.testTag(TAG_TAMBAH_BIAYA)
    )
}

/** Diskon Rp atau %; setiap diskon butuh alasan dan persetujuan internal sebelum penawaran bisa dikirim. */
@Composable
internal fun BagianDiskon(form: FormPenawaran, galat: GalatPenawaran?, model: PenawaranViewModel) {
    val d = form.diskon
    val labelTanpa = stringResource(R.string.penawaran_tanpa_diskon)
    val labelRp = stringResource(R.string.penawaran_diskon_rupiah)
    val labelPersen = stringResource(R.string.penawaran_diskon_persen)
    PilihanChip(
        judul = stringResource(R.string.penawaran_diskon),
        petunjuk = stringResource(R.string.penawaran_diskon_aturan),
        kode = listOf(DISKON_TANPA, JenisDiskon.NOMINAL, JenisDiskon.PERSEN),
        terpilih = setOf(d.jenis ?: DISKON_TANPA),
        label = {
            when (it) {
                JenisDiskon.NOMINAL -> labelRp
                JenisDiskon.PERSEN -> labelPersen
                else -> labelTanpa
            }
        },
        galat = null,
        onPilih = { kode ->
            model.ubah {
                it.copy(
                    diskon = it.diskon.copy(
                        jenis = kode.takeUnless { k ->
                            k ==
                                DISKON_TANPA
                        }
                    )
                )
            }
        }
    )
    if (d.jenis == null) return
    val g = galat?.diskon
    if (d.jenis == JenisDiskon.NOMINAL) {
        KolomRupiah(
            nilai = d.nominalRp,
            onNilaiBerubah = { n -> model.ubah { it.copy(diskon = it.diskon.copy(nominalRp = n)) } },
            label = stringResource(R.string.penawaran_diskon_nominal),
            pesanGalat = stringResource(R.string.penawaran_galat_diskon).takeIf { g == GalatDiskon.NILAI }
        )
    } else {
        val persen = rememberTextFieldState(d.persen)
        Selaraskan(persen) { t -> model.ubah { it.copy(diskon = it.diskon.copy(persen = t)) } }
        KolomTeks(
            status = persen,
            label = stringResource(R.string.penawaran_diskon_persen_label),
            petunjuk = stringResource(R.string.penawaran_diskon_persen_petunjuk),
            opsiKeyboard = KeyboardOptions(keyboardType = KeyboardType.Decimal),
            pesanGalat = stringResource(R.string.penawaran_galat_persen).takeIf { g == GalatDiskon.PERSEN }
        )
    }
    val alasan = rememberTextFieldState(d.alasan)
    Selaraskan(alasan) { t -> model.ubah { it.copy(diskon = it.diskon.copy(alasan = t)) } }
    KolomTeks(
        status = alasan,
        label = stringResource(R.string.penawaran_alasan_diskon),
        satuBaris = false,
        pesanGalat = stringResource(R.string.penawaran_galat_alasan).takeIf { g == GalatDiskon.ALASAN }
    )
}

/** Termin pembayaran: total wajib 100%; Jalur Proyek bisa meminta foto bukti per tahap (PNW-05). */
@Composable
internal fun BagianTermin(form: FormPenawaran, keadaan: KeadaanPenawaran, model: PenawaranViewModel) {
    val galat = keadaan.galatTampil
    val proyek = form.baris.any { it.jalur == JalurPenawaran.PROYEK }
    val totalBp = form.termin.sumOf { bacaPersen(it.persen) ?: 0 }
    JudulBagian(stringResource(R.string.penawaran_termin))
    if (proyek) Text(stringResource(R.string.penawaran_termin_proyek), style = MaterialTheme.typography.bodySmall)
    form.termin.forEachIndexed { i, t ->
        key(t.kunci) {
            KartuTermin(
                t,
                keadaan.ringkasan?.terminRp?.getOrNull(i),
                proyek,
                galat?.termin?.contains(t.kunci) == true,
                model
            )
        }
    }
    Row(verticalAlignment = Alignment.CenterVertically) {
        Text(
            stringResource(R.string.penawaran_termin_total, persenTeks(totalBp)),
            style = MaterialTheme.typography.titleSmall,
            modifier = Modifier.weight(1f)
        )
        TombolTeks(
            teks = stringResource(R.string.penawaran_tambah_termin),
            onKlik = model::tambahTermin,
            modifier = Modifier.testTag(TAG_TAMBAH_TERMIN)
        )
    }
    if (galat?.totalTermin == true) TeksGalat(stringResource(R.string.penawaran_galat_termin))
}

@Composable
private fun KartuTermin(t: TerminForm, nominalRp: Long?, proyek: Boolean, salah: Boolean, model: PenawaranViewModel) {
    val gantiTermin = { ubah: (TerminForm) -> TerminForm ->
        model.ubah { f -> f.copy(termin = f.termin.map { if (it.kunci == t.kunci) ubah(it) else it }) }
    }
    val nama = rememberTextFieldState(t.nama)
    val persen = rememberTextFieldState(t.persen)
    val syarat = rememberTextFieldState(t.syarat)
    Selaraskan(nama) { v -> gantiTermin { it.copy(nama = v) } }
    Selaraskan(persen) { v -> gantiTermin { it.copy(persen = v) } }
    Selaraskan(syarat) { v -> gantiTermin { it.copy(syarat = v) } }
    KartuDad(modifier = Modifier.fillMaxWidth()) {
        Column(verticalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j2)) {
            Row(verticalAlignment = Alignment.Top, horizontalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j2)) {
                KolomTeks(
                    status = nama,
                    label = stringResource(R.string.penawaran_nama_termin),
                    pesanGalat = stringResource(R.string.inquiry_galat_wajib).takeIf {
                        salah && t.nama.trim().length < 2
                    },
                    modifier = Modifier.weight(2f)
                )
                KolomTeks(
                    status = persen,
                    label = stringResource(R.string.penawaran_persen_termin),
                    opsiKeyboard = KeyboardOptions(keyboardType = KeyboardType.Decimal),
                    pesanGalat = stringResource(R.string.penawaran_galat_persen).takeIf {
                        salah &&
                            bacaPersen(t.persen) == null
                    },
                    modifier = Modifier.weight(1f)
                )
                TombolIkon(
                    ikon = painterResource(RDesain.drawable.dad_ikon_tutup),
                    label = stringResource(R.string.penawaran_hapus),
                    onKlik = { model.hapusTermin(t.kunci) }
                )
            }
            nominalRp?.let { Text(FormatRupiah.teks(it), style = MaterialTheme.typography.titleSmall) }
            if (proyek) {
                KolomTeks(status = syarat, label = stringResource(R.string.penawaran_syarat_termin), satuBaris = false)
                KotakCentang(
                    teks = stringResource(R.string.penawaran_foto_bukti),
                    dicentang = t.wajibFotoBukti,
                    onUbah = { b -> gantiTermin { it.copy(wajibFotoBukti = b) } }
                )
            }
        }
    }
}

@Composable
private fun KotakCentang(teks: String, dicentang: Boolean, onUbah: (Boolean) -> Unit) {
    Row(
        Modifier.semantics(mergeDescendants = true) {
            role = Role.Checkbox
            toggleableState = ToggleableState(dicentang)
        },
        verticalAlignment = Alignment.CenterVertically
    ) {
        Checkbox(checked = dicentang, onCheckedChange = onUbah)
        Text(teks, style = MaterialTheme.typography.bodyMedium)
    }
}

/** Masa berlaku, ketentuan (PNW-01), dan catatan untuk pelanggan. */
@Composable
internal fun BagianKetentuan(form: FormPenawaran, galat: GalatPenawaran?, model: PenawaranViewModel) {
    JudulBagian(stringResource(R.string.penawaran_ketentuan))
    KolomTanggal(
        label = stringResource(R.string.penawaran_masa_berlaku),
        nilai = form.berlakuSampai,
        onPilih = { t -> model.ubah { it.copy(berlakuSampai = t) } }
    )
    val estimasi = rememberTextFieldState(form.estimasi)
    val revisi = rememberTextFieldState(form.jatahRevisi)
    val pengecualian = rememberTextFieldState(form.pengecualian)
    val garansi = rememberTextFieldState(form.garansi)
    val pembatalan = rememberTextFieldState(form.pembatalan)
    val catatan = rememberTextFieldState(form.catatan)
    Selaraskan(estimasi) { v -> model.ubah { it.copy(estimasi = v) } }
    Selaraskan(revisi) { v -> model.ubah { it.copy(jatahRevisi = v) } }
    Selaraskan(pengecualian) { v -> model.ubah { it.copy(pengecualian = v) } }
    Selaraskan(garansi) { v -> model.ubah { it.copy(garansi = v) } }
    Selaraskan(pembatalan) { v -> model.ubah { it.copy(pembatalan = v) } }
    Selaraskan(catatan) { v -> model.ubah { it.copy(catatan = v) } }
    KolomTeks(estimasi, stringResource(R.string.penawaran_estimasi))
    KolomTeks(
        status = revisi,
        label = stringResource(R.string.penawaran_jatah_revisi),
        opsiKeyboard = KeyboardOptions(keyboardType = KeyboardType.Number),
        pesanGalat = stringResource(R.string.penawaran_galat_revisi).takeIf { galat?.jatahRevisi == true }
    )
    KolomTeks(pengecualian, stringResource(R.string.penawaran_pengecualian), satuBaris = false)
    KolomTeks(garansi, stringResource(R.string.penawaran_garansi), satuBaris = false)
    KolomTeks(pembatalan, stringResource(R.string.penawaran_pembatalan), satuBaris = false)
    KolomTeks(catatan, stringResource(R.string.penawaran_catatan), satuBaris = false)
}
