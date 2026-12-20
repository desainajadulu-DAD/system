package id.desainajadulu.fitur.kasir.layar

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.aspectRatio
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
import androidx.compose.ui.platform.LocalDensity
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

private val LEBAR_MINIMAL_KARTU = 140.dp
private const val RASIO_FOTO = 1.45f
private val UKURAN_TOMBOL_TAMBAH = 28.dp
private val LEBAR_UBIN_KATEGORI = 70.dp
private val UKURAN_IKON_UBIN = 32.dp

/**
 * Bagian kiri kasir, bergulir sebagai satu kesatuan: kepala dan pencarian, ringkasan sesi,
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
    val jarak = if (lebar) TokenDad.Jarak.j4 else TokenDad.Jarak.j3
    LazyVerticalGrid(
        columns = GridCells.Adaptive(LEBAR_MINIMAL_KARTU),
        contentPadding = PaddingValues(jarak),
        horizontalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j3),
        verticalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j3),
        modifier = modifier.testTag(TAG_GRID_PRODUK)
    ) {
        selebar { KepalaKasir(isi.namaKasir, isi.onTutupKasir) }
        selebar { RingkasanKasir(keadaan) }
        selebar { AksiSesi(isi, keadaan.sesi?.id) }
        selebar { KolomCari(kataCari, Modifier.fillMaxWidth()) }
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
    BoxWithConstraints(Modifier.fillMaxWidth()) {
        val lebar = maxWidth >= 500.dp
        Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
            if (!lebar) LabelDataContoh()
            Row(verticalAlignment = Alignment.CenterVertically, modifier = Modifier.fillMaxWidth()) {
                Text(
                    judul,
                    style = MaterialTheme.typography.titleLarge,
                    fontWeight = FontWeight.ExtraBold,
                    modifier = Modifier.weight(1f)
                )
                if (lebar) LabelDataContoh(Modifier.padding(end = 12.dp))
                if (keterangan != null) {
                    Text(
                        keterangan,
                        style = MaterialTheme.typography.bodyMedium,
                        color = MaterialTheme.colorScheme.onSurfaceVariant
                    )
                }
            }
        }
    }
}

/** Ubin kategori bergulir mendatar: ikon berwarna, nama, dan jumlah produk. Ubin terpilih berwarna ungu penuh. */
@Composable
private fun BarisKategori(daftar: List<ProdukKasir>, terpilih: String, onPilih: (String) -> Unit) {
    val label = stringResource(R.string.kasir_kategori)
    BoxWithConstraints(Modifier.fillMaxWidth()) {
        val kategori = SaringProduk.kategori(daftar)
        val skala = LocalDensity.current.fontScale.coerceAtLeast(1f)
        val pendek = maxWidth < 492.dp * skala
        val lebarUbin = LEBAR_UBIN_KATEGORI * skala
        val jarak = if (pendek) 4.dp else 8.dp
        val muat = maxWidth >= (lebarUbin + jarak) * kategori.size - jarak
        val gulir = rememberScrollState()
        Row(
            modifier = Modifier.fillMaxWidth()
                .then(if (muat) Modifier else Modifier.horizontalScroll(gulir))
                .semantics { contentDescription = label }
                .selectableGroup(),
            horizontalArrangement = Arrangement.spacedBy(jarak)
        ) {
            kategori.forEach { nama ->
                UbinPilihKategori(
                    nama,
                    SaringProduk.saring(daftar, nama, "").size,
                    nama == terpilih,
                    if (muat) Modifier.weight(1f) else Modifier.width(lebarUbin + 10.dp),
                    ringkas = pendek,
                    onPilih = { onPilih(nama) }
                )
            }
        }
    }
}

@Composable
private fun UbinPilihKategori(
    kategori: String,
    jumlah: Int,
    terpilih: Boolean,
    modifier: Modifier,
    ringkas: Boolean,
    onPilih: () -> Unit
) {
    val skema = MaterialTheme.colorScheme
    val warna = warnaKategori(kategori)
    Surface(
        shape = RoundedCornerShape(SUDUT_KARTU_KASIR),
        color = if (terpilih) androidx.compose.ui.graphics.Color.Transparent else skema.surfaceContainerLowest,
        border = if (terpilih) null else BorderStroke(1.dp, skema.outlineVariant),
        modifier =
        modifier
            .clip(RoundedCornerShape(SUDUT_KARTU_KASIR))
            .then(if (terpilih) Modifier.background(aksenKasir()) else Modifier)
            .then(if (terpilih) Modifier.bingkaiKategori() else Modifier.padding(2.dp))
            .selectable(selected = terpilih, role = Role.Tab, onClick = onPilih)
    ) {
        Column(
            Modifier.fillMaxWidth().padding(vertical = if (ringkas) 4.dp else 8.dp),
            horizontalAlignment = Alignment.CenterHorizontally
        ) {
            Box(
                modifier =
                Modifier
                    .size(UKURAN_IKON_UBIN)
                    .sorotPerubahan(terpilih)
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
                style = if (ringkas) MaterialTheme.typography.labelSmall else MaterialTheme.typography.titleSmall,
                fontWeight = FontWeight.Bold,
                color = if (terpilih) skema.onPrimary else skema.onSurface,
                maxLines = 1
            )
            if (!ringkas) {
                Text(
                    stringResource(R.string.kasir_jumlah_produk, jumlah),
                    style = MaterialTheme.typography.labelSmall,
                    color = if (terpilih) skema.onPrimary else skema.onSurfaceVariant
                )
            }
        }
    }
}

