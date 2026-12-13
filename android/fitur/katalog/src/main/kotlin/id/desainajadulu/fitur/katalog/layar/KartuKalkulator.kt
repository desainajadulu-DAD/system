package id.desainajadulu.fitur.katalog.layar

import androidx.compose.animation.animateContentSize
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.text.input.rememberTextFieldState
import androidx.compose.material3.FilterChip
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.rememberUpdatedState
import androidx.compose.runtime.snapshotFlow
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.LiveRegionMode
import androidx.compose.ui.semantics.liveRegion
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.input.KeyboardType
import id.desainajadulu.core.data.katalog.DetailProduk
import id.desainajadulu.core.data.katalog.HasilKalkulator
import id.desainajadulu.core.data.katalog.dihitungDariLuas
import id.desainajadulu.core.desain.TokenDad
import id.desainajadulu.core.desain.komponen.FormatRupiah
import id.desainajadulu.core.desain.komponen.KolomTeks
import id.desainajadulu.fitur.katalog.R
import java.math.BigDecimal

private const val CM2_PER_M2 = 10_000L
private const val DESIMAL_LUAS = 4

/**
 * Kalkulator harga (F-020): staf memilih varian lalu mengisi ukuran (produk per m²) atau jumlah. Hasil memakai
 * rumus yang sama dengan server, termasuk penolakan di bawah MOQ. Produk tanpa harga resmi tidak dihitung.
 */
@Composable
internal fun KartuKalkulator(
    detail: DetailProduk,
    isian: IsianKalkulator,
    hasil: HasilKalkulator?,
    onUbah: ((IsianKalkulator) -> IsianKalkulator) -> Unit
) {
    Bagian(stringResource(R.string.katalog_bagian_kalkulator)) {
        if (detail.hargaBerlaku == null) {
            Text(
                stringResource(R.string.katalog_kalkulator_penawaran),
                style = MaterialTheme.typography.bodyMedium,
                color = MaterialTheme.colorScheme.onSurfaceVariant
            )
        } else {
            IsiKalkulator(detail, isian, hasil, onUbah)
        }
    }
}

@Composable
private fun IsiKalkulator(
    detail: DetailProduk,
    isian: IsianKalkulator,
    hasil: HasilKalkulator?,
    onUbah: ((IsianKalkulator) -> IsianKalkulator) -> Unit
) {
    Column(verticalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j3)) {
        PilihanVarian(detail, isian.idVarian) { id -> onUbah { it.copy(idVarian = id) } }
        val satuan = detail.produk.satuanJual.orEmpty()
        val moq = detail.produk.varian.firstOrNull { it.id == isian.idVarian }?.moq
        val petunjukMoq = moq?.let { stringResource(R.string.katalog_petunjuk_moq, it, satuan).trim() }
        if (detail.produk.dihitungDariLuas()) {
            Row(horizontalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j3)) {
                KolomAngka(isian.lebarCm, stringResource(R.string.katalog_lebar), Modifier.weight(1f)) { teks ->
                    onUbah { it.copy(lebarCm = teks) }
                }
                KolomAngka(isian.tinggiCm, stringResource(R.string.katalog_tinggi), Modifier.weight(1f)) { teks ->
                    onUbah { it.copy(tinggiCm = teks) }
                }
            }
            KolomAngka(isian.jumlah, stringResource(R.string.katalog_jumlah_lembar), Modifier.fillMaxWidth()) { teks ->
                onUbah { it.copy(jumlah = teks) }
            }
        } else {
            KolomAngka(
                isian.jumlah,
                stringResource(R.string.katalog_jumlah, satuan).replace(" ()", ""),
                Modifier.fillMaxWidth(),
                petunjukMoq
            ) { teks -> onUbah { it.copy(jumlah = teks) } }
        }
        HasilHitung(hasil, satuan, detail.produk.dihitungDariLuas())
    }
}

@Composable
private fun PilihanVarian(detail: DetailProduk, terpilih: String?, onPilih: (String) -> Unit) {
    val aktif = detail.produk.varian.filter { it.aktif }
    if (aktif.size < 2) return
    Text(stringResource(R.string.katalog_pilih_varian), style = MaterialTheme.typography.labelMedium)
    Row(
        modifier = Modifier.fillMaxWidth().horizontalScroll(rememberScrollState()),
        horizontalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j2)
    ) {
        aktif.forEach { v ->
            FilterChip(selected = terpilih == v.id, onClick = { onPilih(v.id) }, label = { Text(v.nama) })
        }
    }
}

@Composable
private fun KolomAngka(
    nilai: String,
    label: String,
    modifier: Modifier,
    petunjuk: String? = null,
    onBerubah: (String) -> Unit
) {
    val status = rememberTextFieldState(nilai)
    val laporkan by rememberUpdatedState(onBerubah)
    LaunchedEffect(status) { snapshotFlow { status.text.toString() }.collect { laporkan(it) } }
    KolomTeks(
        status = status,
        label = label,
        modifier = modifier,
        petunjuk = petunjuk,
        opsiKeyboard = KeyboardOptions(keyboardType = KeyboardType.Number),
        saringanMasukan = SaringanAngkaBulat
    )
}

@Composable
private fun HasilHitung(hasil: HasilKalkulator?, satuan: String, perLuas: Boolean) {
    Column(
        modifier = Modifier
            .fillMaxWidth()
            .animateContentSize()
            .semantics(mergeDescendants = true) { liveRegion = LiveRegionMode.Polite },
        verticalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j1)
    ) {
        when (hasil) {
            null -> Text(
                stringResource(R.string.katalog_isi_untuk_hitung),
                style = MaterialTheme.typography.bodyMedium,
                color = MaterialTheme.colorScheme.onSurfaceVariant
            )
            is HasilKalkulator.Ditolak -> Text(
                hasil.pesan,
                style = MaterialTheme.typography.bodyMedium,
                color = MaterialTheme.colorScheme.error
            )
            is HasilKalkulator.Berhasil -> HasilBerhasil(hasil, satuan, perLuas)
        }
    }
}

@Composable
private fun HasilBerhasil(hasil: HasilKalkulator.Berhasil, satuan: String, perLuas: Boolean) {
    Text(
        stringResource(R.string.katalog_total),
        style = MaterialTheme.typography.labelMedium,
        color = MaterialTheme.colorScheme.onSurfaceVariant
    )
    Text(
        FormatRupiah.teks(hasil.totalRp),
        style = MaterialTheme.typography.headlineMedium,
        color = MaterialTheme.colorScheme.primary
    )
    val hargaSatuan = FormatRupiah.teks(hasil.hargaSatuanRp)
    val rincian = if (perLuas) {
        val m2 = BigDecimal.valueOf(hasil.kuantitas).divide(BigDecimal.valueOf(CM2_PER_M2))
            .setScale(DESIMAL_LUAS).stripTrailingZeros().toPlainString().replace('.', ',')
        stringResource(R.string.katalog_rincian_luas, m2, hargaSatuan)
    } else {
        stringResource(R.string.katalog_rincian_jumlah, "${hasil.kuantitas} $satuan".trim(), hargaSatuan)
    }
    Text(rincian, style = MaterialTheme.typography.bodyMedium)
    Text(
        stringResource(R.string.katalog_pembulatan),
        style = MaterialTheme.typography.bodySmall,
        color = MaterialTheme.colorScheme.onSurfaceVariant
    )
}
