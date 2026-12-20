package id.desainajadulu.fitur.kasir.layar

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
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
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import id.desainajadulu.core.desain.R as RDesain
import id.desainajadulu.core.desain.TokenDad
import id.desainajadulu.core.desain.komponen.FormatRupiah
import id.desainajadulu.core.desain.komponen.LayarKosong
import id.desainajadulu.core.desain.komponen.TombolIkon
import id.desainajadulu.core.desain.komponen.TombolUtama
import id.desainajadulu.fitur.kasir.R
import id.desainajadulu.fitur.kasir.model.BarisKeranjang
import id.desainajadulu.fitur.kasir.model.Keranjang

private val LEBAR_JUMLAH = 48.dp
private val UKURAN_GAMBAR_KECIL = 56.dp

/** Isi keranjang, total, dan tombol bayar. Tombol bayar nonaktif dengan alasan bila belum siap. */
@Composable
fun BagianKeranjang(
    keranjang: Keranjang,
    model: KasirViewModel,
    modifier: Modifier = Modifier,
    tampilkanKembali: Boolean = true
) {
    // Kode produk yang catatannya sedang diisi; disimpan agar lembar tetap terbuka saat layar diputar.
    var kodeCatatan by rememberSaveable { mutableStateOf<String?>(null) }
    keranjang.baris.firstOrNull { it.produk.kode == kodeCatatan }?.let { baris ->
        LembarCatatanBaris(
            baris = baris,
            onSimpan = { model.ubahCatatan(baris.produk.kode, it) },
            onTutup = { kodeCatatan = null }
        )
    }
    Column(modifier) {
        JudulBagian(
            judul = stringResource(R.string.kasir_keranjang_judul),
            onKembali = if (tampilkanKembali) ({ model.mundur() }) else null,
            keterangan = if (keranjang.kosong) {
                null
            } else {
                stringResource(
                    R.string.kasir_ringkasan_barang,
                    keranjang.jumlahBarang
                )
            }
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
                    BarisItemKeranjang(
                        baris,
                        onUbah = { jumlah -> model.ubahJumlah(baris.produk.kode, jumlah) },
                        onCatatan = { kodeCatatan = baris.produk.kode }
                    )
                    androidx.compose.material3.HorizontalDivider(
                        Modifier.padding(horizontal = 16.dp),
                        color = MaterialTheme.colorScheme.outlineVariant
                    )
                }
            }
        }
        KakiTotal(keranjang, onBayar = model::keBayar)
    }
}

@Composable
private fun BarisItemKeranjang(baris: BarisKeranjang, onUbah: (Int) -> Unit, onCatatan: () -> Unit) {
    val produk = baris.produk
    val labelHapus = stringResource(R.string.kasir_hapus, produk.nama)
    Row(
        modifier = Modifier.fillMaxWidth().padding(horizontal = TokenDad.Jarak.j4, vertical = TokenDad.Jarak.j2),
        verticalAlignment = Alignment.Top,
        horizontalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j3)
    ) {
        GambarProduk(produk, Modifier.size(UKURAN_GAMBAR_KECIL))
        Column(Modifier.weight(1f)) {
            Row(verticalAlignment = Alignment.Top) {
                Column(Modifier.weight(1f)) {
                    Text(produk.nama, style = MaterialTheme.typography.titleSmall, fontWeight = FontWeight.Bold)
                }
                Text(
                    FormatRupiah.teks(baris.subtotalRp),
                    style = MaterialTheme.typography.titleSmall,
                    fontWeight = FontWeight.ExtraBold,
                    color = MaterialTheme.colorScheme.primary
                )
            }
            Text(
                produk.varian,
                style = MaterialTheme.typography.bodySmall,
                color = MaterialTheme.colorScheme.onSurfaceVariant
            )
            Text(
                stringResource(R.string.kasir_harga_per, FormatRupiah.teks(produk.hargaRp), produk.satuan),
                style = MaterialTheme.typography.labelSmall,
                color = MaterialTheme.colorScheme.onSurfaceVariant
            )
            Row(Modifier.padding(top = 4.dp), verticalAlignment = Alignment.CenterVertically) {
                Box(Modifier.weight(1f)) { PengaturJumlah(baris, onUbah) }
                TombolIkon(
                    ikon = painterResource(R.drawable.kasir_ikon_hapus),
                    label = labelHapus,
                    onKlik = { onUbah(0) }
                )
            }
            if (baris.tidakSah) {
                Text(
                    if (baris.kurangDariMoq) {
                        stringResource(R.string.kasir_galat_moq, produk.moq, produk.satuan)
                    } else {
                        stringResource(R.string.kasir_galat_kelipatan, produk.moq, produk.langkah)
                    },
                    style = MaterialTheme.typography.bodySmall,
                    color = MaterialTheme.colorScheme.error
                )
            }
            CatatanBarisKeranjang(baris, onBuka = onCatatan)
        }
    }
}

