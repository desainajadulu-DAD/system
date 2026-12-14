package id.desainajadulu.internal.layar

import androidx.compose.foundation.layout.RowScope
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.Text
import androidx.compose.material3.TopAppBar
import androidx.compose.runtime.Composable
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.res.stringResource
import id.desainajadulu.core.desain.komponen.TombolIkon
import id.desainajadulu.internal.R

/**
 * Bilah atas layar. Tombol kembali hanya muncul bila [onKembali] diisi, dan harus berperilaku
 * sama dengan tombol kembali HP (aturan 3.1 butir 1).
 */
@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun BilahAtas(judul: String, onKembali: (() -> Unit)? = null, aksi: @Composable RowScope.() -> Unit = {}) {
    TopAppBar(
        title = { Text(judul, fontWeight = androidx.compose.ui.text.font.FontWeight.Bold) },
        colors = androidx.compose.material3.TopAppBarDefaults.topAppBarColors(
            containerColor = androidx.compose.material3.MaterialTheme.colorScheme.background
        ),
        navigationIcon = {
            if (onKembali != null) {
                TombolIkon(
                    ikon = painterResource(R.drawable.ikon_kembali),
                    label = stringResource(R.string.kembali),
                    onKlik = onKembali
                )
            }
        },
        actions = aksi
    )
}
