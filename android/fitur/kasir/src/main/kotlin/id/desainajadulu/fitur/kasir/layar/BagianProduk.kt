package id.desainajadulu.fitur.kasir.layar

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.grid.GridCells
import androidx.compose.foundation.lazy.grid.GridItemSpan
import androidx.compose.foundation.lazy.grid.LazyGridScope
import androidx.compose.foundation.lazy.grid.LazyVerticalGrid
import androidx.compose.foundation.lazy.grid.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.selection.selectable
import androidx.compose.foundation.selection.selectableGroup
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.input.clearText
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import id.desainajadulu.core.desain.R as RDesain
import id.desainajadulu.core.desain.TokenDad
import id.desainajadulu.core.desain.WarnaStatusDad
import id.desainajadulu.core.desain.komponen.FormatRupiah
import id.desainajadulu.core.desain.komponen.KartuDad
import id.desainajadulu.core.desain.komponen.LayarKosong
import id.desainajadulu.fitur.kasir.R
import id.desainajadulu.fitur.kasir.model.ProdukKasir
import id.desainajadulu.fitur.kasir.model.SaringProduk

const val TAG_GRID_PRODUK = "grid_produk"

private val LEBAR_MINIMAL_KARTU = 168.dp
private val TINGGI_ILUSTRASI = 96.dp
private val UKURAN_IKON_ILUSTRASI = 44.dp
private val UKURAN_TOMBOL_TAMBAH = 36.dp
private val LEBAR_UBIN_KATEGORI = 112.dp
private val UKURAN_IKON_UBIN = 44.dp

/**
 * Bagian kiri kasir, bergulir sebagai satu kesatuan: kepala sapaan dan pencarian, spanduk kasir,
 * ubin kategori, lalu kisi produk. Satu ketukan pada kartu menambah produk ke keranjang (KSR-03).
 */
@Composable
internal fun BagianProduk(
    keadaan: KeadaanKasir,
    model: KasirViewModel,
    isi: IsiKasir,
    lebar: Boolean,
    modifier: Modifier = Modifier
) {
    val kataCari = isi.kataCari
    var kategori by rememberSaveable { mutableStateOf(SaringProduk.SEMUA) }
    val produk = SaringProduk.saring(keadaan.produk, kategori, kataCari.text.toString())
    val jarak = if (lebar) TokenDad.Jarak.j5 else TokenDad.Jarak.j4
    LazyVerticalGrid(
        columns = GridCells.Adaptive(LEBAR_MINIMAL_KARTU),
        contentPadding = PaddingValues(jarak),
        horizontalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j4),
        verticalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j4),
        modifier = modifier.testTag(TAG_GRID_PRODUK)
    ) {
        selebar { KepalaKasir(isi.namaKasir, kataCari, lebar) }
        selebar {
            SpandukKasir(
                keadaan.saldoAwalRp ?: 0,
                keadaan.ringkasan.jumlahTransaksi,
                lebar,
                isi.onTutupKasir,
                isi.onBukaAntrean,
                isi.onBukaVoid?.let { buka -> { buka(keadaan.sesi?.id) } },
                isi.onBukaPelunasan?.let { buka -> { buka(keadaan.sesi?.id) } }
            )
        }
        keadaan.indikator?.let { indikator -> selebar { BarisIndikator(indikator) } }
        selebar { BarisKategori(keadaan.produk, kategori, onPilih = { kategori = it }) }
        selebar {
            JudulKelompok(
                stringResource(R.string.kasir_produk_judul),
                stringResource(R.string.kasir_jumlah_produk, produk.size)
            )
        }
        if (keadaan.produk.isEmpty() && keadaan.tersambungServer) {
            selebar { ProdukResmiKosong(keadaan.memuatProduk, onMuatUlang = model.sambungan::muatUlangProduk) }
        } else if (produk.isEmpty()) {
            selebar {
                LayarKosong(
                    judul = stringResource(R.string.kasir_produk_kosong_judul),
                    keterangan = stringResource(R.string.kasir_produk_kosong_keterangan),
                    teksAksi = stringResource(R.string.kasir_produk_kosong_aksi),
                    onAksi = {
                        kataCari.clearText()
                        kategori = SaringProduk.SEMUA
                    }
                )
            }
        } else {
            items(produk, key = ProdukKasir::kode) { item ->
                KartuProduk(item, keadaan.keranjang.jumlahDari(item.kode), onTambah = { model.tambah(item) })
            }
        }
    }
}

