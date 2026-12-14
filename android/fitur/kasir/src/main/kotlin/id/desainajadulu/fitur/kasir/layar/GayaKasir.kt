package id.desainajadulu.fitur.kasir.layar

import androidx.annotation.DrawableRes
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxScope
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.luminance
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import id.desainajadulu.core.desain.WarnaStatus
import id.desainajadulu.core.desain.WarnaStatusDad
import id.desainajadulu.fitur.kasir.R
import id.desainajadulu.fitur.kasir.model.DataContohKasir
import id.desainajadulu.fitur.kasir.model.SaringProduk

/** Sudut kartu besar kasir (spanduk, kartu saldo, kartu produk) agar terasa lembut seperti aplikasi kasir modern. */
internal val SUDUT_KARTU_KASIR = 20.dp
private const val AMBANG_GELAP = 0.5f
private const val ALFA_HIASAN = 0.18f
private const val SUDUT_RELATIF_UBIN = 0.25f
private const val SKALA_HIASAN_KEDUA = 0.66f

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

/** Warna permukaan bermerek (spanduk dan kartu saldo): ungu gelap ke ungu DAD; teks selalu lulus kontras AA. */
internal class WarnaMerekKasir(val gradasi: Brush, val teks: Color, val aksen: Color, val aksenKedua: Color)

@Composable
internal fun warnaMerekKasir(): WarnaMerekKasir {
    val skema = MaterialTheme.colorScheme
    val gelap = skema.background.luminance() < AMBANG_GELAP
    val gradasi =
        if (gelap) {
            Brush.linearGradient(listOf(skema.onPrimary, skema.primaryContainer))
        } else {
            Brush.linearGradient(listOf(skema.onPrimaryContainer, skema.primary))
        }
    return WarnaMerekKasir(
        gradasi = gradasi,
        teks = if (gelap) skema.onPrimaryContainer else skema.onPrimary,
        aksen = skema.tertiary,
        aksenKedua = skema.secondary
    )
}

/** Lingkaran hiasan oranye dan teal di pojok permukaan bermerek, mengambil warna aksen logo DAD. */
@Composable
internal fun BoxScope.HiasanMerek(warna: WarnaMerekKasir, ukuran: Dp) {
    Box(
        Modifier
            .align(Alignment.TopEnd)
            .offset(x = ukuran / 3, y = -ukuran / 3)
            .size(ukuran)
            .clip(CircleShape)
            .background(warna.aksen.copy(alpha = ALFA_HIASAN))
    )
    Box(
        Modifier
            .align(Alignment.BottomEnd)
            .offset(x = -ukuran / 2, y = ukuran / 2)
            .size(ukuran * SKALA_HIASAN_KEDUA)
            .clip(CircleShape)
            .background(warna.aksenKedua.copy(alpha = ALFA_HIASAN))
    )
}
