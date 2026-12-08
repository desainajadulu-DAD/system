package id.desainajadulu.internal.navigasi

import androidx.activity.compose.LocalOnBackPressedDispatcherOwner
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.padding
import androidx.compose.material3.Icon
import androidx.compose.material3.NavigationBar
import androidx.compose.material3.NavigationBarItem
import androidx.compose.material3.NavigationRail
import androidx.compose.material3.NavigationRailItem
import androidx.compose.material3.Scaffold
import androidx.compose.material3.SnackbarHostState
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.unit.dp
import androidx.navigation.NavDestination.Companion.hierarchy
import androidx.navigation.NavGraph.Companion.findStartDestination
import androidx.navigation.NavHostController
import androidx.navigation.compose.currentBackStackEntryAsState
import id.desainajadulu.core.desain.komponen.HostSnackbarDad
import id.desainajadulu.internal.R

const val TAG_MENU_BAWAH = "menu_bawah"
const val TAG_REL_NAVIGASI = "rel_navigasi"

/** Lebar minimal tampilan tablet (kelas lebar "medium" Material 3): menu bawah diganti rel navigasi. */
private val LEBAR_MINIMAL_TABLET = 600.dp

/**
 * Kerangka layar utama: menu bawah di HP, rel navigasi di tablet, dan satu host snackbar.
 * [isi] selalu berada di posisi komposisi yang sama agar riwayat dan keadaan layar tidak hilang
 * saat lebar layar berubah.
 */
@Composable
fun KerangkaAplikasi(
    pengendali: NavHostController,
    menu: List<MenuUtama>,
    statusSnackbar: SnackbarHostState,
    isi: @Composable (Modifier) -> Unit
) {
    val entri by pengendali.currentBackStackEntryAsState()
    val aktif = menu.firstOrNull { m -> entri?.destination?.hierarchy?.any { it.route == m.ruteGraf } == true }
    val pengirimKembali = LocalOnBackPressedDispatcherOwner.current?.onBackPressedDispatcher
    val pilih: (MenuUtama) -> Unit = { m ->
        val formulirKotor = entri?.savedStateHandle?.get<Boolean>(KUNCI_ADA_PERUBAHAN) == true
        if (m == aktif && formulirKotor && pengirimKembali != null) {
            // Menu aktif ditekan saat formulir belum disimpan: lewati jalur tombol kembali agar dialog
            // "Buang perubahan?" muncul, bukan membuang isi formulir diam-diam.
            pengirimKembali.onBackPressed()
        } else {
            pengendali.pindahKeMenu(m, sedangAktif = m == aktif)
        }
    }
    val labelMenu = stringResource(R.string.menu_utama)
    BoxWithConstraints(Modifier.fillMaxSize()) {
        val tablet = maxWidth >= LEBAR_MINIMAL_TABLET
        Scaffold(
            bottomBar = {
                if (!tablet) {
                    NavigationBar(Modifier.testTag(TAG_MENU_BAWAH).semantics { contentDescription = labelMenu }) {
                        menu.forEach { m ->
                            NavigationBarItem(
                                selected = m == aktif,
                                onClick = { pilih(m) },
                                icon = { Icon(painterResource(m.ikon), contentDescription = null) },
                                label = { Text(stringResource(m.label)) }
                            )
                        }
                    }
                }
            },
            snackbarHost = { HostSnackbarDad(statusSnackbar) }
        ) { jarak ->
            Row(Modifier.fillMaxSize().padding(jarak)) {
                if (tablet) RelNavigasi(menu, aktif, labelMenu, pilih)
                isi(Modifier.weight(1f))
            }
        }
    }
}

@Composable
private fun RelNavigasi(menu: List<MenuUtama>, aktif: MenuUtama?, labelMenu: String, pilih: (MenuUtama) -> Unit) {
    NavigationRail(Modifier.testTag(TAG_REL_NAVIGASI).semantics { contentDescription = labelMenu }) {
        menu.forEach { m ->
            NavigationRailItem(
                selected = m == aktif,
                onClick = { pilih(m) },
                icon = { Icon(painterResource(m.ikon), contentDescription = null) },
                label = { Text(stringResource(m.label)) }
            )
        }
    }
}

/**
 * Pindah menu dengan riwayat per menu (aturan 3.2): riwayat menu yang ditinggalkan disimpan dan
 * dipulihkan saat menu itu dibuka lagi. Menekan menu yang sedang aktif kembali ke layar awal menu tersebut.
 */
fun NavHostController.pindahKeMenu(menu: MenuUtama, sedangAktif: Boolean) {
    if (sedangAktif) {
        popBackStack(menu.ruteAwal, inclusive = false)
        return
    }
    navigate(menu.ruteGraf) {
        popUpTo(graph.findStartDestination().id) { saveState = true }
        launchSingleTop = true
        restoreState = true
    }
}