/**
 * Belum ada produk resmi: produk harus AKTIF, ditandai boleh kasir, dan punya harga resmi satu tarif dari Owner
 * (keputusan N38). Selama dimuat, tombol menampilkan indikator.
 */
@Composable
private fun ProdukResmiKosong(memuat: Boolean, onMuatUlang: () -> Unit) {
    LayarKosong(
        judul = stringResource(R.string.kasir_produk_resmi_kosong_judul),
        keterangan = stringResource(R.string.kasir_produk_resmi_kosong_keterangan),
        teksAksi = stringResource(if (memuat) R.string.kasir_produk_memuat else R.string.kasir_produk_muat_ulang),
        onAksi = { if (!memuat) onMuatUlang() }
    )
}

private fun LazyGridScope.selebar(isi: @Composable () -> Unit) {
    item(span = { GridItemSpan(maxLineSpan) }) { isi() }
}

/** Judul kelompok dengan keterangan kecil di kanan, misalnya "Produk · 11 produk". */
@Composable
internal fun JudulKelompok(judul: String, keterangan: String? = null) {
    Row(verticalAlignment = Alignment.Bottom, modifier = Modifier.fillMaxWidth()) {
        Text(
            judul,
            style = MaterialTheme.typography.titleLarge,
            fontWeight = FontWeight.ExtraBold,
            modifier = Modifier.weight(1f)
        )
        if (keterangan != null) {
            Text(
                keterangan,
                style = MaterialTheme.typography.bodyMedium,
                color = MaterialTheme.colorScheme.onSurfaceVariant
            )
        }
    }
}

/** Ubin kategori bergulir mendatar: ikon berwarna, nama, dan jumlah produk. Ubin terpilih berwarna ungu penuh. */
@Composable
private fun BarisKategori(daftar: List<ProdukKasir>, terpilih: String, onPilih: (String) -> Unit) {
    val label = stringResource(R.string.kasir_kategori)
    Column(verticalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j3)) {
        JudulKelompok(stringResource(R.string.kasir_kategori_judul))
        Row(
            modifier =
            Modifier
                .fillMaxWidth()
                .horizontalScroll(rememberScrollState())
                .semantics { contentDescription = label }
                .selectableGroup(),
            horizontalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j3)
        ) {
            SaringProduk.kategori(daftar).forEach { kategori ->
                val jumlah = SaringProduk.saring(daftar, kategori, "").size
                UbinPilihKategori(kategori, jumlah, kategori == terpilih, onPilih = { onPilih(kategori) })
            }
        }
    }
}

@Composable
private fun UbinPilihKategori(kategori: String, jumlah: Int, terpilih: Boolean, onPilih: () -> Unit) {
    val skema = MaterialTheme.colorScheme
    val warna = warnaKategori(kategori)
    Surface(
        shape = RoundedCornerShape(SUDUT_KARTU_KASIR),
        color = if (terpilih) skema.primary else skema.surfaceContainerLowest,
        border = if (terpilih) null else BorderStroke(1.dp, skema.outlineVariant),
        shadowElevation = if (terpilih) TokenDad.Bayangan.level3 else 0.dp,
        modifier =
        Modifier
            .width(LEBAR_UBIN_KATEGORI)
            .clip(RoundedCornerShape(SUDUT_KARTU_KASIR))
            .selectable(selected = terpilih, role = Role.Tab, onClick = onPilih)
    ) {
        Column(Modifier.padding(TokenDad.Jarak.j3), verticalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j2)) {
            Box(
                modifier =
                Modifier
                    .size(UKURAN_IKON_UBIN)
                    .clip(CircleShape)
                    .background(if (terpilih) skema.onPrimary else warna.latar),
                contentAlignment = Alignment.Center
            ) {
                Icon(
                    painterResource(ikonKategori(kategori)),
                    contentDescription = null,
                    tint = if (terpilih) skema.primary else warna.teks
                )
            }
            Text(
                kategori,
                style = MaterialTheme.typography.titleSmall,
                fontWeight = FontWeight.Bold,
                color = if (terpilih) skema.onPrimary else skema.onSurface,
                maxLines = 1
            )
            Text(
                stringResource(R.string.kasir_jumlah_produk, jumlah),
                style = MaterialTheme.typography.labelSmall,
                color = if (terpilih) skema.onPrimary else skema.onSurfaceVariant
            )
        }
    }
}

