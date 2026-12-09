package id.desainajadulu.fitur.katalog

import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.LazyListState
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.selection.selectable
import androidx.compose.foundation.selection.selectableGroup
import androidx.compose.material3.FilterChip
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.RadioButton
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.runtime.snapshotFlow
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import id.desainajadulu.core.data.katalog.Jalur
import id.desainajadulu.core.data.katalog.Produk
import id.desainajadulu.core.desain.TokenDad
import id.desainajadulu.core.desain.komponen.DaftarDad
import id.desainajadulu.core.desain.komponen.KartuDad
import id.desainajadulu.core.desain.komponen.LayarKosong
import id.desainajadulu.core.desain.komponen.LembarBawahDad

const val TAG_DAFTAR_PRODUK = "daftar_produk"
private const val TANPA_GULIR = -1

/**
 * Daftar produk katalog dua jalur dengan saringan jalur (chip) dan kategori (bottom sheet).
 * Keadaan: memuat (kerangka), galat (pesan dan Coba lagi), kosong (penjelasan dan Hapus saringan), normal
 * dengan tarik untuk segarkan. Saringan dan posisi gulir pulih setelah kembali dari detail.
 */
@Composable
fun LayarDaftarProduk(onBukaProduk: (String) -> Unit, onKembali: () -> Unit, model: DaftarProdukViewModel) {
    val keadaan by model.keadaan.collectAsStateWithLifecycle()
    val menyegarkan by model.menyegarkan.collectAsStateWithLifecycle()
    val jalur by model.jalur.collectAsStateWithLifecycle()
    val kategori by model.kategori.collectAsStateWithLifecycle()
    var bukaKategori by rememberSaveable { mutableStateOf(false) }

    val statusGulir = rememberLazyListState(model.posisiGulir.first, model.posisiGulir.second)
    LaunchedEffect(statusGulir) {
        snapshotFlow { statusGulir.firstVisibleItemIndex to statusGulir.firstVisibleItemScrollOffset }
            .collect { (indeks, geser) -> model.simpanPosisiGulir(indeks, geser) }
    }
    val keAtas = rememberGulirKeAtas(statusGulir)

    val semua = (keadaan as? KeadaanData.Berhasil)?.data.orEmpty()
    val tampil = saringProduk(semua, jalur, kategori)
    val adaSaringan = jalur != null || kategori != null
    val galat = keadaan as? KeadaanData.Galat

    Column(Modifier.fillMaxSize()) {
        BilahAtasKatalog(judul = stringResource(R.string.katalog_judul), onKembali = onKembali)
        BarisSaringan(
            jalur = jalur,
            kategori = kategori,
            onPilihJalur = {
                model.pilihJalur(it)
                keAtas()
            },
            onBukaKategori = { bukaKategori = true }
        )
        DaftarDad(
            item = tampil,
            kunci = Produk::id,
            kosong = { KatalogKosong(adaSaringan, onHapusSaringan = model::hapusSaringan) },
            modifier = Modifier.weight(1f).testTag(TAG_DAFTAR_PRODUK),
            memuat = keadaan is KeadaanData.Memuat,
            pesanGalat = galat?.let { teksGalat(it.kode, it.pesan) },
            onCobaLagi = model::muatUlang,
            menyegarkan = menyegarkan,
            onSegarkan = model::segarkan,
            status = statusGulir
        ) { produk -> KartuProduk(produk, onKlik = { onBukaProduk(produk.id) }) }
    }

    if (bukaKategori) {
        LembarKategori(
            kategori = daftarKategori(semua, jalur),
            terpilih = kategori,
            onPilih = {
                model.pilihKategori(it)
                keAtas()
                bukaKategori = false
            },
            onTutup = { bukaKategori = false }
        )
    }
}

/**
 * Setelah saringan berganti, daftar mulai dari atas. Gulir dijalankan setelah isi daftar berganti; tanpa ini
 * LazyColumn menahan posisi pada item yang sama dan daftar tidak kembali ke atas.
 */
