package id.desainajadulu.fitur.katalog.layar

import androidx.compose.animation.AnimatedContent
import androidx.compose.animation.animateContentSize
import androidx.compose.animation.core.Spring
import androidx.compose.animation.core.spring
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.slideInVertically
import androidx.compose.animation.slideOutVertically
import androidx.compose.animation.togetherWith
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.FilterChip
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.hapticfeedback.HapticFeedbackType
import androidx.compose.ui.platform.LocalHapticFeedback
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.unit.dp
import id.desainajadulu.core.data.katalog.ProdukKatalog
import id.desainajadulu.core.data.katalog.VarianProdukKatalog
import id.desainajadulu.core.desain.TokenDad
import id.desainajadulu.core.desain.komponen.FormatRupiah
import id.desainajadulu.core.desain.komponen.KartuDad
import id.desainajadulu.core.desain.komponen.TombolUtama
import id.desainajadulu.fitur.katalog.R
import id.desainajadulu.fitur.katalog.model.HasilKalkulator

internal const val TAG_DETAIL_KATALOG = "detail_katalog"
internal const val TAG_HASIL_KALKULATOR = "hasil_kalkulator"
internal const val TAG_GALAT_KALKULATOR = "galat_kalkulator"
private val TINGGI_SENTUH_MIN = 48.dp

@Composable
internal fun DetailDanKalkulator(
    produk: ProdukKatalog,
    keadaan: KeadaanKatalog,
    vm: KatalogViewModel,
    modifier: Modifier = Modifier
) {
    Column(
        modifier = modifier
            .fillMaxSize()
            .verticalScroll(rememberScrollState())
            .padding(TokenDad.Jarak.j4)
            .testTag(TAG_DETAIL_KATALOG),
        horizontalAlignment = Alignment.CenterHorizontally
    ) {
        Column(
            modifier = Modifier.widthIn(max = LEBAR_KONTEN_MAKS).fillMaxWidth(),
            verticalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j4)
        ) {
            BagianInfoProduk(produk)
            BagianVarianProduk(produk.varian, keadaan.varianDipilih, vm::pilihVarian)
            BagianKalkulator(produk, keadaan, vm)
        }
    }
}

@Composable
private fun BagianInfoProduk(produk: ProdukKatalog) {
    KartuDad(modifier = Modifier.fillMaxWidth()) {
        Column(
            modifier = Modifier.padding(TokenDad.Jarak.j4),
            verticalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j2)
        ) {
            Text(
                text = stringResource(R.string.katalog_detail_judul),
                style = MaterialTheme.typography.titleMedium,
                modifier = Modifier.semantics { heading() }
            )
            BarisInfo(stringResource(R.string.katalog_detail_moq), "${produk.moq} ${produk.satuanJual.lowercase()}")
            BarisInfo(
                stringResource(R.string.katalog_detail_kelipatan),
                "${produk.kelipatanOrder} ${produk.satuanJual.lowercase()}"
            )
            BarisInfo(stringResource(R.string.katalog_detail_estimasi), produk.estimasiPengerjaan)
            BarisInfo(stringResource(R.string.katalog_detail_satuan), produk.satuanJual)
            produk.keteranganSatuan?.let { ket ->
                Text(
                    text = ket,
                    style = MaterialTheme.typography.bodySmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant
                )
            }
        }
    }
}

@Composable
private fun BarisInfo(label: String, nilai: String) {
    Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
        Text(
            text = label,
            style = MaterialTheme.typography.bodyMedium,
            color = MaterialTheme.colorScheme.onSurfaceVariant
        )
        Text(text = nilai, style = MaterialTheme.typography.bodyMedium, fontWeight = FontWeight.Medium)
    }
}

@Composable
private fun BagianVarianProduk(
    daftarVarian: List<VarianProdukKatalog>,
    varianDipilih: VarianProdukKatalog?,
    onPilih: (VarianProdukKatalog) -> Unit
) {
    Column(
        modifier = Modifier.animateContentSize(
            spring(dampingRatio = Spring.DampingRatioNoBouncy, stiffness = Spring.StiffnessMediumLow)
        ),
        verticalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j2)
    ) {
        Text(
            text = stringResource(R.string.katalog_detail_varian),
            style = MaterialTheme.typography.titleMedium,
            modifier = Modifier.semantics { heading() }
        )
        Row(
            modifier = Modifier.horizontalScroll(rememberScrollState()),
            horizontalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j2)
        ) {
            daftarVarian.forEach { varian ->
                FilterChip(
                    selected = varian.id == varianDipilih?.id,
                    onClick = { onPilih(varian) },
                    label = { Text(varian.nama) }
                )
            }
        }
        varianDipilih?.tingkatHarga?.takeIf { it.isNotEmpty() }?.let { tingkat ->
            KartuDad(modifier = Modifier.fillMaxWidth()) {
                Column(
                    modifier = Modifier.padding(TokenDad.Jarak.j3),
                    verticalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j1)
                ) {
                    Text(
                        text = stringResource(R.string.katalog_detail_tingkat_harga),
                        style = MaterialTheme.typography.labelLarge
                    )
                    tingkat.forEach { t ->
                        val rentang = if (t.maxJumlah == null) "${t.minJumlah}+" else "${t.minJumlah}–${t.maxJumlah}"
                        BarisInfo(rentang, FormatRupiah.teks(t.hargaSatuanRp))
                    }
                }
            }
        }
    }
}

