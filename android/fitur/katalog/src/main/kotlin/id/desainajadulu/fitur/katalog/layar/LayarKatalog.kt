package id.desainajadulu.fitur.katalog.layar

import androidx.activity.compose.BackHandler
import androidx.compose.animation.AnimatedContent
import androidx.compose.animation.core.Spring
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.spring
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.slideInHorizontally
import androidx.compose.animation.slideOutHorizontally
import androidx.compose.animation.togetherWith
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.interaction.collectIsPressedAsState
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.FilterChip
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TopAppBar
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.hapticfeedback.HapticFeedbackType
import androidx.compose.ui.platform.LocalHapticFeedback
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.IntOffset
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewmodel.compose.viewModel
import id.desainajadulu.core.data.katalog.FakeKatalogRepository
import id.desainajadulu.core.data.katalog.KatalogRepository
import id.desainajadulu.core.data.katalog.ProdukKatalog
import id.desainajadulu.core.desain.TokenDad
import id.desainajadulu.core.desain.komponen.FormatRupiah
import id.desainajadulu.core.desain.komponen.KartuDad
import id.desainajadulu.core.desain.komponen.KerangkaMemuat
import id.desainajadulu.core.desain.komponen.LayarGalat
import id.desainajadulu.core.desain.komponen.LayarKosong
import id.desainajadulu.fitur.katalog.R

internal const val TAG_DAFTAR_KATALOG = "daftar_katalog"
internal val LEBAR_KONTEN_MAKS = 720.dp
private const val SKALA_TEKAN_KARTU = 0.98f
private const val BAGIAN_GESER_LAYAR = 4

/**
 * Layar katalog produk dan kalkulator harga (TASK-022).
 * Menampilkan daftar produk dengan saring jalur dan kategori, detail produk (MOQ, durasi, varian),
 * serta kalkulator harga yang menolak jumlah di bawah MOQ atau di luar kelipatan.
 */
@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun LayarKatalog(onKembali: () -> Unit, repositori: KatalogRepository? = null, modifier: Modifier = Modifier) {
    val vm: KatalogViewModel = viewModel(
        factory = object : androidx.lifecycle.ViewModelProvider.Factory {
            @Suppress("UNCHECKED_CAST")
            override fun <T : androidx.lifecycle.ViewModel> create(modelClass: Class<T>): T =
                KatalogViewModel(repositori ?: FakeKatalogRepository()) as T
        }
    )
    val keadaan by vm.keadaan.collectAsStateWithLifecycle()
    val produkAktif = keadaan.produkDipilih
    BackHandler(enabled = produkAktif != null) { vm.tutupDetail() }

    Scaffold(
        modifier = modifier.fillMaxSize(),
        topBar = {
            TopAppBar(
                title = {
                    Text(
                        text = produkAktif?.nama ?: stringResource(R.string.katalog_judul),
                        style = MaterialTheme.typography.titleLarge
                    )
                },
                navigationIcon = {
                    IconButton(onClick = { if (produkAktif != null) vm.tutupDetail() else onKembali() }) {
                        Icon(
                            painter = painterResource(R.drawable.ikon_kembali),
                            contentDescription = stringResource(R.string.katalog_kembali)
                        )
                    }
                }
            )
        }
    ) { padding ->
        val pegas = spring<IntOffset>(
            dampingRatio = Spring.DampingRatioNoBouncy,
            stiffness = Spring.StiffnessMediumLow
        )
        AnimatedContent(
            targetState = produkAktif,
            modifier = Modifier.padding(padding),
            transitionSpec = {
                val masukDetail = targetState != null
                val arahMasuk = if (masukDetail) 1 else -1
                (slideInHorizontally(pegas) { it / BAGIAN_GESER_LAYAR * arahMasuk } + fadeIn())
                    .togetherWith(slideOutHorizontally(pegas) { -it / BAGIAN_GESER_LAYAR * arahMasuk } + fadeOut())
            },
            label = "transisi_katalog"
        ) { targetProduk ->
            if (targetProduk != null) {
                DetailDanKalkulator(targetProduk, keadaan, vm)
            } else {
                DaftarProdukKatalog(keadaan, vm)
            }
        }
    }
}

@Composable
private fun DaftarProdukKatalog(keadaan: KeadaanKatalog, vm: KatalogViewModel, modifier: Modifier = Modifier) {
    Column(
        modifier = modifier.fillMaxSize().padding(horizontal = TokenDad.Jarak.j4),
        horizontalAlignment = Alignment.CenterHorizontally
    ) {
        Column(Modifier.widthIn(max = LEBAR_KONTEN_MAKS).fillMaxSize()) {
            OutlinedTextField(
                value = keadaan.kataCari,
                onValueChange = { vm.ubahSaring(kataCari = it) },
                placeholder = { Text(stringResource(R.string.katalog_cari_petunjuk)) },
                singleLine = true,
                modifier = Modifier.fillMaxWidth().padding(top = TokenDad.Jarak.j2)
            )
            BarisSaringJalur(keadaan.jalurDipilih) { vm.ubahSaring(jalur = it) }
            if (keadaan.daftarKategori.isNotEmpty()) {
                BarisSaringKategori(keadaan.daftarKategori, keadaan.kategoriDipilih) {
                    vm.ubahSaring(kategori = it)
                }
            }
            IsiDaftarKatalog(keadaan, vm)
        }
    }
}

