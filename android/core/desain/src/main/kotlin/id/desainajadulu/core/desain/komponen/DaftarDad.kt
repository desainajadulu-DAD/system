package id.desainajadulu.core.desain.komponen

import android.content.res.Configuration
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyItemScope
import androidx.compose.foundation.lazy.LazyListState
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.LocalContentColor
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.material3.pulltorefresh.PullToRefreshBox
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.derivedStateOf
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberUpdatedState
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.tooling.preview.Preview
import id.desainajadulu.core.desain.R
import id.desainajadulu.core.desain.TokenDad

/** Jumlah item tersisa sebelum ujung daftar saat halaman berikutnya mulai diminta. */
private const val AMBANG_MUAT_BERIKUTNYA = 3

/**
 * Daftar dengan tarik untuk segarkan dan muat berikutnya.
 *
 * Keadaan relevan:
 * - Memuat: [memuat] dan belum ada item, kerangka menggantikan daftar.
 * - Galat: [pesanGalat] diisi dan belum ada item, layar galat dengan tombol Coba lagi.
 * - Kosong: tidak memuat, tanpa galat, dan [item] kosong, menampilkan [kosong].
 * - Normal: item tampil; [menyegarkan] menampilkan indikator tarik, [memuatBerikutnya] indikator di bawah.
 * Ditekan, Fokus, dan Nonaktif dimiliki item (misalnya [KartuDad]); Berhasil ditampilkan lewat snackbar.
 *
 * [onSegarkan] null berarti daftar tidak bisa ditarik; [onMuatBerikutnya] null berarti tanpa halaman berikutnya.
 */
@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun <T> DaftarDad(
    item: List<T>,
    kunci: (T) -> Any,
    kosong: @Composable () -> Unit,
    modifier: Modifier = Modifier,
    memuat: Boolean = false,
    pesanGalat: String? = null,
    onCobaLagi: () -> Unit = {},
    menyegarkan: Boolean = false,
    onSegarkan: (() -> Unit)? = null,
    memuatBerikutnya: Boolean = false,
    onMuatBerikutnya: (() -> Unit)? = null,
    status: LazyListState = rememberLazyListState(),
    isiItem: @Composable LazyItemScope.(T) -> Unit
) {
    val isi: @Composable () -> Unit = {
        when {
            item.isEmpty() && memuat -> KerangkaMemuat(Modifier.padding(TokenDad.Jarak.j4))
            item.isEmpty() && pesanGalat != null -> LayarGalat(keterangan = pesanGalat, onCobaLagi = onCobaLagi)
            item.isEmpty() -> kosong()
            else -> IsiDaftar(item, kunci, memuatBerikutnya, onMuatBerikutnya, status, isiItem)
        }
    }
    if (onSegarkan != null) {
        PullToRefreshBox(isRefreshing = menyegarkan, onRefresh = onSegarkan, modifier = modifier.fillMaxSize()) {
            isi()
        }
    } else {
        Box(modifier = modifier.fillMaxSize()) { isi() }
    }
}

@Composable
private fun <T> IsiDaftar(
    item: List<T>,
    kunci: (T) -> Any,
    memuatBerikutnya: Boolean,
    onMuatBerikutnya: (() -> Unit)?,
    status: LazyListState,
    isiItem: @Composable LazyItemScope.(T) -> Unit
) {
    val muatBerikutnya by rememberUpdatedState(onMuatBerikutnya)
    val diUjung by remember(status) {
        derivedStateOf {
            val info = status.layoutInfo
            val terakhir = info.visibleItemsInfo.lastOrNull()?.index ?: -1
            info.totalItemsCount > 0 && terakhir >= info.totalItemsCount - AMBANG_MUAT_BERIKUTNYA
        }
    }
    // Satu permintaan per jumlah item, agar halaman yang sama tidak diminta berulang.
    var dimintaSaatJumlah by remember { mutableIntStateOf(-1) }
    LaunchedEffect(diUjung, memuatBerikutnya, item.size) {
        if (diUjung && !memuatBerikutnya && dimintaSaatJumlah != item.size) {
            dimintaSaatJumlah = item.size
            muatBerikutnya?.invoke()
        }
    }

    LazyColumn(
        state = status,
        modifier = Modifier.fillMaxSize(),
        contentPadding = PaddingValues(TokenDad.Jarak.j4),
        verticalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j3)
    ) {
        items(item, key = kunci) { isiItem(it) }
        if (memuatBerikutnya) {
            item(key = "dad_memuat_berikutnya") {
                val label = stringResource(R.string.dad_memuat_berikutnya)
                Box(Modifier.fillMaxWidth(), contentAlignment = Alignment.Center) {
                    CompositionLocalProvider(LocalContentColor provides MaterialTheme.colorScheme.primary) {
                        IndikatorMemuat(TokenDad.Jarak.j5, Modifier.semantics { contentDescription = label })
                    }
                }
            }
        }
    }
}

@Preview(name = "Daftar - terang", showBackground = true, heightDp = 360)
@Preview(name = "Daftar - gelap", showBackground = true, heightDp = 360, uiMode = Configuration.UI_MODE_NIGHT_YES)
@Composable
private fun PratinjauDaftar() {
    LatarPratinjau {
        KeadaanPratinjau(KeadaanKomponen.NORMAL) {
            DaftarDad(
                item = listOf("DAD-0011", "DAD-0012"),
                kunci = { it },
                kosong = {},
                memuatBerikutnya = true,
                onMuatBerikutnya = {}
            ) { KartuDad(onKlik = {}) { Text(it) } }
        }
    }
}

@Preview(name = "Daftar kosong, memuat, galat - terang", showBackground = true)
@Preview(name = "Daftar kosong, memuat, galat - gelap", showBackground = true, uiMode = Configuration.UI_MODE_NIGHT_YES)
@Composable
private fun PratinjauDaftarKeadaan() {
    LatarPratinjau {
        val kosong: @Composable () -> Unit = { LayarKosong("Belum ada pesanan", "Pesanan baru muncul di sini.") }
        KeadaanPratinjau(KeadaanKomponen.MEMUAT) {
            Box { DaftarDad(emptyList<String>(), { it }, kosong, memuat = true) { Text(it) } }
        }
        KeadaanPratinjau(KeadaanKomponen.KOSONG) {
            Box { DaftarDad(emptyList<String>(), { it }, kosong) { Text(it) } }
        }
        KeadaanPratinjau(KeadaanKomponen.GALAT) {
            Box { DaftarDad(emptyList<String>(), { it }, kosong, pesanGalat = "Server tidak menjawab.") { Text(it) } }
        }
    }
}
