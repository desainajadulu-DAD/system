package id.desainajadulu.fitur.kasir.layar

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import id.desainajadulu.core.desain.R as RDesain
import id.desainajadulu.core.desain.TokenDad
import id.desainajadulu.core.desain.komponen.FormatRupiah
import id.desainajadulu.core.desain.komponen.LayarKosong
import id.desainajadulu.core.desain.komponen.TombolIkon
import id.desainajadulu.core.desain.komponen.TombolKedua
import id.desainajadulu.core.desain.komponen.TombolTeks
import id.desainajadulu.core.desain.komponen.TombolUtama
import id.desainajadulu.fitur.kasir.R
import id.desainajadulu.fitur.kasir.model.BarisKeranjang
import id.desainajadulu.fitur.kasir.model.Keranjang

private val LEBAR_JUMLAH = 56.dp

/** Isi keranjang, total, dan tombol bayar. Tombol bayar nonaktif dengan alasan bila belum siap. */
@Composable
fun BagianKeranjang(
    keranjang: Keranjang,
    model: KasirViewModel,
    modifier: Modifier = Modifier,
    tampilkanKembali: Boolean = true
) {
    Column(modifier) {
        JudulBagian(
            judul = stringResource(R.string.kasir_keranjang_judul),
            onKembali = if (tampilkanKembali) ({ model.mundur() }) else null
        )
        if (keranjang.kosong) {
            LayarKosong(
                judul = stringResource(R.string.kasir_keranjang_kosong_judul),
                keterangan = stringResource(R.string.kasir_keranjang_kosong_keterangan),
                modifier = Modifier.weight(1f)
            )
        } else {
            LazyColumn(
                modifier = Modifier.weight(1f),
                contentPadding = PaddingValues(vertical = TokenDad.Jarak.j2)
            ) {
                items(keranjang.baris, key = { it.produk.kode }) { baris ->
                    BarisItemKeranjang(baris, onUbah = { jumlah -> model.ubahJumlah(baris.produk.kode, jumlah) })
                    HorizontalDivider(Modifier.padding(horizontal = TokenDad.Jarak.j4))
                }
            }
        }
        KakiTotal(keranjang, onBayar = model::keBayar)
    }
}

@Composable
private fun BarisItemKeranjang(baris: BarisKeranjang, onUbah: (Int) -> Unit) {
    val produk = baris.produk
    val labelHapus = stringResource(R.string.kasir_hapus, produk.nama)
    Column(Modifier.fillMaxWidth().padding(horizontal = TokenDad.Jarak.j4, vertical = TokenDad.Jarak.j2)) {
        Row(verticalAlignment = Alignment.Top) {
            Column(Modifier.weight(1f)) {
                Text(produk.nama, style = MaterialTheme.typography.titleSmall)
                Text(
                    "${produk.varian} · ${stringResource(
                        R.string.kasir_harga_per,
                        FormatRupiah.teks(produk.hargaRp),
                        produk.satuan
                    )}",
                    style = MaterialTheme.typography.bodySmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant
                )
            }
            Text(
                FormatRupiah.teks(baris.subtotalRp),
                style = MaterialTheme.typography.titleSmall,
                fontWeight = FontWeight.Bold
            )
        }
        Row(verticalAlignment = Alignment.CenterVertically) {
            TombolIkon(
                ikon = painterResource(R.drawable.kasir_ikon_kurang),
                label = stringResource(R.string.kasir_kurangi, produk.nama),
                onKlik = { onUbah(baris.jumlah - 1) }
            )
            Text(
                stringResource(R.string.kasir_jumlah_satuan, baris.jumlah, produk.satuan),
                style = MaterialTheme.typography.bodyLarge,
                textAlign = TextAlign.Center,
                modifier = Modifier.widthIn(min = LEBAR_JUMLAH)
            )
            TombolIkon(
                ikon = painterResource(RDesain.drawable.dad_ikon_tambah),
                label = stringResource(R.string.kasir_tambahi, produk.nama),
                onKlik = { onUbah(baris.jumlah + 1) }
            )
            Spacer(Modifier.weight(1f))
            TombolTeks(
                teks = stringResource(R.string.kasir_hapus_singkat),
                modifier = Modifier.semantics { contentDescription = labelHapus },
                onKlik = { onUbah(0) }
            )
        }
        if (baris.kurangDariMoq) {
            Text(
                stringResource(R.string.kasir_galat_moq, produk.moq, produk.satuan),
                style = MaterialTheme.typography.bodySmall,
                color = MaterialTheme.colorScheme.error
            )
        }
    }
}