/** Kartu produk: ilustrasi kategori di atas, nama dan varian, lalu harga dan tombol tambah bulat. */
@Composable
private fun KartuProduk(produk: ProdukKasir, diKeranjang: Int, onTambah: () -> Unit) {
    val labelTambah = stringResource(R.string.kasir_tambah_ke_keranjang, produk.nama, produk.varian)
    KartuDad(modifier = Modifier.fillMaxWidth().semantics { contentDescription = labelTambah }, onKlik = onTambah) {
        Box {
            UbinKategori(
                produk.kategori,
                ukuran = TINGGI_ILUSTRASI,
                ukuranIkon = UKURAN_IKON_ILUSTRASI,
                modifier = Modifier.fillMaxWidth()
            )
            if (diKeranjang > 0) {
                LencanaJumlah(diKeranjang, Modifier.align(Alignment.TopEnd).padding(TokenDad.Jarak.j2))
            }
        }
        Spacer(Modifier.height(TokenDad.Jarak.j3))
        Text(
            produk.nama,
            style = MaterialTheme.typography.titleSmall,
            fontWeight = FontWeight.Bold,
            maxLines = 1,
            overflow = TextOverflow.Ellipsis
        )
        Text(
            produk.varian,
            style = MaterialTheme.typography.bodySmall,
            color = MaterialTheme.colorScheme.onSurfaceVariant,
            maxLines = 1,
            overflow = TextOverflow.Ellipsis
        )
        Text(
            if (produk.moq > 1) stringResource(R.string.kasir_minimal, produk.moq, produk.satuan) else "",
            style = MaterialTheme.typography.labelSmall,
            color = WarnaStatusDad.menunggu.teks
        )
        Row(verticalAlignment = Alignment.CenterVertically) {
            Column(Modifier.weight(1f)) {
                Text(
                    FormatRupiah.teks(produk.hargaRp),
                    style = MaterialTheme.typography.titleMedium,
                    fontWeight = FontWeight.ExtraBold,
                    color = MaterialTheme.colorScheme.primary,
                    maxLines = 1
                )
                Text(
                    stringResource(R.string.kasir_per_satuan, produk.satuan),
                    style = MaterialTheme.typography.labelSmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant
                )
            }
            TandaTambah()
        }
    }
}

/** Tombol "+" bulat. Hanya tanda visual: seluruh kartu yang bisa diketuk dan dibacakan pembaca layar. */
@Composable
private fun TandaTambah() {
    Box(
        modifier =
        Modifier
            .size(UKURAN_TOMBOL_TAMBAH)
            .clip(CircleShape)
            .background(MaterialTheme.colorScheme.primary)
            .clearAndSetSemantics {},
        contentAlignment = Alignment.Center
    ) {
        Icon(
            painterResource(RDesain.drawable.dad_ikon_tambah),
            contentDescription = null,
            tint = MaterialTheme.colorScheme.onPrimary,
            modifier = Modifier.size(UKURAN_TOMBOL_TAMBAH / 2 + TokenDad.Jarak.j1)
        )
    }
}

@Composable
private fun LencanaJumlah(jumlah: Int, modifier: Modifier = Modifier) {
    Surface(shape = CircleShape, color = MaterialTheme.colorScheme.primary, modifier = modifier) {
        Text(
            stringResource(R.string.kasir_di_keranjang, jumlah),
            style = MaterialTheme.typography.labelMedium,
            fontWeight = FontWeight.Bold,
            color = MaterialTheme.colorScheme.onPrimary,
            modifier = Modifier.padding(horizontal = TokenDad.Jarak.j2, vertical = TokenDad.Jarak.j1)
        )
    }
}
