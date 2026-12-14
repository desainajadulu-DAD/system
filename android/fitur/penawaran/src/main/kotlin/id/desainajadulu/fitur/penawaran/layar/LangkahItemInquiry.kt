package id.desainajadulu.fitur.penawaran.layar

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.text.input.rememberTextFieldState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.unit.dp
import id.desainajadulu.core.data.katalog.DetailProduk
import id.desainajadulu.core.data.katalog.HasilKalkulator
import id.desainajadulu.core.data.katalog.MasukanKalkulator
import id.desainajadulu.core.data.katalog.VarianProduk
import id.desainajadulu.core.data.katalog.dihitungDariLuas
import id.desainajadulu.core.data.katalog.hitungHarga
import id.desainajadulu.core.data.penawaran.DrafItemInquiry
import id.desainajadulu.core.desain.R as RDesain
import id.desainajadulu.core.desain.TokenDad
import id.desainajadulu.core.desain.komponen.FormatRupiah
import id.desainajadulu.core.desain.komponen.KartuDad
import id.desainajadulu.core.desain.komponen.KerangkaMemuat
import id.desainajadulu.core.desain.komponen.KolomTeks
import id.desainajadulu.core.desain.komponen.LembarBawahDad
import id.desainajadulu.core.desain.komponen.TombolIkon
import id.desainajadulu.core.desain.komponen.TombolKedua
import id.desainajadulu.core.desain.komponen.TombolTeks
import id.desainajadulu.core.desain.komponen.TombolUtama
import id.desainajadulu.fitur.penawaran.R

const val TAG_TAMBAH_KATALOG = "inquiry-tambah-katalog"
const val TAG_TAMBAH_CUSTOM = "inquiry-tambah-custom"
const val TAG_TAMBAH_KE_INQUIRY = "inquiry-tambah-ke-inquiry"

private const val SATUAN_BAWAAN = "pcs"
private val TINGGI_LEMBAR_MAKS = 560.dp

private enum class Lembar { TIDAK_ADA, KATALOG, CUSTOM }

// ---------------------------------------------------------------------------------------------
// Langkah 3: item
// ---------------------------------------------------------------------------------------------

@Composable
internal fun LangkahItem(keadaan: KeadaanInquiry, model: InquiryViewModel) {
    var lembar by rememberSaveable { mutableStateOf(Lembar.TIDAK_ADA) }
    val item = keadaan.draf.item
    JudulBagian(stringResource(R.string.inquiry_item_judul, item.size))
    if (item.isEmpty()) Text(stringResource(R.string.inquiry_item_kosong), style = MaterialTheme.typography.bodyMedium)
    item.forEach { KartuItemInquiry(it, onHapus = { model.hapusItem(it.kunci) }) }
    keadaan.galatTampil(LANGKAH_ITEM)?.item?.let { TeksGalat(stringResource(R.string.inquiry_galat_item_kosong)) }
    Row(horizontalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j2)) {
        TombolKedua(
            teks = stringResource(R.string.inquiry_tambah_katalog),
            onKlik = { lembar = Lembar.KATALOG },
            modifier = Modifier.weight(1f).testTag(TAG_TAMBAH_KATALOG)
        )
        TombolKedua(
            teks = stringResource(R.string.inquiry_tambah_custom),
            onKlik = { lembar = Lembar.CUSTOM },
            modifier = Modifier.weight(1f).testTag(TAG_TAMBAH_CUSTOM)
        )
    }
    val tutup = {
        lembar = Lembar.TIDAK_ADA
        model.bukaProduk(null)
    }
    val tambah = { baru: DrafItemInquiry ->
        model.tambahItem(baru)
        tutup()
    }
    when (lembar) {
        Lembar.TIDAK_ADA -> Unit
        Lembar.CUSTOM -> LembarBawahDad(judul = stringResource(R.string.inquiry_custom_judul), onTutup = tutup) {
            IsianItem(produk = null, jalurBoleh = keadaan.draf.jalur, onTambah = tambah)
        }
        Lembar.KATALOG -> LembarKatalog(keadaan, model, onTutup = tutup, onTambah = tambah)
    }
}

