package id.desainajadulu.fitur.katalog.layar

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ColumnScope
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.semantics
import androidx.lifecycle.compose.LifecycleResumeEffect
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewmodel.compose.viewModel
import androidx.lifecycle.viewmodel.initializer
import androidx.lifecycle.viewmodel.viewModelFactory
import id.desainajadulu.core.data.katalog.DetailProduk
import id.desainajadulu.core.data.katalog.FakeKatalogRepository
import id.desainajadulu.core.data.katalog.KatalogRepository
import id.desainajadulu.core.data.katalog.KeadaanHarga
import id.desainajadulu.core.data.katalog.TingkatHarga
import id.desainajadulu.core.data.katalog.UsulanHarga
import id.desainajadulu.core.data.katalog.VarianProduk
import id.desainajadulu.core.desain.TokenDad
import id.desainajadulu.core.desain.komponen.BilahAtas
import id.desainajadulu.core.desain.komponen.FormatRupiah
import id.desainajadulu.core.desain.komponen.KartuDad
import id.desainajadulu.core.desain.komponen.KerangkaMemuat
import id.desainajadulu.core.desain.komponen.LayarGalat
import id.desainajadulu.core.desain.komponen.LayarKosong
import id.desainajadulu.fitur.katalog.R

/**
 * Detail produk (MST-07, TASK-022): informasi, varian dengan MOQ dan kelipatan, daftar harga berlaku, dan
 * kalkulator harga. Nilai yang belum diberikan Owner tampil "Belum diatur", tidak pernah diisi tebakan.
 */
@Composable
fun LayarDetailKatalog(
    kode: String,
    onKembali: () -> Unit,
    repositori: KatalogRepository? = null,
    model: DetailKatalogViewModel = viewModel(
        key = "detail-katalog-$kode",
        factory = viewModelFactory {
            initializer { DetailKatalogViewModel(repositori ?: FakeKatalogRepository(), kode) }
        }
    )
) {
    val keadaan by model.keadaan.collectAsStateWithLifecycle()
    LifecycleResumeEffect(model) {
        model.muat()
        onPauseOrDispose { }
    }
    val detail = keadaan.detail
    Column(Modifier.fillMaxSize()) {
        BilahAtas(judul = detail?.produk?.nama ?: stringResource(R.string.katalog_detail_judul), onKembali = onKembali)
        when {
            detail != null -> Column(
                modifier = Modifier
                    .fillMaxSize()
                    .verticalScroll(rememberScrollState())
                    .padding(TokenDad.Jarak.j4)
                    .widthIn(max = LEBAR_ISI_MAKSIMAL),
                verticalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j4)
            ) {
                Kepala(detail)
                KartuKalkulator(detail, keadaan.isian, keadaan.hasil, model::ubahIsian)
                BagianHarga(detail)
                BagianVarian(detail)
                BagianInfo(detail)
            }
            keadaan.galat != null -> LayarGalat(
                judul = stringResource(R.string.katalog_galat_detail),
                keterangan = pesanGalat(checkNotNull(keadaan.galat)),
                onCobaLagi = model::muat,
                memuat = keadaan.memuat
            )
            else -> KerangkaMemuat(Modifier.padding(TokenDad.Jarak.j4))
        }
    }
}

@Composable
private fun Kepala(d: DetailProduk) {
    val p = d.produk
    val keadaanHarga = if (d.hargaBerlaku != null) KeadaanHarga.BERLAKU else KeadaanHarga.PENAWARAN
    Column(
        Modifier.semantics(mergeDescendants = true) {
        },
        verticalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j1)
    ) {
        Text(p.nama, style = MaterialTheme.typography.titleLarge)
        Text(
            stringResource(R.string.katalog_kode_kategori, p.kode, p.kategori),
            style = MaterialTheme.typography.bodyMedium,
            color = MaterialTheme.colorScheme.onSurfaceVariant
        )
        Text(
            listOf(labelJalur(p.jalur), labelStatus(p.status)).joinToString(" · "),
            style = MaterialTheme.typography.bodySmall,
            color = MaterialTheme.colorScheme.onSurfaceVariant
        )
        Text(labelHarga(keadaanHarga), style = MaterialTheme.typography.labelLarge, color = warnaHarga(keadaanHarga))
    }
}

@Composable
internal fun Bagian(judul: String, isi: @Composable ColumnScope.() -> Unit) {
    KartuDad(modifier = Modifier.fillMaxWidth()) {
        Text(
            judul,
            style = MaterialTheme.typography.titleMedium,
            modifier = Modifier.padding(bottom = TokenDad.Jarak.j2).semantics { heading() }
        )
        Column(verticalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j3), content = isi)
    }
}