/** Tombol kurang dan tambah dalam satu pil abu-ungu muda, jumlah di tengah. */
@Composable
private fun PengaturJumlah(baris: BarisKeranjang, onUbah: (Int) -> Unit) {
    val produk = baris.produk
    Surface(
        shape = MaterialTheme.shapes.medium,
        color = MaterialTheme.colorScheme.surfaceContainerLow,
        border = androidx.compose.foundation.BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant)
    ) {
        Row(verticalAlignment = Alignment.CenterVertically) {
            TombolIkon(
                modifier = Modifier.tutupPengatur(),
                ikon = painterResource(R.drawable.kasir_ikon_kurang),
                label = stringResource(R.string.kasir_kurangi, produk.nama),
                onKlik = { onUbah(baris.jumlah - baris.produk.langkah) }
            )
            Text(
                stringResource(R.string.kasir_jumlah_satuan, baris.jumlah, produk.satuan),
                style = MaterialTheme.typography.bodyLarge,
                fontWeight = FontWeight.Bold,
                textAlign = TextAlign.Center,
                modifier = Modifier.sorotPerubahan(
                    baris.jumlah
                ).weight(1f, fill = false).widthIn(min = LEBAR_JUMLAH, max = 74.dp)
            )
            TombolIkon(
                modifier = Modifier.tutupPengatur(),
                ikon = painterResource(RDesain.drawable.dad_ikon_tambah),
                label = stringResource(R.string.kasir_tambahi, produk.nama),
                onKlik = { onUbah(baris.jumlah + baris.produk.langkah) }
            )
        }
    }
}

@Composable
private fun Modifier.tutupPengatur(): Modifier = padding(4.dp)
    .background(MaterialTheme.colorScheme.surfaceContainerLowest, MaterialTheme.shapes.small)
    .border(1.dp, MaterialTheme.colorScheme.outlineVariant, MaterialTheme.shapes.small)

@Composable
private fun KakiTotal(keranjang: Keranjang, onBayar: () -> Unit) {
    val alasan =
        when {
            keranjang.kosong -> stringResource(R.string.kasir_bayar_alasan_kosong)
            keranjang.baris.any { it.tidakSah } -> stringResource(R.string.kasir_bayar_alasan_moq)
            keranjang.belumBercatatan != null ->
                stringResource(R.string.kasir_bayar_alasan_catatan, keranjang.belumBercatatan?.produk?.nama.orEmpty())
            else -> null
        }
    Surface(
        color = MaterialTheme.colorScheme.surfaceContainerLowest,
        shadowElevation = TokenDad.Bayangan.level3,
        shape = RoundedCornerShape(topStart = SUDUT_KARTU_KASIR, topEnd = SUDUT_KARTU_KASIR),
        modifier = Modifier.fillMaxWidth()
    ) {
        Column(Modifier.padding(TokenDad.Jarak.j4), verticalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j3)) {
            Row(
                Modifier.fillMaxWidth().clip(MaterialTheme.shapes.medium)
                    .background(MaterialTheme.colorScheme.primaryContainer).padding(12.dp),
                verticalAlignment = Alignment.CenterVertically
            ) {
                Text(
                    stringResource(R.string.kasir_total),
                    style = MaterialTheme.typography.titleMedium,
                    modifier = Modifier.weight(1f)
                )
                Text(
                    FormatRupiah.teks(keranjang.totalRp),
                    style = MaterialTheme.typography.headlineSmall,
                    fontWeight = FontWeight.ExtraBold,
                    color = MaterialTheme.colorScheme.primary
                )
            }
            TombolUtama(
                teks = stringResource(R.string.kasir_bayar_tombol, FormatRupiah.teks(keranjang.totalRp)),
                onKlik = onBayar,
                ikon = painterResource(R.drawable.kasir_ikon_dompet),
                aktif = alasan == null,
                alasanNonaktif = alasan,
                modifier = Modifier.fillMaxWidth()
            )
        }
    }
}