@Composable
private fun KartuItemInquiry(item: DrafItemInquiry, onHapus: () -> Unit) {
    KartuDad(modifier = Modifier.fillMaxWidth()) {
        Row(verticalAlignment = Alignment.CenterVertically) {
            Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j1)) {
                Text(item.deskripsi, style = MaterialTheme.typography.titleSmall)
                Text(
                    stringResource(R.string.inquiry_item_ringkas, labelJalur(item.jalur), item.jumlah, item.satuan),
                    style = MaterialTheme.typography.bodyMedium
                )
                val lebar = item.lebarCm
                val tinggi = item.tinggiCm
                if (lebar != null && tinggi != null) {
                    Text(
                        stringResource(R.string.inquiry_item_ukuran, lebar, tinggi),
                        style = MaterialTheme.typography.bodySmall
                    )
                }
                item.catatan.takeIf { it.isNotBlank() }?.let { Text(it, style = MaterialTheme.typography.bodySmall) }
            }
            TombolIkon(
                ikon = painterResource(RDesain.drawable.dad_ikon_tutup),
                label = stringResource(R.string.inquiry_hapus_item, item.deskripsi),
                onKlik = onHapus
            )
        }
    }
}

/** Lembar katalog: cari produk sesuai jalur inquiry, lalu buka kalkulatornya. */
@Composable
private fun LembarKatalog(
    keadaan: KeadaanInquiry,
    model: InquiryViewModel,
    onTutup: () -> Unit,
    onTambah: (DrafItemInquiry) -> Unit
) {
    val produk = keadaan.produk
    val judul = produk?.let { stringResource(R.string.inquiry_kalkulator_judul, it.produk.nama) }
        ?: stringResource(R.string.inquiry_tambah_katalog)
    LembarBawahDad(judul = judul, onTutup = onTutup) {
        when {
            keadaan.memuatProduk -> KerangkaMemuat(jumlahBaris = 4)
            produk != null -> {
                TombolTeks(teks = stringResource(R.string.inquiry_pilih_produk_lain), onKlik = {
                    model.bukaProduk(null)
                })
                IsianItem(produk = produk, jalurBoleh = keadaan.draf.jalur, onTambah = onTambah)
            }
            else -> DaftarProdukKatalog(keadaan, onPilih = model::bukaProduk)
        }
    }
}

@Composable
private fun DaftarProdukKatalog(keadaan: KeadaanInquiry, onPilih: (String) -> Unit) {
    val kata = rememberTextFieldState()
    val cari = kata.text.toString().trim()
    val cocok = keadaan.katalog.map { it.produk }.filter { p ->
        p.jalur in keadaan.draf.jalur &&
            p.status != STATUS_PRODUK_NONAKTIF &&
            (cari.isEmpty() || p.nama.contains(cari, ignoreCase = true) || p.kode.contains(cari, ignoreCase = true))
    }
    KolomTeks(status = kata, label = stringResource(R.string.inquiry_cari_katalog))
    Column(
        Modifier.heightIn(max = TINGGI_LEMBAR_MAKS).verticalScroll(rememberScrollState()).fillMaxWidth(),
        verticalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j2)
    ) {
        when {
            keadaan.memuatKatalog -> KerangkaMemuat(jumlahBaris = 4)
            cocok.isEmpty() -> Text(stringResource(R.string.inquiry_katalog_kosong))
            else -> cocok.forEach { p ->
                KartuDad(onKlik = { onPilih(p.kode) }, modifier = Modifier.fillMaxWidth()) {
                    Text(p.nama, style = MaterialTheme.typography.titleSmall)
                    Text("${p.kode} · ${labelJalur(p.jalur)}", style = MaterialTheme.typography.bodySmall)
                }
            }
        }
    }
}

