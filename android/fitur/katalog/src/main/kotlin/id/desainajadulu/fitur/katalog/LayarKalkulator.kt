package id.desainajadulu.fitur.katalog

import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.core.tween
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.slideInVertically
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.text.input.TextFieldState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.FilterChip
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.runtime.snapshotFlow
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.LiveRegionMode
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.liveRegion
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.input.KeyboardType
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import id.desainajadulu.core.data.katalog.AturanPembulatan
import id.desainajadulu.core.data.katalog.Hitungan
import id.desainajadulu.core.data.katalog.MetodeHarga
import id.desainajadulu.core.data.katalog.Produk
import id.desainajadulu.core.data.katalog.Varian
import id.desainajadulu.core.desain.TokenDad
import id.desainajadulu.core.desain.komponen.KartuDad
import id.desainajadulu.core.desain.komponen.KerangkaMemuat
import id.desainajadulu.core.desain.komponen.KolomTeks
import id.desainajadulu.core.desain.komponen.LayarGalat
import id.desainajadulu.core.desain.komponen.TombolUtama
import id.desainajadulu.core.umum.formatRupiah

/** Kartu hasil masuk dari seperempat tingginya di bawah posisi akhir. */
private const val PEMBAGI_GESER_MASUK = 4

/**
 * Kalkulator harga satu produk (MST-07): pilih varian, isi ukuran (untuk harga per m²) dan jumlah, lalu Hitung.
 * Pesan galat tampil di dekat isiannya; pesan MOQ dan kelipatan berasal dari server. Hasil menampilkan total,
 * rinciannya, dan keterangan pembulatan; pembulatan sementara (keputusan N4) ditulis jelas.
 */
@Composable
fun LayarKalkulator(onKembali: () -> Unit, model: KalkulatorViewModel) {
    val keadaan by model.keadaanProduk.collectAsStateWithLifecycle()
    Column(Modifier.fillMaxSize()) {
        BilahAtasKatalog(judul = stringResource(R.string.kalkulator_judul), onKembali = onKembali)
        when (val k = keadaan) {
            KeadaanData.Memuat -> KerangkaMemuat(Modifier.padding(TokenDad.Jarak.j4), jumlahBaris = 4)
            is KeadaanData.Galat -> LayarGalat(keterangan = teksGalat(k.kode, k.pesan), onCobaLagi = model::muatUlang)
            is KeadaanData.Berhasil -> IsiKalkulator(k.data, model)
        }
    }
}

@Composable
private fun IsiKalkulator(produk: Produk, model: KalkulatorViewModel) {
    val varianId by model.varianId.collectAsStateWithLifecycle()
    val hasil by model.hasil.collectAsStateWithLifecycle()
    val varian = produk.varian.firstOrNull { it.id == varianId } ?: produk.varian.first()
    val perM2 = varian.harga?.metode == MetodeHarga.PER_M2
    val galat = hasil as? KeadaanHitung.Galat
    val galatUkuran = galat?.takeIf { it.bidang == BidangGalat.UKURAN }?.let { teksGalatHitung(it) }
    val galatJumlah = galat?.takeIf { it.bidang == BidangGalat.JUMLAH }?.let { teksGalatHitung(it) }
    val galatUmum = galat?.takeIf { it.bidang == BidangGalat.UMUM }?.let { teksGalatHitung(it) }

    Column(
        modifier = Modifier.fillMaxSize().verticalScroll(rememberScrollState()),
        horizontalAlignment = Alignment.CenterHorizontally
    ) {
        Column(
            modifier = Modifier.widthIn(max = LEBAR_ISI_MAKSIMAL).fillMaxWidth().padding(TokenDad.Jarak.j4),
            verticalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j3)
        ) {
            Text(produk.nama, style = MaterialTheme.typography.titleLarge, modifier = Modifier.semantics { heading() })
            PilihanVarian(produk.varian, varian.id, onPilih = model::pilihVarian)
            IsianKalkulator(model, perM2, produk.satuanJual, varian.moq, galatUkuran, galatJumlah)
            TombolUtama(
                teks = stringResource(R.string.kalkulator_hitung),
                onKlik = model::hitung,
                modifier = Modifier.fillMaxWidth(),
                aktif = varian.harga != null,
                memuat = hasil == KeadaanHitung.Menghitung,
                berhasil = hasil is KeadaanHitung.Berhasil,
                alasanNonaktif = stringResource(R.string.katalog_alasan_tanpa_harga)
            )
            if (galatUmum != null) {
                Text(
                    text = galatUmum,
                    style = MaterialTheme.typography.bodyMedium,
                    color = MaterialTheme.colorScheme.error,
                    modifier = Modifier.semantics { liveRegion = LiveRegionMode.Polite }
                )
            }
            HasilKalkulator(hasil)
        }
    }
}

