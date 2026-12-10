package id.desainajadulu.core.desain.komponen

import androidx.compose.foundation.Image
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.luminance
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import id.desainajadulu.core.desain.R
import id.desainajadulu.core.desain.TokenDad

/** Perbandingan isi logo terhadap ubinnya: sisa ruang menjadi bingkai putih di sekeliling tanda DA. */
private const val PORSI_LOGO = 0.78f

/**
 * Tanda logo DAD (huruf DA ungu-teal-oranye) di atas ubin putih membulat, agar warnanya tetap terbaca
 * di atas latar ungu maupun gelap.
 *
 * Sumber: `docs/brand/logo-dad.png` dengan latar abu dibuang (turunan sementara, keputusan terbuka H1/H2).
 * Ganti berkas `dad_logo_tanda.png` bila Owner menyerahkan logo transparan resmi.
 */
@Composable
fun TandaLogoDad(modifier: Modifier = Modifier, ukuran: Dp = 44.dp, dekoratif: Boolean = false) {
    val label = stringResource(R.string.dad_logo)
    Surface(
        shape = RoundedCornerShape(ukuran * SUDUT_RELATIF),
        // Ubin selalu terang (putih di mode terang, abu sangat muda di mode gelap) agar warna logo terbaca.
        color = if (MaterialTheme.colorScheme.background.luminance() < AMBANG_GELAP) {
            MaterialTheme.colorScheme.inverseSurface
        } else {
            MaterialTheme.colorScheme.surfaceContainerLowest
        },
        shadowElevation = TokenDad.Bayangan.level1,
        modifier =
        modifier
            .size(ukuran)
            .clearAndSetSemantics { if (!dekoratif) contentDescription = label }
    ) {
        Box(contentAlignment = Alignment.Center) {
            Image(
                painter = painterResource(R.drawable.dad_logo_tanda),
                contentDescription = null,
                modifier = Modifier.size(ukuran * PORSI_LOGO)
            )
        }
    }
}

/** Logo dan nama merek "Desain Aja Dulu · Workshop & Printshop" untuk kepala menu dan layar utama. */
@Composable
fun MerekDad(warnaTeks: Color, modifier: Modifier = Modifier, ukuranLogo: Dp = 44.dp) {
    Row(
        modifier = modifier,
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j3)
    ) {
        TandaLogoDad(ukuran = ukuranLogo, dekoratif = true)
        Column(Modifier.padding(end = TokenDad.Jarak.j1)) {
            Text(
                stringResource(R.string.dad_nama_merek),
                style = MaterialTheme.typography.titleMedium,
                fontWeight = FontWeight.ExtraBold,
                color = warnaTeks,
                maxLines = 1
            )
            Text(
                stringResource(R.string.dad_tagline_merek),
                style = MaterialTheme.typography.labelSmall,
                color = warnaTeks,
                maxLines = 1
            )
        }
    }
}

private const val SUDUT_RELATIF = 0.28f
private const val AMBANG_GELAP = 0.5f