@Composable
private fun rememberGulirKeAtas(statusGulir: LazyListState): () -> Unit {
    var gulirKe by rememberSaveable { mutableIntStateOf(TANPA_GULIR) }
    LaunchedEffect(gulirKe) {
        if (gulirKe != TANPA_GULIR) {
            statusGulir.scrollToItem(gulirKe)
            gulirKe = TANPA_GULIR
        }
    }
    return { gulirKe = 0 }
}

@Composable
private fun KatalogKosong(adaSaringan: Boolean, onHapusSaringan: () -> Unit) {
    LayarKosong(
        judul = stringResource(R.string.katalog_kosong_judul),
        keterangan =
        if (adaSaringan) {
            stringResource(R.string.katalog_kosong_saringan_keterangan)
        } else {
            stringResource(R.string.katalog_kosong_keterangan)
        },
        teksAksi = if (adaSaringan) stringResource(R.string.katalog_kosong_aksi) else null,
        onAksi = if (adaSaringan) onHapusSaringan else null
    )
}

@Composable
private fun BarisSaringan(
    jalur: Jalur?,
    kategori: String?,
    onPilihJalur: (Jalur?) -> Unit,
    onBukaKategori: () -> Unit
) {
    val label = stringResource(R.string.katalog_saringan)
    Row(
        modifier =
        Modifier
            .fillMaxWidth()
            .horizontalScroll(rememberScrollState())
            .padding(horizontal = TokenDad.Jarak.j4)
            .semantics { contentDescription = label },
        horizontalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j2)
    ) {
        FilterChip(
            selected = jalur == null,
            onClick = { onPilihJalur(null) },
            label = { Text(stringResource(R.string.katalog_saringan_semua)) }
        )
        Jalur.entries.forEach { j ->
            FilterChip(selected = jalur == j, onClick = { onPilihJalur(j) }, label = { Text(teksJalur(j)) })
        }
        FilterChip(
            selected = kategori != null,
            onClick = onBukaKategori,
            label = {
                Text(
                    stringResource(
                        R.string.katalog_kategori_chip,
                        kategori ?: stringResource(R.string.katalog_saringan_semua)
                    )
                )
            }
        )
    }
}

@Composable
private fun KartuProduk(produk: Produk, onKlik: () -> Unit) {
    KartuDad(
        modifier = Modifier.fillMaxWidth().padding(horizontal = TokenDad.Jarak.j4, vertical = TokenDad.Jarak.j1),
        onKlik = onKlik
    ) {
        Text(produk.nama, style = MaterialTheme.typography.titleMedium)
        Text(
            text = stringResource(
                R.string.katalog_kartu_keterangan,
                produk.kode,
                produk.kategori,
                teksStatus(produk.status)
            ),
            style = MaterialTheme.typography.bodyMedium,
            color = MaterialTheme.colorScheme.onSurfaceVariant
        )
        if (!produk.adaHarga) {
            LabelKecil(
                teks = stringResource(R.string.katalog_harga_lewat_penawaran),
                modifier = Modifier.padding(top = TokenDad.Jarak.j1)
            )
        }
    }
}

/** Pilihan kategori. Tombol kembali HP hanya menutup lembar ini (aturan 3.2). */
@Composable
private fun LembarKategori(kategori: List<String>, terpilih: String?, onPilih: (String?) -> Unit, onTutup: () -> Unit) {
    LembarBawahDad(judul = stringResource(R.string.katalog_kategori_judul), onTutup = onTutup) {
        Column(Modifier.selectableGroup()) {
            BarisPilihan(stringResource(R.string.katalog_kategori_semua), terpilih == null) { onPilih(null) }
            kategori.forEach { k -> BarisPilihan(k, terpilih == k) { onPilih(k) } }
        }
    }
}

@Composable
private fun BarisPilihan(teks: String, terpilih: Boolean, onPilih: () -> Unit) {
    Row(
        modifier =
        Modifier
            .fillMaxWidth()
            .heightIn(min = TokenDad.Jarak.areaSentuhMinimal)
            .selectable(selected = terpilih, onClick = onPilih, role = Role.RadioButton)
            .padding(horizontal = TokenDad.Jarak.j5),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j4)
    ) {
        RadioButton(selected = terpilih, onClick = null)
        Text(teks, style = MaterialTheme.typography.bodyLarge)
    }
}