/** Kartu hasil muncul dengan animasi penekanan (`arah-visual.md` bagian 6) dan hilang cepat saat isian berubah. */
@Composable
private fun HasilKalkulator(hasil: KeadaanHitung) {
    AnimatedVisibility(
        visible = hasil is KeadaanHitung.Berhasil,
        enter =
        fadeIn(tween(TokenDad.Animasi.PENEKANAN_MS, easing = TokenDad.Animasi.emphasizedDecelerate)) +
            slideInVertically(
                tween(TokenDad.Animasi.PENEKANAN_MS, easing = TokenDad.Animasi.emphasizedDecelerate)
            ) { it / PEMBAGI_GESER_MASUK },
        exit = fadeOut(tween(TokenDad.Animasi.MIKRO_MS, easing = TokenDad.Animasi.emphasizedAccelerate))
    ) {
        (hasil as? KeadaanHitung.Berhasil)?.let { KartuHasil(it.hitungan) }
    }
}

/** Isian ukuran (hanya untuk harga per m²) dan jumlah, dengan MOQ yang selalu terlihat. */
@Composable
private fun IsianKalkulator(
    model: KalkulatorViewModel,
    perM2: Boolean,
    satuan: String,
    moq: Int?,
    galatUkuran: String?,
    galatJumlah: String?
) {
    if (perM2) {
        Row(horizontalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j3)) {
            KolomAngka(
                nilai = model.lebar.collectAsStateWithLifecycle().value,
                onUbah = model::ubahLebar,
                label = stringResource(R.string.kalkulator_lebar),
                modifier = Modifier.weight(1f),
                // Pesan ukuran cukup sekali, di bawah lebar, agar tidak dibacakan dua kali.
                pesanGalat = galatUkuran
            )
            KolomAngka(
                nilai = model.tinggi.collectAsStateWithLifecycle().value,
                onUbah = model::ubahTinggi,
                label = stringResource(R.string.kalkulator_tinggi),
                modifier = Modifier.weight(1f)
            )
        }
    }
    KolomAngka(
        nilai = model.jumlah.collectAsStateWithLifecycle().value,
        onUbah = model::ubahJumlah,
        label = stringResource(R.string.kalkulator_jumlah, satuan),
        modifier = Modifier.fillMaxWidth(),
        pesanGalat = galatJumlah,
        akhir = true
    )
    // MOQ selalu terlihat (bukan placeholder yang hilang saat mengetik); disembunyikan saat ada galat jumlah.
    if (moq != null && galatJumlah == null) {
        Text(
            text = stringResource(R.string.katalog_moq, moq, satuan),
            style = MaterialTheme.typography.bodySmall,
            color = MaterialTheme.colorScheme.onSurfaceVariant
        )
    }
}

@Composable
private fun teksGalatHitung(galat: KeadaanHitung.Galat): String =
    galat.pesanLokal?.let { stringResource(it) } ?: teksGalat(galat.kode, galat.pesan)

