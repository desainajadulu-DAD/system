package id.desainajadulu.core.desain.komponen

import androidx.compose.foundation.layout.size
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Icon
import androidx.compose.material3.LocalContentColor
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import id.desainajadulu.core.desain.R

private val TEBAL_INDIKATOR = 2.dp

/** Indikator memuat kecil berwarna isi komponen, dengan label "Memuat" untuk pembaca layar. */
@Composable
internal fun IndikatorMemuat(ukuran: Dp, modifier: Modifier = Modifier) {
    val label = stringResource(R.string.dad_memuat)
    CircularProgressIndicator(
        modifier = modifier.size(ukuran).semantics { contentDescription = label },
        color = LocalContentColor.current,
        strokeWidth = TEBAL_INDIKATOR
    )
}

/** Tanda centang keadaan Berhasil, dengan label "Berhasil" untuk pembaca layar. */
@Composable
internal fun TandaCentang(modifier: Modifier = Modifier, warna: Color = LocalContentColor.current) {
    Icon(
        painter = painterResource(R.drawable.dad_ikon_centang),
        contentDescription = stringResource(R.string.dad_berhasil),
        modifier = modifier,
        tint = warna
    )
}