// Produk nonaktif tidak ditawarkan lagi; produk draf boleh dipilih karena harga tetap ditulis di penawaran.
private const val STATUS_PRODUK_NONAKTIF = "NONAKTIF"

/**
 * Isian satu item. Dengan [produk]: varian dan ukuran dari katalog, estimasi dari kalkulator harga resmi
 * (hanya bila harga sudah disetujui; selain itu "harga lewat penawaran"). Tanpa [produk]: item custom.
 * Harga di inquiry hanya estimasi; harga yang mengikat ditulis di penawaran.
 */
@Composable
private fun IsianItem(produk: DetailProduk?, jalurBoleh: List<String>, onTambah: (DrafItemInquiry) -> Unit) {
    val p = produk?.produk
    val perLuas = p?.dihitungDariLuas() == true
    val varianAktif = p?.varian?.filter { it.aktif }.orEmpty()
    var idVarian by rememberSaveable(p?.kode) { mutableStateOf(varianAktif.firstOrNull()?.id) }
    var jalur by rememberSaveable(p?.kode) { mutableStateOf(p?.jalur ?: jalurBoleh.firstOrNull()) }
    var dicoba by rememberSaveable(p?.kode) { mutableStateOf(false) }
    val deskripsi = rememberTextFieldState(p?.nama.orEmpty())
    val lebar = rememberTextFieldState()
    val tinggi = rememberTextFieldState()
    val jumlah = rememberTextFieldState("1")
    val satuan = rememberTextFieldState(if (perLuas) SATUAN_BAWAAN else p?.satuanJual?.lowercase() ?: SATUAN_BAWAAN)
    val catatan = rememberTextFieldState()
    val angka = AngkaItem(angkaDari(lebar.text), angkaDari(tinggi.text), angkaDari(jumlah.text))
    val galat =
        periksaItem(deskripsi.text.toString(), angka.jumlah, satuan.text.toString(), perLuas, angka.lebar, angka.tinggi)
            ?: GalatIsian.WAJIB.takeIf { jalur == null || (p != null && idVarian == null) }

    Column(
        Modifier.heightIn(max = TINGGI_LEMBAR_MAKS).verticalScroll(rememberScrollState()),
        verticalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j3)
    ) {
        PilihanJalurVarian(
            jalurBoleh = jalurBoleh.takeIf { p == null }.orEmpty(),
            jalur = jalur,
            onJalur = { jalur = it },
            varian = varianAktif,
            idVarian = idVarian,
            onVarian = { idVarian = it }
        )
        KolomTeks(status = deskripsi, label = stringResource(R.string.inquiry_deskripsi_item))
        KolomAngkaItem(lebar, tinggi, jumlah, satuan)
        KolomTeks(status = catatan, label = stringResource(R.string.inquiry_catatan_item), satuBaris = false)
        if (produk != null) EstimasiKatalog(produk, idVarian, perLuas, angka)
        if (dicoba && galat != null) TeksGalat(stringResource(R.string.inquiry_perbaiki_isian))
        TombolUtama(
            teks = stringResource(R.string.inquiry_tambah_ke_inquiry),
            onKlik = {
                dicoba = true
                if (galat == null) {
                    onTambah(
                        itemDari(
                            checkNotNull(jalur),
                            p?.kode,
                            idVarian,
                            deskripsi.text,
                            angka,
                            satuan.text,
                            catatan.text
                        )
                    )
                }
            },
            modifier = Modifier.fillMaxWidth().testTag(TAG_TAMBAH_KE_INQUIRY)
        )
    }
}

