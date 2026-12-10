package id.desainajadulu.internal.navigasi

import androidx.activity.compose.LocalOnBackPressedDispatcherOwner
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.selection.selectable
import androidx.compose.foundation.selection.selectableGroup
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.NavigationBar
import androidx.compose.material3.NavigationBarItem
import androidx.compose.material3.Scaffold
import androidx.compose.material3.SnackbarHostState
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.luminance
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.unit.dp
import androidx.navigation.NavDestination.Companion.hierarchy
import androidx.navigation.NavGraph.Companion.findStartDestination
import androidx.navigation.NavHostController
import androidx.navigation.compose.currentBackStackEntryAsState
import id.desainajadulu.core.desain.TokenDad
import id.desainajadulu.core.desain.komponen.HostSnackbarDad
import id.desainajadulu.core.desain.komponen.MerekDad
import id.desainajadulu.core.desain.komponen.TandaLogoDad
import id.desainajadulu.internal.R

const val TAG_MENU_BAWAH = "menu_bawah"
const val TAG_REL_NAVIGASI = "rel_navigasi"

/** Lebar minimal tampilan tablet (kelas lebar "medium" Material 3): menu bawah diganti rel navigasi. */
private val LEBAR_MINIMAL_TABLET = 600.dp

/** Mulai lebar ini (kelas "expanded") bilah samping menampilkan logo, nama merek, dan label menu penuh. */
private val LEBAR_MINIMAL_SISI_PENUH = 840.dp
private val LEBAR_SISI_LEBAR = 240.dp
private val LEBAR_SISI_RINGKAS = 96.dp
private val UKURAN_LOGO_RINGKAS = 52.dp
private val TINGGI_ITEM_SISI = 52.dp
private const val AMBANG_GELAP = 0.5f

/**
 * Kerangka layar utama: menu bawah di HP, bilah samping bermerek di tablet, dan satu host snackbar.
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
        val sisiPenuh = maxWidth >= LEBAR_MINIMAL_SISI_PENUH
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
                if (tablet) RelNavigasi(menu, aktif, labelMenu, lebar = sisiPenuh, pilih)
                isi(Modifier.weight(1f))
            }
        }
    }
}

/**
 * Bilah samping tablet bergaya merek: latar ungu DAD, logo dan nama di atas, menu aktif berupa pil putih.
 * Di lebar sempit (600–839 dp) hanya logo dan ikon berlabel kecil agar isi layar tetap lega.
 */
@Composable
private fun RelNavigasi(
    menu: List<MenuUtama>,
    aktif: MenuUtama?,
    labelMenu: String,
    lebar: Boolean,
    pilih: (MenuUtama) -> Unit
) {
    val warna = warnaSisi()
    Column(
        modifier =
        Modifier
            .fillMaxHeight()
            .width(if (lebar) LEBAR_SISI_LEBAR else LEBAR_SISI_RINGKAS)
            .clip(RoundedCornerShape(topEnd = TokenDad.Sudut.ekstraBesar, bottomEnd = TokenDad.Sudut.ekstraBesar))
            .background(warna.latar)
            .testTag(TAG_REL_NAVIGASI)
            .semantics { contentDescription = labelMenu }
            .selectableGroup()
            .padding(horizontal = TokenDad.Jarak.j3, vertical = TokenDad.Jarak.j5),
        horizontalAlignment = if (lebar) Alignment.Start else Alignment.CenterHorizontally,
        verticalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j2)
    ) {
        if (lebar) {
            MerekDad(warnaTeks = warna.teks, modifier = Modifier.padding(horizontal = TokenDad.Jarak.j2))
        } else {
            TandaLogoDad(ukuran = UKURAN_LOGO_RINGKAS)
        }
        Spacer(Modifier.height(TokenDad.Jarak.j5))
        menu.forEach { m ->
            ItemSisi(m, terpilih = m == aktif, lebar = lebar, warna = warna, onKlik = { pilih(m) })
        }
    }
}

@Composable
private fun ItemSisi(menu: MenuUtama, terpilih: Boolean, lebar: Boolean, warna: WarnaSisi, onKlik: () -> Unit) {
    val warnaIsi = if (terpilih) warna.teksAktif else warna.teks
    val modItem =
        Modifier
            .fillMaxWidth()
            .heightIn(min = TINGGI_ITEM_SISI)
            .clip(RoundedCornerShape(TokenDad.Sudut.besar))
            .background(if (terpilih) warna.pilAktif else Color.Transparent)
            .selectable(selected = terpilih, role = Role.Tab, onClick = onKlik)
    val ikon = @Composable {
        Icon(painterResource(menu.ikon), contentDescription = null, tint = warnaIsi)
    }
    val label = @Composable { gaya: TextStyle ->
        Text(stringResource(menu.label), style = gaya, color = warnaIsi, maxLines = 1)
    }
    if (lebar) {
        Row(
            modifier = modItem.padding(horizontal = TokenDad.Jarak.j4),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j3)
        ) {
            ikon()
            label(MaterialTheme.typography.titleSmall)
        }
    } else {
        Column(
            modifier = modItem.padding(vertical = TokenDad.Jarak.j2),
            horizontalAlignment = Alignment.CenterHorizontally,
            verticalArrangement = Arrangement.Center
        ) {
            ikon()
            label(MaterialTheme.typography.labelSmall)
        }
    }
}

/** Warna bilah samping. Mode gelap memakai ungu tua agar tidak menyilaukan; teks selalu lulus kontras AA. */
private class WarnaSisi(val latar: Color, val teks: Color, val pilAktif: Color, val teksAktif: Color)

@Composable
private fun warnaSisi(): WarnaSisi {
    val skema = MaterialTheme.colorScheme
    val gelap = skema.background.luminance() < AMBANG_GELAP
    return if (gelap) {
        WarnaSisi(skema.primaryContainer, skema.onPrimaryContainer, skema.primary, skema.onPrimary)
    } else {
        WarnaSisi(skema.primary, skema.onPrimary, skema.surface, skema.primary)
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