/** Kartu produk: ilustrasi kategori di atas, nama dan varian, lalu harga dan tombol tambah bulat. */
@Composable
private fun KartuProduk(produk: ProdukKasir, diKeranjang: Int, onTambah: () -> Unit) {
    val labelTambah = stringResource(R.string.kasir_tambah_ke_keranjang, produk.nama, produk.varian)
    KartuDad(
        modifier = Modifier.fillMaxWidth().semantics {
            contentDescription = labelTambah
        },
        onKlik = onTambah,
        jarakIsi = 8.dp
    ) {
        PratinjauProduk(produk, diKeranjang)
        Spacer(Modifier.height(TokenDad.Jarak.j2))
        Text(
            produk.nama,
            style = MaterialTheme.typography.titleSmall,
            fontWeight = FontWeight.Bold,
            maxLines = 2,
            overflow = TextOverflow.Ellipsis
        )
        Text(
            produk.varian,
            style = MaterialTheme.typography.bodySmall,
            color = MaterialTheme.colorScheme.onSurfaceVariant,
            maxLines = 2,
            overflow = TextOverflow.Ellipsis
        )

        Row(Modifier.padding(top = 4.dp), verticalAlignment = Alignment.CenterVertically) {
            Column(Modifier.weight(1f)) {
                Text(
                    FormatRupiah.teks(produk.hargaRp),
                    style = MaterialTheme.typography.titleSmall,
                    fontWeight = FontWeight.ExtraBold,
                    color = MaterialTheme.colorScheme.onPrimaryContainer
                )
                Text(
                    stringResource(R.string.kasir_per_satuan, produk.satuan),
                    style = MaterialTheme.typography.labelSmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant
                )
            }
            TandaTambah(diKeranjang)
        }
    }
}

/** Tombol "+" bulat. Hanya tanda visual: seluruh kartu yang bisa diketuk dan dibacakan pembaca layar. */
@Composable
private fun TandaTambah(jumlah: Int) {
    Box(
        modifier =
        Modifier
            .size(UKURAN_TOMBOL_TAMBAH)
            .sorotPerubahan(jumlah)
            .clip(MaterialTheme.shapes.small)
            .background(aksenKasir())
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
    Surface(
        shape = CircleShape,
        color = MaterialTheme.colorScheme.primary,
        modifier = modifier.sorotPerubahan(jumlah)
    ) {
        Text(
            stringResource(R.string.kasir_di_keranjang, jumlah),
            style = MaterialTheme.typography.labelMedium,
            fontWeight = FontWeight.Bold,
            color = MaterialTheme.colorScheme.onPrimary,
            modifier = Modifier.padding(horizontal = TokenDad.Jarak.j2, vertical = TokenDad.Jarak.j1)
        )
    }
}

@Composable
private fun PratinjauProduk(produk: ProdukKasir, diKeranjang: Int) {
    Box {
        GambarProduk(produk, Modifier.fillMaxWidth().aspectRatio(RASIO_FOTO))
        if (produk.moq > 1) {
            val warna = WarnaStatusDad.menunggu
            Surface(
                modifier = Modifier.align(Alignment.BottomStart).padding(4.dp),
                color = warna.latar,
                shape = MaterialTheme.shapes.small
            ) {
                Text(
                    stringResource(R.string.kasir_minimal, produk.moq, produk.satuan),
                    style = MaterialTheme.typography.labelSmall,
                    color = warna.teks,
                    modifier = Modifier.padding(horizontal = 4.dp)
                )
            }
        }
        if (diKeranjang > 0) {
            LencanaJumlah(diKeranjang, Modifier.align(Alignment.TopEnd).padding(TokenDad.Jarak.j2))
        }
    }
}

@Composable
private fun Modifier.bingkaiKategori(): Modifier =
    border(1.dp, MaterialTheme.colorScheme.primary, MaterialTheme.shapes.medium)
        .padding(2.dp)
        .border(1.dp, MaterialTheme.colorScheme.onPrimary, RoundedCornerShape(10.dp))