@Composable
internal fun Isian(label: String, nilai: String) {
    Column(Modifier.fillMaxWidth().semantics(mergeDescendants = true) {}) {
        Text(label, style = MaterialTheme.typography.labelMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
        Text(nilai, style = MaterialTheme.typography.bodyLarge)
    }
}

@Composable
private fun BagianInfo(d: DetailProduk) {
    val p = d.produk
    val belum = stringResource(R.string.katalog_belum_diatur)
    Bagian(stringResource(R.string.katalog_bagian_info)) {
        Isian(stringResource(R.string.katalog_satuan_jual), p.satuanJual ?: belum)
        Isian(stringResource(R.string.katalog_estimasi), teksEstimasi(p.estimasi))
        p.catatanSumber?.let { Isian(stringResource(R.string.katalog_catatan_sumber), it) }
    }
}

@Composable
private fun BagianVarian(d: DetailProduk) {
    val satuan = d.produk.satuanJual.orEmpty()
    val belum = stringResource(R.string.katalog_belum_diatur)
    Bagian(stringResource(R.string.katalog_bagian_varian)) {
        d.produk.varian.forEachIndexed { i, v ->
            if (i > 0) HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant)
            BarisVarian(v, satuan, belum)
        }
    }
}

@Composable
private fun BarisVarian(v: VarianProduk, satuan: String, belum: String) {
    Column(verticalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j1)) {
        Text(v.nama, style = MaterialTheme.typography.titleSmall)
        v.spesifikasi?.let {
            Text(it, style = MaterialTheme.typography.bodyMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
        }
        if (!v.aktif) {
            Text(
                stringResource(R.string.katalog_varian_nonaktif),
                style = MaterialTheme.typography.bodySmall,
                color = MaterialTheme.colorScheme.error
            )
        }
        Row(horizontalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j4)) {
            Column(Modifier.weight(1f)) {
                Isian(
                    stringResource(R.string.katalog_moq),
                    v.moq?.let { stringResource(R.string.katalog_moq_isi, it, satuan).trim() } ?: belum
                )
            }
            Column(Modifier.weight(1f)) {
                Isian(
                    stringResource(R.string.katalog_kelipatan),
                    v.kelipatan?.let { stringResource(R.string.katalog_moq_isi, it, satuan).trim() } ?: belum
                )
            }
        }
    }
}

@Composable
private fun BagianHarga(d: DetailProduk) {
    val berlaku = d.hargaBerlaku
    Bagian(stringResource(R.string.katalog_bagian_harga)) {
        if (berlaku == null) {
            LayarKosong(
                judul = stringResource(R.string.katalog_tanpa_harga_judul),
                keterangan = stringResource(R.string.katalog_tanpa_harga_isi)
            )
        } else {
            DaftarTingkat(berlaku, d)
        }
    }
}

@Composable
private fun DaftarTingkat(berlaku: UsulanHarga, d: DetailProduk) {
    val satuan = d.produk.satuanJual.orEmpty()
    d.produk.varian.forEach { v ->
        val tingkat = berlaku.tingkat.filter { it.idVarian == v.id }
        if (tingkat.isNotEmpty()) {
            Text(v.nama, style = MaterialTheme.typography.titleSmall)
            tingkat.forEach { BarisTingkat(it, satuan) }
        }
    }
    val penyetuju = berlaku.keputusan?.oleh?.nama ?: berlaku.diajukan.oleh.nama
    Text(
        stringResource(R.string.katalog_berlaku_mulai, tanggalSingkat(berlaku.berlakuMulai), penyetuju),
        style = MaterialTheme.typography.bodySmall,
        color = MaterialTheme.colorScheme.onSurfaceVariant
    )
    Text(
        stringResource(R.string.katalog_alasan_harga, berlaku.alasan),
        style = MaterialTheme.typography.bodySmall,
        color = MaterialTheme.colorScheme.onSurfaceVariant
    )
}

@Composable
private fun BarisTingkat(t: TingkatHarga, satuan: String) {
    val rentang = t.jumlahMaks?.let { stringResource(R.string.katalog_rentang, t.jumlahMin, it, satuan) }
        ?: stringResource(R.string.katalog_rentang_ke_atas, t.jumlahMin, satuan)
    Row(
        modifier = Modifier.fillMaxWidth().semantics(mergeDescendants = true) {},
        verticalAlignment = Alignment.CenterVertically
    ) {
        Text(rentang.trim(), style = MaterialTheme.typography.bodyMedium, modifier = Modifier.weight(1f))
        Text(FormatRupiah.teks(t.hargaRp), style = MaterialTheme.typography.bodyLarge)
    }
}