/** Pilihan jalur (hanya item custom di inquiry gabungan) dan varian produk; disembunyikan bila cuma satu. */
@Composable
private fun PilihanJalurVarian(
    jalurBoleh: List<String>,
    jalur: String?,
    onJalur: (String) -> Unit,
    varian: List<VarianProduk>,
    idVarian: String?,
    onVarian: (String) -> Unit
) {
    if (jalurBoleh.size > 1) {
        PilihanChip(
            judul = stringResource(R.string.inquiry_jalur),
            kode = jalurBoleh,
            terpilih = setOfNotNull(jalur),
            label = { labelJalur(it) },
            galat = null,
            onPilih = onJalur
        )
    }
    if (varian.size > 1) {
        PilihanChip(
            judul = stringResource(R.string.inquiry_varian),
            kode = varian.map { it.id },
            terpilih = setOfNotNull(idVarian),
            label = { id -> varian.first { it.id == id }.nama },
            galat = null,
            onPilih = onVarian
        )
    }
}

@Suppress("LongParameterList")
private fun itemDari(
    jalur: String,
    kodeProduk: String?,
    idVarian: String?,
    deskripsi: CharSequence,
    angka: AngkaItem,
    satuan: CharSequence,
    catatan: CharSequence
) = DrafItemInquiry(
    kunci = 0,
    jalur = jalur,
    kodeProduk = kodeProduk,
    idVarian = idVarian.takeIf { kodeProduk != null },
    deskripsi = deskripsi.toString().trim(),
    lebarCm = angka.lebar.takeIf { angka.adaUkuran },
    tinggiCm = angka.tinggi.takeIf { angka.adaUkuran },
    jumlah = checkNotNull(angka.jumlah),
    satuan = satuan.toString().trim(),
    catatan = catatan.toString().trim()
)

private fun angkaDari(teks: CharSequence): Int? = teks.toString().toIntOrNull()

private data class AngkaItem(val lebar: Int?, val tinggi: Int?, val jumlah: Int?) {
    val adaUkuran: Boolean get() = (lebar ?: 0) >= 1 && (tinggi ?: 0) >= 1
}

@Composable
private fun KolomAngkaItem(
    lebar: androidx.compose.foundation.text.input.TextFieldState,
    tinggi: androidx.compose.foundation.text.input.TextFieldState,
    jumlah: androidx.compose.foundation.text.input.TextFieldState,
    satuan: androidx.compose.foundation.text.input.TextFieldState
) {
    val angka = KeyboardOptions(keyboardType = KeyboardType.Number)
    Row(horizontalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j2)) {
        KolomTeks(lebar, stringResource(R.string.inquiry_lebar), Modifier.weight(1f), opsiKeyboard = angka)
        KolomTeks(tinggi, stringResource(R.string.inquiry_tinggi), Modifier.weight(1f), opsiKeyboard = angka)
    }
    Row(horizontalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j2)) {
        KolomTeks(jumlah, stringResource(R.string.inquiry_jumlah), Modifier.weight(1f), opsiKeyboard = angka)
        KolomTeks(satuan, stringResource(R.string.inquiry_satuan), Modifier.weight(1f))
    }
}

@Composable
private fun EstimasiKatalog(produk: DetailProduk, idVarian: String?, perLuas: Boolean, angka: AngkaItem) {
    val berlaku = produk.hargaBerlaku
    if (berlaku == null || idVarian == null) {
        Text(stringResource(R.string.inquiry_harga_lewat_penawaran), style = MaterialTheme.typography.bodyMedium)
        return
    }
    val jumlah = (angka.jumlah ?: 0).toLong()
    val masukan = if (perLuas) {
        MasukanKalkulator.Luas(idVarian, (angka.lebar ?: 0).toLong(), (angka.tinggi ?: 0).toLong(), jumlah)
    } else {
        MasukanKalkulator.Jumlah(idVarian, jumlah)
    }
    val teks = when (val hasil = hitungHarga(produk.produk, berlaku, masukan)) {
        is HasilKalkulator.Berhasil -> stringResource(
            R.string.inquiry_estimasi_katalog,
            FormatRupiah.teks(hasil.totalRp)
        )
        is HasilKalkulator.Ditolak -> hasil.pesan
    }
    Text(teks, style = MaterialTheme.typography.titleSmall)
}