@Composable
private fun BagianKalkulator(produk: ProdukKatalog, keadaan: KeadaanKatalog, vm: KatalogViewModel) {
    val haptic = LocalHapticFeedback.current
    KartuDad(modifier = Modifier.fillMaxWidth()) {
        Column(
            modifier = Modifier
                .padding(TokenDad.Jarak.j4)
                .animateContentSize(
                    spring(dampingRatio = Spring.DampingRatioNoBouncy, stiffness = Spring.StiffnessMediumLow)
                ),
            verticalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j3)
        ) {
            Text(
                text = stringResource(R.string.katalog_kalkulator_judul),
                style = MaterialTheme.typography.titleMedium,
                modifier = Modifier.semantics { heading() }
            )
            if (!produk.punyaHargaResmi || produk.caraHitung == "PENAWARAN") {
                Text(
                    text = stringResource(R.string.katalog_kalkulator_penawaran_keterangan),
                    style = MaterialTheme.typography.bodyMedium,
                    color = MaterialTheme.colorScheme.tertiary
                )
                return@Column
            }
            if (produk.caraHitung == "LUAS_M2") {
                IsianUkuran(keadaan.panjangInput, keadaan.lebarInput, vm)
            }
            IsianJumlah(produk.satuanJual, keadaan.jumlahInput, vm)
            TombolUtama(
                teks = stringResource(R.string.katalog_kalkulator_hitung),
                onKlik = {
                    haptic.performHapticFeedback(HapticFeedbackType.LongPress)
                    vm.hitungHarga()
                },
                modifier = Modifier.fillMaxWidth()
            )
            keadaan.galatKalkulator?.let { galat ->
                Text(
                    text = galat,
                    style = MaterialTheme.typography.bodyMedium,
                    color = MaterialTheme.colorScheme.error,
                    modifier = Modifier.testTag(TAG_GALAT_KALKULATOR)
                )
            }
            keadaan.hasilKalkulator?.let { KartuHasilKalkulator(it) }
        }
    }
}

@Composable
private fun IsianUkuran(panjang: String, lebar: String, vm: KatalogViewModel) {
    Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j3)) {
        OutlinedTextField(
            value = panjang,
            onValueChange = { vm.ubahBidang(BidangKalkulator.PANJANG, it) },
            label = { Text(stringResource(R.string.katalog_kalkulator_panjang)) },
            keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
            singleLine = true,
            modifier = Modifier.weight(1f)
        )
        OutlinedTextField(
            value = lebar,
            onValueChange = { vm.ubahBidang(BidangKalkulator.LEBAR, it) },
            label = { Text(stringResource(R.string.katalog_kalkulator_lebar)) },
            keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
            singleLine = true,
            modifier = Modifier.weight(1f)
        )
    }
}

@Composable
private fun IsianJumlah(satuanJual: String, jumlah: String, vm: KatalogViewModel) {
    val haptic = LocalHapticFeedback.current
    val labelKurang = stringResource(R.string.katalog_kalkulator_kurangi)
    val labelTambah = stringResource(R.string.katalog_kalkulator_tambah)
    Row(
        modifier = Modifier.fillMaxWidth(),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j2)
    ) {
        OutlinedButton(
            onClick = {
                haptic.performHapticFeedback(HapticFeedbackType.TextHandleMove)
                vm.geserJumlah(naik = false)
            },
            modifier = Modifier.heightIn(min = TINGGI_SENTUH_MIN).semantics { contentDescription = labelKurang }
        ) {
            Text("-")
        }
        OutlinedTextField(
            value = jumlah,
            onValueChange = { vm.ubahBidang(BidangKalkulator.JUMLAH, it) },
            label = { Text(stringResource(R.string.katalog_kalkulator_jumlah, satuanJual.lowercase())) },
            keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
            singleLine = true,
            modifier = Modifier.weight(1f)
        )
        OutlinedButton(
            onClick = {
                haptic.performHapticFeedback(HapticFeedbackType.TextHandleMove)
                vm.geserJumlah(naik = true)
            },
            modifier = Modifier.heightIn(min = TINGGI_SENTUH_MIN).semantics { contentDescription = labelTambah }
        ) {
            Text("+")
        }
    }
}

@Composable
private fun KartuHasilKalkulator(hasil: HasilKalkulator.Berhasil) {
    HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant)
    Column(
        modifier = Modifier.fillMaxWidth().testTag(TAG_HASIL_KALKULATOR),
        verticalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j1)
    ) {
        Text(
            text = stringResource(R.string.katalog_kalkulator_total),
            style = MaterialTheme.typography.labelLarge,
            color = MaterialTheme.colorScheme.onSurfaceVariant
        )
        AnimatedContent(
            targetState = hasil.totalRp,
            transitionSpec = {
                (slideInVertically { -it / 2 } + fadeIn()).togetherWith(slideOutVertically { it / 2 } + fadeOut())
            },
            label = "odometer_total_kalkulator"
        ) { total ->
            Text(
                text = FormatRupiah.teks(total),
                style = MaterialTheme.typography.headlineSmall.copy(fontFeatureSettings = "tnum"),
                color = MaterialTheme.colorScheme.primary,
                fontWeight = FontWeight.Bold
            )
        }
        Text(
            text = stringResource(R.string.katalog_kalkulator_harga_satuan, FormatRupiah.teks(hasil.hargaSatuanRp)),
            style = MaterialTheme.typography.bodySmall
        )
        hasil.luasM2PerUnit?.let { luas ->
            Text(
                text = stringResource(R.string.katalog_kalkulator_luas, luas),
                style = MaterialTheme.typography.bodySmall
            )
        }
        Text(
            text = hasil.aturanPembulatan,
            style = MaterialTheme.typography.labelSmall,
            color = MaterialTheme.colorScheme.onSurfaceVariant
        )
    }
}