/** Bilah ungu melayang di bawah daftar produk (HP): ikon keranjang, jumlah barang, total, dan ajakan buka keranjang. */
@Composable
fun BilahRingkasanKeranjang(keranjang: Keranjang, onLihat: () -> Unit) {
    if (keranjang.kosong) return
    val skema = MaterialTheme.colorScheme
    Surface(
        shape = RoundedCornerShape(SUDUT_KARTU_KASIR),
        color = androidx.compose.ui.graphics.Color.Transparent,
        shadowElevation = 0.dp,
        modifier =
        Modifier
            .fillMaxWidth()
            .padding(horizontal = TokenDad.Jarak.j3, vertical = TokenDad.Jarak.j2)
            .clip(RoundedCornerShape(SUDUT_KARTU_KASIR))
            .background(aksenKasir())
            .clickable(role = Role.Button, onClick = onLihat)
    ) {
        Row(
            modifier = Modifier.padding(horizontal = TokenDad.Jarak.j3, vertical = TokenDad.Jarak.j2),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j2)
        ) {
            Box(
                Modifier.size(36.dp).clip(CircleShape).background(skema.onPrimary),
                contentAlignment = Alignment.Center
            ) {
                Icon(painterResource(R.drawable.kasir_ikon_keranjang), contentDescription = null, tint = skema.primary)
            }
            Column(Modifier.weight(1f)) {
                Text(
                    stringResource(R.string.kasir_ringkasan_barang, keranjang.jumlahBarang),
                    style = MaterialTheme.typography.bodyMedium,
                    color = skema.onPrimary
                )
                Text(
                    FormatRupiah.teks(keranjang.totalRp),
                    style = MaterialTheme.typography.titleMedium,
                    fontWeight = FontWeight.ExtraBold,
                    color = skema.onPrimary
                )
            }
            Text(
                stringResource(R.string.kasir_lihat_keranjang),
                style = MaterialTheme.typography.labelLarge,
                fontWeight = FontWeight.Bold,
                color = skema.primary,
                modifier =
                Modifier
                    .clip(CircleShape)
                    .background(skema.onPrimary)
                    .padding(horizontal = TokenDad.Jarak.j3, vertical = TokenDad.Jarak.j2)
            )
        }
    }
}

/** Judul bagian dengan tombol kembali opsional (HP). */
@Composable
internal fun JudulBagian(judul: String, onKembali: (() -> Unit)?, keterangan: String? = null) {
    Row(
        modifier =
        Modifier
            .fillMaxWidth()
            .heightIn(min = TokenDad.Jarak.areaSentuhMinimal)
            .padding(horizontal = TokenDad.Jarak.j2, vertical = TokenDad.Jarak.j2),
        verticalAlignment = Alignment.CenterVertically
    ) {
        if (onKembali == null) {
            Icon(
                painterResource(R.drawable.kasir_ikon_keranjang),
                contentDescription = null,
                tint = MaterialTheme.colorScheme.primary,
                modifier = Modifier.padding(start = 8.dp)
            )
        }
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
            fontWeight = FontWeight.ExtraBold,
            modifier = Modifier.weight(1f).padding(horizontal = TokenDad.Jarak.j2)
        )
        if (keterangan != null) {
            Text(
                keterangan,
                style = MaterialTheme.typography.labelLarge,
                color = MaterialTheme.colorScheme.onPrimary,
                modifier = Modifier.padding(end = 8.dp).clip(MaterialTheme.shapes.small)
                    .background(MaterialTheme.colorScheme.primary).padding(horizontal = 8.dp, vertical = 4.dp)
            )
        }
    }
}