@Composable
private fun IsiDaftarKatalog(keadaan: KeadaanKatalog, vm: KatalogViewModel) {
    val haptic = LocalHapticFeedback.current
    when {
        keadaan.sedangMemuat -> {
            Column(Modifier.padding(top = TokenDad.Jarak.j4)) {
                Text(
                    text = stringResource(R.string.katalog_memuat),
                    style = MaterialTheme.typography.bodyMedium,
                    color = MaterialTheme.colorScheme.onSurfaceVariant
                )
                Spacer(Modifier.height(TokenDad.Jarak.j3))
                KerangkaMemuat(jumlahBaris = 5)
            }
        }
        keadaan.galatMuat != null -> {
            LayarGalat(
                judul = stringResource(R.string.katalog_judul),
                keterangan = keadaan.galatMuat,
                onCobaLagi = vm::muatUlang
            )
        }
        keadaan.produkTersaring.isEmpty() -> {
            LayarKosong(
                judul = stringResource(R.string.katalog_kosong_judul),
                keterangan = stringResource(R.string.katalog_kosong_keterangan),
                teksAksi = stringResource(R.string.katalog_atur_ulang_saring),
                onAksi = vm::aturUlangSaring
            )
        }
        else -> {
            LazyColumn(
                modifier = Modifier.fillMaxSize().testTag(TAG_DAFTAR_KATALOG),
                contentPadding = PaddingValues(vertical = TokenDad.Jarak.j3),
                verticalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j3)
            ) {
                items(keadaan.produkTersaring, key = { it.id }) { produk ->
                    KartuProdukKatalog(
                        produk = produk,
                        modifier = Modifier.animateItem(),
                        onKlik = {
                            haptic.performHapticFeedback(HapticFeedbackType.TextHandleMove)
                            vm.pilihProduk(produk)
                        }
                    )
                }
            }
        }
    }
}

@Composable
private fun BarisSaringJalur(jalurDipilih: FilterJalur, onPilih: (FilterJalur) -> Unit) {
    Row(
        modifier = Modifier.horizontalScroll(rememberScrollState()).padding(top = TokenDad.Jarak.j3),
        horizontalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j2)
    ) {
        FilterChip(
            selected = jalurDipilih == FilterJalur.SEMUA,
            onClick = { onPilih(FilterJalur.SEMUA) },
            label = { Text(stringResource(R.string.katalog_jalur_semua)) }
        )
        FilterChip(
            selected = jalurDipilih == FilterJalur.CETAK,
            onClick = { onPilih(FilterJalur.CETAK) },
            label = { Text(stringResource(R.string.katalog_jalur_cetak)) }
        )
        FilterChip(
            selected = jalurDipilih == FilterJalur.PROYEK,
            onClick = { onPilih(FilterJalur.PROYEK) },
            label = { Text(stringResource(R.string.katalog_jalur_proyek)) }
        )
    }
}

@Composable
private fun BarisSaringKategori(daftarKategori: List<String>, kategoriDipilih: String?, onPilih: (String?) -> Unit) {
    Row(
        modifier = Modifier.horizontalScroll(rememberScrollState()).padding(top = TokenDad.Jarak.j2),
        horizontalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j2)
    ) {
        FilterChip(
            selected = kategoriDipilih == null,
            onClick = { onPilih(null) },
            label = { Text(stringResource(R.string.katalog_kategori_semua)) }
        )
        daftarKategori.forEach { kategori ->
            FilterChip(
                selected = kategoriDipilih == kategori,
                onClick = { onPilih(kategori) },
                label = { Text(kategori) }
            )
        }
    }
}

@Composable
private fun KartuProdukKatalog(produk: ProdukKatalog, onKlik: () -> Unit, modifier: Modifier = Modifier) {
    val interaksi = remember { MutableInteractionSource() }
    val ditekan by interaksi.collectIsPressedAsState()
    val skala by animateFloatAsState(
        targetValue = if (ditekan) SKALA_TEKAN_KARTU else 1f,
        animationSpec = spring(stiffness = Spring.StiffnessMedium),
        label = "skala_kartu_katalog"
    )
    KartuDad(
        onKlik = onKlik,
        sumberInteraksi = interaksi,
        modifier = modifier.fillMaxWidth().graphicsLayer {
            scaleX = skala
            scaleY = skala
        }
    ) {
        Column(
            modifier = Modifier.padding(TokenDad.Jarak.j4),
            verticalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j2)
        ) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Text(
                    text = "${produk.kode} · ${produk.kategori}",
                    style = MaterialTheme.typography.labelMedium,
                    color = MaterialTheme.colorScheme.primary
                )
                Surface(shape = MaterialTheme.shapes.small, color = MaterialTheme.colorScheme.secondaryContainer) {
                    Text(
                        text = produk.jalur,
                        style = MaterialTheme.typography.labelSmall,
                        modifier = Modifier.padding(horizontal = TokenDad.Jarak.j2, vertical = TokenDad.Jarak.j1)
                    )
                }
            }
            Text(text = produk.nama, style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.SemiBold)
            Text(
                text = stringResource(
                    R.string.katalog_moq_ringkas,
                    produk.moq,
                    produk.satuanJual.lowercase(),
                    produk.estimasiPengerjaan
                ),
                style = MaterialTheme.typography.bodySmall,
                color = MaterialTheme.colorScheme.onSurfaceVariant
            )
            HargaProdukRingkas(produk)
        }
    }
}

@Composable
private fun HargaProdukRingkas(produk: ProdukKatalog) {
    val hargaDasar = produk.varian.firstOrNull()?.hargaSatuanRp
    if (produk.punyaHargaResmi && hargaDasar != null) {
        Text(
            text = stringResource(
                R.string.katalog_mulai_dari,
                FormatRupiah.teks(hargaDasar),
                produk.satuanJual.lowercase()
            ),
            style = MaterialTheme.typography.titleSmall,
            color = MaterialTheme.colorScheme.primary
        )
    } else {
        Text(
            text = stringResource(R.string.katalog_harga_penawaran),
            style = MaterialTheme.typography.titleSmall,
            color = MaterialTheme.colorScheme.tertiary
        )
    }
}