@Composable
private fun KakiTotal(keranjang: Keranjang, onBayar: () -> Unit) {
    val alasan =
        when {
            keranjang.kosong -> stringResource(R.string.kasir_bayar_alasan_kosong)
            !keranjang.siapDibayar -> stringResource(R.string.kasir_bayar_alasan_moq)
            else -> null
        }
    Surface(tonalElevation = TokenDad.Bayangan.level2, modifier = Modifier.fillMaxWidth()) {
        Column(Modifier.padding(TokenDad.Jarak.j4), verticalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j3)) {
            Row(verticalAlignment = Alignment.CenterVertically) {
                Text(
                    stringResource(R.string.kasir_total),
                    style = MaterialTheme.typography.titleMedium,
                    modifier = Modifier.weight(1f)
                )
                Text(
                    FormatRupiah.teks(keranjang.totalRp),
                    style = MaterialTheme.typography.headlineSmall,
                    fontWeight = FontWeight.Bold,
                    color = MaterialTheme.colorScheme.primary
                )
            }
            TombolUtama(
                teks = stringResource(R.string.kasir_bayar_tombol, FormatRupiah.teks(keranjang.totalRp)),
                onKlik = onBayar,
                aktif = alasan == null,
                alasanNonaktif = alasan,
                modifier = Modifier.fillMaxWidth()
            )
        }
    }
}

/** Bilah bawah daftar produk di HP: jumlah barang, total, dan tombol lihat keranjang. */
@Composable
fun BilahRingkasanKeranjang(keranjang: Keranjang, onLihat: () -> Unit) {
    if (keranjang.kosong) return
    Surface(color = MaterialTheme.colorScheme.primaryContainer, modifier = Modifier.fillMaxWidth()) {
        Row(
            modifier = Modifier.padding(horizontal = TokenDad.Jarak.j4, vertical = TokenDad.Jarak.j3),
            verticalAlignment = Alignment.CenterVertically
        ) {
            Column(Modifier.weight(1f)) {
                Text(
                    stringResource(R.string.kasir_ringkasan_barang, keranjang.jumlahBarang),
                    style = MaterialTheme.typography.bodyMedium,
                    color = MaterialTheme.colorScheme.onPrimaryContainer
                )
                Text(
                    FormatRupiah.teks(keranjang.totalRp),
                    style = MaterialTheme.typography.titleLarge,
                    fontWeight = FontWeight.Bold,
                    color = MaterialTheme.colorScheme.onPrimaryContainer
                )
            }
            TombolKedua(teks = stringResource(R.string.kasir_lihat_keranjang), onKlik = onLihat)
        }
    }
}

/** Judul bagian dengan tombol kembali opsional (HP). */
@Composable
internal fun JudulBagian(judul: String, onKembali: (() -> Unit)?) {
    Row(
        modifier = Modifier.fillMaxWidth().padding(horizontal = TokenDad.Jarak.j2, vertical = TokenDad.Jarak.j1),
        verticalAlignment = Alignment.CenterVertically
    ) {
        if (onKembali != null) {
            TombolIkon(
                ikon = painterResource(R.drawable.kasir_ikon_kembali),
                label = stringResource(R.string.kasir_kembali),
                onKlik = onKembali
            )
        }
        Text(
            judul,
            style = MaterialTheme.typography.titleLarge,
            modifier = Modifier.padding(horizontal = TokenDad.Jarak.j2)
        )
    }
}
