package id.desainajadulu.fitur.kasir.layar

import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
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
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import id.desainajadulu.core.desain.R as RDesain
import id.desainajadulu.core.desain.TokenDad
import id.desainajadulu.core.desain.komponen.FormatRupiah
import id.desainajadulu.core.desain.komponen.LayarKosong
import id.desainajadulu.core.desain.komponen.TombolIkon
import id.desainajadulu.core.desain.komponen.TombolTeks
import id.desainajadulu.core.desain.komponen.TombolUtama
import id.desainajadulu.fitur.kasir.R
import id.desainajadulu.fitur.kasir.model.BarisKeranjang
import id.desainajadulu.fitur.kasir.model.Keranjang

private val LEBAR_JUMLAH = 56.dp
private val UKURAN_GAMBAR_KECIL = 48.dp
private val UKURAN_IKON_GAMBAR_KECIL = 24.dp
private val UKURAN_HIASAN_SALDO = 140.dp

/** Isi keranjang, total, dan tombol bayar. Tombol bayar nonaktif dengan alasan bila belum siap. */
@Composable
fun BagianKeranjang(
    keranjang: Keranjang,
    model: KasirViewModel,
    modifier: Modifier = Modifier,
    tampilkanKembali: Boolean = true,
    saldoAwalRp: Long? = null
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
        if (saldoAwalRp != null) {
            KartuSaldoLaci(saldoAwalRp, Modifier.padding(horizontal = TokenDad.Jarak.j4, vertical = TokenDad.Jarak.j2))
        }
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
        UbinKategori(produk.kategori, ukuran = UKURAN_GAMBAR_KECIL, ukuranIkon = UKURAN_IKON_GAMBAR_KECIL)
        Column(Modifier.weight(1f)) {
            Row(verticalAlignment = Alignment.Top) {
                Column(Modifier.weight(1f)) {
                    Text(produk.nama, style = MaterialTheme.typography.titleSmall, fontWeight = FontWeight.Bold)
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
                    fontWeight = FontWeight.ExtraBold,
                    color = MaterialTheme.colorScheme.primary
                )
            }
            Row(verticalAlignment = Alignment.CenterVertically) {
                PengaturJumlah(baris, onUbah)
                Spacer(Modifier.weight(1f))
                TombolTeks(
                    teks = stringResource(R.string.kasir_hapus_singkat),
                    modifier = Modifier.semantics { contentDescription = labelHapus },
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
    Surface(shape = CircleShape, color = MaterialTheme.colorScheme.surfaceContainerLow) {
        Row(verticalAlignment = Alignment.CenterVertically) {
            TombolIkon(
                ikon = painterResource(R.drawable.kasir_ikon_kurang),
                label = stringResource(R.string.kasir_kurangi, produk.nama),
                onKlik = { onUbah(baris.jumlah - baris.produk.langkah) }
            )
            Text(
                stringResource(R.string.kasir_jumlah_satuan, baris.jumlah, produk.satuan),
                style = MaterialTheme.typography.bodyLarge,
                fontWeight = FontWeight.Bold,
                textAlign = TextAlign.Center,
                modifier = Modifier.widthIn(min = LEBAR_JUMLAH)
            )
            TombolIkon(
                ikon = painterResource(RDesain.drawable.dad_ikon_tambah),
                label = stringResource(R.string.kasir_tambahi, produk.nama),
                onKlik = { onUbah(baris.jumlah + baris.produk.langkah) }
            )
        }
    }
}

/**
 * Kartu saldo laci bergaya kartu saldo dompet digital: ungu bermerek, saldo awal hasil hitung, dan status kasir.
 * Hanya angka yang benar-benar diisi kasir saat buka kasir (KSR-01).
 */
@Composable
private fun KartuSaldoLaci(saldoAwalRp: Long, modifier: Modifier = Modifier) {
    val warna = warnaMerekKasir()
    Box(
        modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(SUDUT_KARTU_KASIR))
            .background(warna.gradasi)
    ) {
        HiasanMerek(warna, UKURAN_HIASAN_SALDO)
        Column(Modifier.padding(TokenDad.Jarak.j5), verticalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j1)) {
            Row(verticalAlignment = Alignment.CenterVertically) {
                Text(
                    stringResource(R.string.kasir_saldo_laci),
                    style = MaterialTheme.typography.bodyMedium,
                    color = warna.teks,
                    modifier = Modifier.weight(1f)
                )
                Icon(painterResource(R.drawable.kasir_ikon_dompet), contentDescription = null, tint = warna.teks)
            }
            Text(
                FormatRupiah.teks(saldoAwalRp),
                style = MaterialTheme.typography.headlineMedium,
                fontWeight = FontWeight.ExtraBold,
                color = warna.teks
            )
            Spacer(Modifier.height(TokenDad.Jarak.j1))
            PilStatus(stringResource(R.string.kasir_spanduk_status), warna)
        }
    }
}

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
            Row(verticalAlignment = Alignment.CenterVertically) {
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
        color = skema.primary,
        shadowElevation = TokenDad.Bayangan.level4,
        modifier =
        Modifier
            .fillMaxWidth()
            .padding(horizontal = TokenDad.Jarak.j4, vertical = TokenDad.Jarak.j3)
            .clip(RoundedCornerShape(SUDUT_KARTU_KASIR))
            .clickable(role = Role.Button, onClick = onLihat)
    ) {
        Row(
            modifier = Modifier.padding(horizontal = TokenDad.Jarak.j4, vertical = TokenDad.Jarak.j3),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j3)
        ) {
            Box(
                Modifier.size(UKURAN_GAMBAR_KECIL).clip(CircleShape).background(skema.onPrimary),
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
                    style = MaterialTheme.typography.titleLarge,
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
                    .padding(horizontal = TokenDad.Jarak.j4, vertical = TokenDad.Jarak.j2)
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
                style = MaterialTheme.typography.bodyMedium,
                color = MaterialTheme.colorScheme.onSurfaceVariant,
                modifier = Modifier.padding(end = TokenDad.Jarak.j2)
            )
        }
    }
}
