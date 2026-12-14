package id.desainajadulu.fitur.katalog.layar

import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.text.input.clearText
import androidx.compose.foundation.text.input.rememberTextFieldState
import androidx.compose.material3.FilterChip
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.snapshotFlow
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.style.TextOverflow
import androidx.lifecycle.compose.LifecycleResumeEffect
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewmodel.compose.viewModel
import androidx.lifecycle.viewmodel.initializer
import androidx.lifecycle.viewmodel.viewModelFactory
import id.desainajadulu.core.data.katalog.FakeKatalogRepository
import id.desainajadulu.core.data.katalog.JalurProduk
import id.desainajadulu.core.data.katalog.KatalogRepository
import id.desainajadulu.core.data.katalog.KeadaanHarga
import id.desainajadulu.core.data.katalog.RingkasanProduk
import id.desainajadulu.core.desain.TokenDad
import id.desainajadulu.core.desain.komponen.BilahAtas
import id.desainajadulu.core.desain.komponen.DaftarDad
import id.desainajadulu.core.desain.komponen.KartuDad
import id.desainajadulu.core.desain.komponen.KolomTeks
import id.desainajadulu.core.desain.komponen.LayarKosong
import id.desainajadulu.fitur.katalog.R

const val TAG_DAFTAR_KATALOG = "daftar_katalog"

/**
 * Katalog produk untuk tim (F-018, TASK-022): saring jalur dan kategori, cari nama atau kode, lalu buka detail
 * untuk menghitung harga. Layar ini hanya membaca; produk dan harga diubah dari web manajemen.
 */
@Composable
fun LayarDaftarKatalog(
    onKembali: () -> Unit,
    onBukaProduk: (String) -> Unit,
    repositori: KatalogRepository? = null,
    model: DaftarKatalogViewModel = viewModel(
        factory = viewModelFactory { initializer { DaftarKatalogViewModel(repositori ?: FakeKatalogRepository()) } }
    )
) {
    val keadaan by model.keadaan.collectAsStateWithLifecycle()
    val kataCari = rememberTextFieldState(keadaan.kataCari)
    LaunchedEffect(kataCari) { snapshotFlow { kataCari.text.toString() }.collect(model::ubahKataCari) }
    LifecycleResumeEffect(model) {
        model.muat()
        onPauseOrDispose { }
    }

    Column(Modifier.fillMaxSize()) {
        BilahAtas(judul = stringResource(R.string.katalog_judul), onKembali = onKembali)
        KolomTeks(
            status = kataCari,
            label = stringResource(R.string.katalog_cari),
            petunjuk = stringResource(R.string.katalog_cari_petunjuk),
            modifier = Modifier.fillMaxWidth().padding(horizontal = TokenDad.Jarak.j4)
        )
        SaringanKatalog(keadaan, onPilihJalur = model::pilihJalur, onPilihKategori = model::pilihKategori)
        DaftarDad(
            item = keadaan.tampil,
            kunci = { it.produk.kode },
            memuat = keadaan.memuat,
            pesanGalat = keadaan.galat?.let { pesanGalat(it) },
            onCobaLagi = model::muat,
            modifier = Modifier.weight(1f).fillMaxWidth().testTag(TAG_DAFTAR_KATALOG),
            kosong = {
                KosongKatalog(adaSaringan = keadaan.adaSaringan) {
                    kataCari.clearText()
                    model.hapusSaringan()
                }
            }
        ) { ringkasan ->
            BarisProduk(ringkasan, onKlik = { onBukaProduk(ringkasan.produk.kode) })
        }
    }
}

/** Dua baris keping: jalur, lalu kategori yang ada di jalur terpilih. */
@Composable
private fun SaringanKatalog(
    keadaan: KeadaanDaftarKatalog,
    onPilihJalur: (String?) -> Unit,
    onPilihKategori: (String?) -> Unit
) {
    BarisKeping {
        FilterChip(
            selected = keadaan.jalur == null,
            onClick = { onPilihJalur(null) },
            label = { Text(stringResource(R.string.katalog_semua_jalur)) }
        )
        JalurProduk.SEMUA.forEach { jalur ->
            FilterChip(
                selected = keadaan.jalur == jalur,
                onClick = { onPilihJalur(jalur) },
                label = { Text(labelJalur(jalur)) }
            )
        }
    }
    BarisKeping {
        FilterChip(
            selected = keadaan.kategori == null,
            onClick = { onPilihKategori(null) },
            label = { Text(stringResource(R.string.katalog_semua_kategori)) }
        )
        keadaan.pilihanKategori.forEach { kategori ->
            FilterChip(
                selected = keadaan.kategori == kategori,
                onClick = { onPilihKategori(kategori) },
                label = { Text(kategori) }
            )
        }
    }
}

@Composable
private fun BarisKeping(isi: @Composable () -> Unit) {
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .horizontalScroll(rememberScrollState())
            .padding(horizontal = TokenDad.Jarak.j4, vertical = TokenDad.Jarak.j1),
        horizontalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j2)
    ) { isi() }
}

@Composable
private fun KosongKatalog(adaSaringan: Boolean, onHapusSaringan: () -> Unit) {
    if (adaSaringan) {
        LayarKosong(
            judul = stringResource(R.string.katalog_tidak_cocok_judul),
            keterangan = stringResource(R.string.katalog_tidak_cocok_isi),
            teksAksi = stringResource(R.string.katalog_hapus_saringan),
            onAksi = onHapusSaringan
        )
    } else {
        LayarKosong(
            judul = stringResource(R.string.katalog_kosong_judul),
            keterangan = stringResource(R.string.katalog_kosong_isi)
        )
    }
}

@Composable
private fun BarisProduk(r: RingkasanProduk, onKlik: () -> Unit) {
    val p = r.produk
    val harga = labelHarga(r.harga)
    val status = labelStatus(p.status)
    val bacaan = stringResource(R.string.katalog_baris_bacaan, p.nama, p.kode, harga, status)
    KartuDad(
        onKlik = onKlik,
        modifier = Modifier
            .fillMaxWidth()
            .padding(vertical = TokenDad.Jarak.j1)
            .semantics(mergeDescendants = true) { contentDescription = bacaan }
    ) {
        Row(
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j3)
        ) {
            Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j1)) {
                Text(
                    p.nama,
                    style = MaterialTheme.typography.titleMedium,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis
                )
                Text(
                    stringResource(R.string.katalog_kode_kategori, p.kode, p.kategori),
                    style = MaterialTheme.typography.bodyMedium,
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis
                )
                Text(
                    status,
                    style = MaterialTheme.typography.bodySmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant
                )
            }
            Text(harga, style = MaterialTheme.typography.labelMedium, color = warnaHarga(r.harga))
        }
    }
}

/** Harga berlaku ditonjolkan; menunggu Owner diberi warna peringatan; penawaran tetap netral. */
@Composable
internal fun warnaHarga(keadaan: String): Color = when (keadaan) {
    KeadaanHarga.BERLAKU -> MaterialTheme.colorScheme.primary
    KeadaanHarga.MENUNGGU -> MaterialTheme.colorScheme.tertiary
    else -> MaterialTheme.colorScheme.onSurfaceVariant
}