@Composable
private fun PilihanVarian(varian: List<Varian>, terpilih: String, onPilih: (String) -> Unit) {
    if (varian.size < 2) return
    Text(
        text = stringResource(R.string.kalkulator_varian),
        style = MaterialTheme.typography.labelLarge,
        color = MaterialTheme.colorScheme.onSurfaceVariant
    )
    FlowRow(horizontalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j2)) {
        varian.forEach { v ->
            FilterChip(selected = v.id == terpilih, onClick = { onPilih(v.id) }, label = { Text(v.nama) })
        }
    }
}

/**
 * Kolom angka. Isinya disimpan ViewModel (SavedStateHandle); [TextFieldState] hanya cermin di layar,
 * disetel ulang dari ViewModel bila isinya disaring (misalnya huruf dibuang).
 */
@Composable
private fun KolomAngka(
    nilai: String,
    onUbah: (String) -> Unit,
    label: String,
    modifier: Modifier = Modifier,
    pesanGalat: String? = null,
    akhir: Boolean = false
) {
    // Sumber kebenaran isian adalah ViewModel (tersimpan di SavedStateHandle). Status kolom tidak disimpan
    // terpisah: bila dipulihkan sendiri, LaunchedEffect(nilai) di komposisi baru bisa menimpanya dengan nilai
    // ViewModel yang berbeda, dan isian hilang setelah layar diputar.
    val status: TextFieldState = remember { TextFieldState(nilai) }
    LaunchedEffect(status) { snapshotFlow { status.text.toString() }.collect(onUbah) }
    LaunchedEffect(nilai) {
        if (status.text.toString() != nilai) status.edit { replace(0, length, nilai) }
    }
    KolomTeks(
        status = status,
        label = label,
        modifier = modifier,
        pesanGalat = pesanGalat,
        opsiKeyboard =
        KeyboardOptions(keyboardType = KeyboardType.Number, imeAction = if (akhir) ImeAction.Done else ImeAction.Next)
    )
}

@Composable
private fun KartuHasil(hitungan: Hitungan) {
    KartuDad(Modifier.fillMaxWidth().semantics(mergeDescendants = true) { liveRegion = LiveRegionMode.Polite }) {
        Text(
            text = stringResource(R.string.kalkulator_total),
            style = MaterialTheme.typography.labelLarge,
            color = MaterialTheme.colorScheme.onSurfaceVariant
        )
        Text(formatRupiah(hitungan.totalRp), style = MaterialTheme.typography.headlineMedium)
        Text(teksRincian(hitungan), style = MaterialTheme.typography.bodyMedium)
        Text(
            text = teksPembulatan(hitungan),
            style = MaterialTheme.typography.bodySmall,
            color = MaterialTheme.colorScheme.onSurfaceVariant,
            modifier = Modifier.padding(top = TokenDad.Jarak.j1)
        )
    }
}

@Composable
private fun teksRincian(hitungan: Hitungan): String {
    val luas = hitungan.luasCm2
    return if (hitungan.metode == MetodeHarga.PER_M2 && luas != null) {
        stringResource(
            R.string.kalkulator_rincian_m2,
            formatLuasM2(luas),
            formatRupiah(hitungan.hargaSatuanRp),
            hitungan.jumlah,
            hitungan.satuan
        )
    } else {
        stringResource(
            R.string.kalkulator_rincian_satuan,
            hitungan.jumlah,
            hitungan.satuan,
            formatRupiah(hitungan.hargaSatuanRp)
        )
    }
}

@Composable
private fun teksPembulatan(hitungan: Hitungan): String = when {
    hitungan.pembulatan.sementara -> stringResource(R.string.kalkulator_pembulatan_sementara)
    else ->
        stringResource(
            when (hitungan.pembulatan.aturan) {
                AturanPembulatan.KE_RUPIAH_TERDEKAT -> R.string.kalkulator_pembulatan_rupiah_terdekat
                AturanPembulatan.KE_RUPIAH_ATAS -> R.string.kalkulator_pembulatan_rupiah_atas
                AturanPembulatan.KE_RATUSAN -> R.string.kalkulator_pembulatan_ratusan
            }
        )
}
