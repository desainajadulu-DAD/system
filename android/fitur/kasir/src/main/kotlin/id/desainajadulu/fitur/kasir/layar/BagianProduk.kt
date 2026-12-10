package id.desainajadulu.fitur.kasir.layar

import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.lazy.grid.GridCells
import androidx.compose.foundation.lazy.grid.LazyVerticalGrid
import androidx.compose.foundation.lazy.grid.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.input.clearText
import androidx.compose.foundation.text.input.rememberTextFieldState
import androidx.compose.material3.FilterChip
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import id.desainajadulu.core.desain.TokenDad
import id.desainajadulu.core.desain.WarnaStatusDad
import id.desainajadulu.core.desain.komponen.FormatRupiah
import id.desainajadulu.core.desain.komponen.KartuDad
import id.desainajadulu.core.desain.komponen.KolomTeks
import id.desainajadulu.core.desain.komponen.LayarKosong
import id.desainajadulu.fitur.kasir.R
import id.desainajadulu.fitur.kasir.model.DataContohKasir
import id.desainajadulu.fitur.kasir.model.ProdukKasir

const val TAG_GRID_PRODUK = "grid_produk"

private val LEBAR_MINIMAL_KARTU = 156.dp
private val TINGGI_MINIMAL_KARTU = 132.dp
private val UKURAN_TANDA_KATEGORI = 36.dp

/** Pencarian, saringan kategori, dan kisi produk. Satu ketukan menambah produk ke keranjang (KSR-03). */
@Composable
fun BagianProduk(keadaan: KeadaanKasir, model: KasirViewModel, modifier: Modifier = Modifier) {
    val kataCari = rememberTextFieldState()
    val produk = DataContohKasir.saring(keadaan.kategori, kataCari.text.toString())
    Column(modifier) {
        KolomTeks(
            status = kataCari,
            label = stringResource(R.string.kasir_cari_label),
            modifier = Modifier.fillMaxWidth().padding(horizontal = TokenDad.Jarak.j4)
        )
        BarisKategori(keadaan.kategori, model::pilihKategori)
        if (produk.isEmpty()) {
            LayarKosong(
                judul = stringResource(R.string.kasir_produk_kosong_judul),
                keterangan = stringResource(R.string.kasir_produk_kosong_keterangan),
                teksAksi = stringResource(R.string.kasir_produk_kosong_aksi),
                onAksi = {
                    kataCari.clearText()
                    model.pilihKategori(DataContohKasir.KATEGORI_SEMUA)
                },
                modifier = Modifier.weight(1f)
            )
        } else {
            LazyVerticalGrid(
                columns = GridCells.Adaptive(LEBAR_MINIMAL_KARTU),
                contentPadding = PaddingValues(TokenDad.Jarak.j4),
                horizontalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j3),
                verticalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j3),
                modifier = Modifier.weight(1f).testTag(TAG_GRID_PRODUK)
            ) {
                items(produk, key = ProdukKasir::kode) { item ->
                    KartuProduk(item, keadaan.keranjang.jumlahDari(item.kode), onTambah = { model.tambah(item) })
                }
            }
        }
    }
}

@Composable
private fun BarisKategori(terpilih: String, onPilih: (String) -> Unit) {
    val label = stringResource(R.string.kasir_kategori)
    Row(
        modifier =
        Modifier
            .fillMaxWidth()
            .horizontalScroll(rememberScrollState())
            .padding(horizontal = TokenDad.Jarak.j4, vertical = TokenDad.Jarak.j2)
            .semantics { contentDescription = label },
        horizontalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j2)
    ) {
        DataContohKasir.kategori.forEach { kategori ->
            FilterChip(selected = kategori == terpilih, onClick = { onPilih(kategori) }, label = { Text(kategori) })
        }
    }
}

@Composable
private fun KartuProduk(produk: ProdukKasir, diKeranjang: Int, onTambah: () -> Unit) {
    val labelTambah = stringResource(R.string.kasir_tambah_ke_keranjang, produk.nama, produk.varian)
    KartuDad(
        modifier =
        Modifier
            .fillMaxWidth()
            .heightIn(min = TINGGI_MINIMAL_KARTU)
            .semantics { contentDescription = labelTambah },
        onKlik = onTambah
    ) {
        Row(verticalAlignment = Alignment.CenterVertically) {
            TandaKategori(produk.kategori)
            Spacer(Modifier.weight(1f))
            if (diKeranjang > 0) LencanaJumlah(diKeranjang)
        }
        Spacer(Modifier.height(TokenDad.Jarak.j2))
        Text(
            produk.nama,
            style = MaterialTheme.typography.titleSmall,
            maxLines = 1,
            overflow = TextOverflow.Ellipsis
        )
        Text(
            produk.varian,
            style = MaterialTheme.typography.bodySmall,
            color = MaterialTheme.colorScheme.onSurfaceVariant,
            maxLines = 2,
            overflow = TextOverflow.Ellipsis
        )
        Spacer(Modifier.height(TokenDad.Jarak.j2))
        Text(
            stringResource(R.string.kasir_harga_per, FormatRupiah.teks(produk.hargaRp), produk.satuan),
            style = MaterialTheme.typography.titleSmall,
            fontWeight = FontWeight.Bold,
            color = MaterialTheme.colorScheme.primary
        )
        if (produk.moq > 1) {
            Text(
                stringResource(R.string.kasir_minimal, produk.moq, produk.satuan),
                style = MaterialTheme.typography.labelSmall,
                color = WarnaStatusDad.menunggu.teks
            )
        }
    }
}

/** Lingkaran berwarna dengan huruf awal kategori, agar kategori dikenali sekilas tanpa membaca. */
@Composable
private fun TandaKategori(kategori: String) {
    val (latar, teks) = warnaKategori(kategori)
    Surface(
        shape = RoundedCornerShape(TokenDad.Sudut.sedang),
        color = latar,
        modifier = Modifier.size(UKURAN_TANDA_KATEGORI)
    ) {
        Box(contentAlignment = Alignment.Center) {
            Text(kategori.take(1), style = MaterialTheme.typography.titleMedium, color = teks)
        }
    }
}

@Composable
private fun LencanaJumlah(jumlah: Int) {
    Surface(shape = CircleShape, color = MaterialTheme.colorScheme.primary) {
        Text(
            stringResource(R.string.kasir_di_keranjang, jumlah),
            style = MaterialTheme.typography.labelSmall,
            color = MaterialTheme.colorScheme.onPrimary,
            modifier = Modifier.padding(horizontal = TokenDad.Jarak.j2, vertical = TokenDad.Jarak.j1)
        )
    }
}

/** Warna kategori memakai palet status DAD yang sudah lulus uji kontras (`docs/desain/arah-visual.md`). */
private fun warnaKategori(kategori: String): Pair<Color, Color> {
    val palet =
        listOf(WarnaStatusDad.dikerjakan, WarnaStatusDad.menunggu, WarnaStatusDad.selesai, WarnaStatusDad.bermasalah)
    val indeks = DataContohKasir.kategori.indexOf(kategori).coerceAtLeast(0) % palet.size
    return palet[indeks].latar to palet[indeks].teks
}
