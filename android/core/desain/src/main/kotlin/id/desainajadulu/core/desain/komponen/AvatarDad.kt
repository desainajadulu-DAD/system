package id.desainajadulu.core.desain.komponen

import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.semantics.hideFromAccessibility
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import java.util.Locale

private const val JUMLAH_HURUF_INISIAL = 2
private val UKURAN_AVATAR_BAWAAN = 56.dp

/**
 * Inisial untuk avatar: huruf pertama dari dua kata pertama [nama], huruf besar. Nama kosong memberi `?`
 * agar avatar tidak tampil kosong.
 */
fun inisialNama(nama: String): String {
    val inisial =
        nama.trim()
            .split(Regex("\\s+"))
            .filter { it.isNotEmpty() }
            .take(JUMLAH_HURUF_INISIAL)
            .joinToString("") { it.first().toString() }
    return inisial.uppercase(Locale.forLanguageTag("id")).ifEmpty { "?" }
}

/**
 * Avatar bulat berisi inisial pengguna, berwarna wadah utama (`primaryContainer`). Hanya hiasan: nama lengkap
 * selalu tertulis di sebelahnya, jadi pembaca layar tidak membacakan avatar (tidak dibacakan dua kali).
 */
@Composable
fun AvatarInisial(nama: String, modifier: Modifier = Modifier, ukuran: Dp = UKURAN_AVATAR_BAWAAN) {
    Surface(
        modifier = modifier.size(ukuran).clearAndSetSemantics { hideFromAccessibility() },
        shape = CircleShape,
        color = MaterialTheme.colorScheme.primaryContainer,
        contentColor = MaterialTheme.colorScheme.onPrimaryContainer
    ) {
        Box(contentAlignment = Alignment.Center) {
            Text(text = inisialNama(nama), style = MaterialTheme.typography.titleMedium)
        }
    }
}
