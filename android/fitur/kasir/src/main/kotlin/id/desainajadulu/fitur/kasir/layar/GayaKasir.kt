package id.desainajadulu.fitur.kasir.layar

import androidx.annotation.DrawableRes
import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.tween
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.graphics.luminance
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import id.desainajadulu.core.desain.GradasiTim
import id.desainajadulu.core.desain.TokenDad
import id.desainajadulu.core.desain.WarnaStatus
import id.desainajadulu.core.desain.WarnaStatusDad
import id.desainajadulu.fitur.kasir.R
import id.desainajadulu.fitur.kasir.model.DataContohKasir
import id.desainajadulu.fitur.kasir.model.ProdukKasir
import id.desainajadulu.fitur.kasir.model.SaringProduk

/** Sudut kartu besar kasir (spanduk, kartu saldo, kartu produk) agar terasa lembut seperti aplikasi kasir modern. */
internal val SUDUT_KARTU_KASIR = 12.dp
private const val SUDUT_RELATIF_UBIN = 0.25f

/** Ikon tiap kategori. Kategori baru tanpa ikon khusus memakai ikon kisi. */
@DrawableRes
internal fun ikonKategori(kategori: String): Int = when (kategori) {
    "Stempel" -> R.drawable.kasir_ikon_stempel
    "ID Card" -> R.drawable.kasir_ikon_idcard
    "Stiker" -> R.drawable.kasir_ikon_stiker
    "Cetak" -> R.drawable.kasir_ikon_cetak
    else -> R.drawable.kasir_ikon_semua
}

/**
 * Warna kategori: ungu merek untuk "Semua" dan Stempel, lalu teal, oranye, dan hijau dari palet status DAD yang
 * sudah lulus uji kontras (`docs/desain/arah-visual.md`). Merah tidak dipakai agar tidak terbaca sebagai galat.
 */
@Composable
internal fun warnaKategori(kategori: String): WarnaStatus {
    val skema = MaterialTheme.colorScheme
    val ungu = WarnaStatus(skema.primaryContainer, skema.onPrimaryContainer, skema.primary)
    val palet = listOf(ungu, WarnaStatusDad.dikerjakan, WarnaStatusDad.menunggu, WarnaStatusDad.selesai)
    // Kategori data contoh memakai urutannya; kategori lain dari server memakai nilai tetap dari namanya.
    val urutanContoh = DataContohKasir.kategori.indexOf(kategori)
    val indeks =
        when {
            kategori == SaringProduk.SEMUA -> 0
            urutanContoh > 0 -> (urutanContoh - 1) % palet.size
            else -> Math.floorMod(kategori.hashCode(), palet.size)
        }
    return palet[indeks]
}

/** Ubin ikon kategori berwarna: gambar kecil produk di daftar pesanan dan ilustrasi di kartu produk. */
@Composable
internal fun UbinKategori(kategori: String, ukuran: Dp, ukuranIkon: Dp, modifier: Modifier = Modifier) {
    val warna = warnaKategori(kategori)
    Box(
        modifier = modifier.size(ukuran).clip(RoundedCornerShape(ukuran * SUDUT_RELATIF_UBIN)).background(warna.latar),
        contentAlignment = Alignment.Center
    ) {
        Icon(
            painterResource(ikonKategori(kategori)),
            contentDescription = null,
            tint = warna.teks,
            modifier = Modifier.size(ukuranIkon)
        )
    }
}

/** Mockup Google Stitch per varian. Produk baru mendapat simbol kategori. */
@Composable
internal fun GambarProduk(produk: ProdukKasir, modifier: Modifier) {
    val gambar = when (produk.kode) {
        "CTH-STP-01" -> R.drawable.kasir_flash
        "CTH-STP-02" -> R.drawable.kasir_bulat
        "CTH-STP-03" -> R.drawable.kasir_otomatis
        "CTH-IDC-01" -> R.drawable.kasir_id_depan
        "CTH-IDC-02" -> R.drawable.kasir_id_belakang
        "CTH-LNY-01" -> R.drawable.kasir_tali
        "CTH-STK-01" -> R.drawable.kasir_vinyl
        "CTH-STK-02" -> R.drawable.kasir_chromo
        "CTH-STK-03" -> R.drawable.kasir_bening
        "CTH-CTK-01" -> R.drawable.kasir_dokumen
        "CTH-CTK-02" -> R.drawable.kasir_kartu
        else -> null
    }
    Box(
        modifier.clip(MaterialTheme.shapes.small).background(MaterialTheme.colorScheme.surfaceContainerLow),
        contentAlignment = Alignment.Center
    ) {
        if (gambar == null) {
            UbinKategori(produk.kategori, 44.dp, 24.dp)
        } else {
            Image(painterResource(gambar), null, Modifier.fillMaxSize(), contentScale = ContentScale.Crop)
        }
    }
}

@Composable
internal fun aksenKasir(): Brush {
    val skema = MaterialTheme.colorScheme
    return if (skema.background.luminance() < AMBANG_TERANG) {
        Brush.linearGradient(listOf(skema.primary, skema.inverseSurface))
    } else {
        GradasiTim
    }
}

private const val AMBANG_TERANG = 0.5f

private const val SKALA_SOROT = 1.12f

/** Angka langsung berubah. Efek hanya memengaruhi gambar, tanpa menahan input atau nilai transaksi. */
@Composable
internal fun Modifier.sorotPerubahan(nilai: Any): Modifier {
    val skala = remember { Animatable(1f) }
    val sebelumnya = remember { androidx.compose.runtime.mutableStateOf(nilai) }
    LaunchedEffect(nilai) {
        if (sebelumnya.value != nilai) {
            sebelumnya.value = nilai
            skala.snapTo(SKALA_SOROT)
            skala.animateTo(1f, tween(TokenDad.Animasi.MIKRO_MS))
        }
    }
    return graphicsLayer {
        scaleX = skala.value
        scaleY = skala.value
    }
}
