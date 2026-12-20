package id.desainajadulu.internal.navigasi

import androidx.activity.compose.LocalOnBackPressedDispatcherOwner
import androidx.compose.animation.core.animateDpAsState
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.tween
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.selection.selectable
import androidx.compose.foundation.selection.selectableGroup
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.NavigationBar
import androidx.compose.material3.NavigationBarItem
import androidx.compose.material3.Scaffold
import androidx.compose.material3.SnackbarHostState
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.paint
import androidx.compose.ui.draw.rotate
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.lerp
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.navigation.NavDestination.Companion.hierarchy
import androidx.navigation.NavGraph.Companion.findStartDestination
import androidx.navigation.NavHostController
import androidx.navigation.compose.currentBackStackEntryAsState
import id.desainajadulu.core.desain.R as RDesain
import id.desainajadulu.core.desain.TokenDad
import id.desainajadulu.core.desain.komponen.AvatarInisial
import id.desainajadulu.core.desain.komponen.HostSnackbarDad
import id.desainajadulu.core.desain.komponen.MerekDad
import id.desainajadulu.core.desain.komponen.TandaLogoDad
import id.desainajadulu.internal.R

const val TAG_MENU_BAWAH = "menu_bawah"
const val TAG_REL_NAVIGASI = "rel_navigasi"

/** Lebar minimal tampilan tablet (kelas lebar "medium" Material 3): menu bawah diganti rel navigasi. */
private val LEBAR_MINIMAL_TABLET = 600.dp

/** Mulai lebar ini (kelas "expanded") bilah samping menampilkan logo, nama merek, dan label menu penuh. */
private val LEBAR_MINIMAL_SISI_PENUH = 960.dp
private val LEBAR_SISI_LEBAR = 240.dp
private val LEBAR_SISI_RINGKAS = 96.dp
private val UKURAN_LOGO_RINGKAS = 52.dp
private val TINGGI_ITEM_SISI = 52.dp
private const val ROTASI_PERLUAS = 180f
private const val ALFA_PANEL = 0.10f
private const val ALFA_GARIS = 0.23f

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
    pemilik: Boolean = false,
    nama: String = "",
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
        var pilihanRingkas by rememberSaveable { mutableStateOf<Boolean?>(null) }
        val ringkas = pilihanRingkas ?: (aktif == MenuUtama.KASIR && maxWidth < 1120.dp)
        val bisaRingkas = maxWidth >= LEBAR_MINIMAL_SISI_PENUH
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
                if (tablet) {
                    RelNavigasi(
                        menu,
                        aktif,
                        labelMenu,
                        bisaRingkas && !ringkas,
                        pilih,
                        nama,
                        ubah = if (bisaRingkas) ({ pilihanRingkas = !ringkas }) else null,
                        asisten = if (pemilik &&
                            aktif == MenuUtama.LAINNYA &&
                            entri?.destination?.route == Rute.LAINNYA
                        ) {
                            { pengendali.navigate(Rute.ASISTEN) { launchSingleTop = true } }
                        } else {
                            null
                        }
                    )
                }
                isi(Modifier.weight(1f))
            }
        }
    }
}

/**
 * Bilah samping tablet bergaya merek: latar ungu DAD, logo dan nama di atas, menu aktif berupa pil putih.
 * Di lebar sempit (600–959 dp) hanya logo dan ikon berlabel kecil agar isi layar tetap lega.
 */
@Composable
private fun RelNavigasi(
    menu: List<MenuUtama>,
    aktif: MenuUtama?,
    labelMenu: String,
    diperluas: Boolean,
    pilih: (MenuUtama) -> Unit,
    nama: String,
    ubah: (() -> Unit)?,
    asisten: (() -> Unit)?
) {
    val warna = WARNA_SISI_TIM
    val ukuran by animateDpAsState(
        if (diperluas) LEBAR_SISI_LEBAR else LEBAR_SISI_RINGKAS,
        tween(TokenDad.Animasi.STANDAR_MS, easing = TokenDad.Animasi.standard),
        label = "Lebar sidebar"
    )
    val lebar = ukuran >= LEBAR_SISI_LEBAR - 1.dp
    Column(
        modifier =
        Modifier
            .fillMaxHeight()
            .width(ukuran)
            .paint(
                painterResource(R.drawable.latar_menu_tim),
                sizeToIntrinsics = false,
                contentScale = ContentScale.FillBounds
            )
            .testTag(TAG_REL_NAVIGASI)
            .semantics { contentDescription = labelMenu }
            .selectableGroup()
            .padding(horizontal = TokenDad.Jarak.j3, vertical = TokenDad.Jarak.j5),
        horizontalAlignment = if (lebar) Alignment.Start else Alignment.CenterHorizontally,
        verticalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j2)
    ) {
        if (lebar) {
            MerekDad(warnaTeks = warna.teks, ukuranLogo = 36.dp)
        } else {
            TandaLogoDad(ukuran = UKURAN_LOGO_RINGKAS)
        }
        Column(
            Modifier.weight(1f).verticalScroll(rememberScrollState()),
            verticalArrangement = Arrangement.spacedBy(8.dp)
        ) {
            DaftarMenu(menu, aktif, lebar, warna, pilih, asisten)
        }
        KakiNavigasi(nama, lebar, warna, ubah)
    }
}

@Composable
private fun KakiNavigasi(nama: String, lebar: Boolean, warna: WarnaSisi, ubah: (() -> Unit)?) {
    if (lebar && nama.isNotBlank()) {
        Row(
            Modifier.fillMaxWidth()
                .background(warna.teks.copy(alpha = ALFA_PANEL), MaterialTheme.shapes.medium)
                .border(1.dp, warna.teks.copy(alpha = ALFA_GARIS), MaterialTheme.shapes.medium)
                .padding(12.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(8.dp)
        ) {
            AvatarInisial(nama, ukuran = 36.dp)
            Text(nama, color = warna.teks, style = MaterialTheme.typography.titleSmall, maxLines = 2)
        }
    }
    if (ubah != null) {
        TextButton(
            onClick = ubah,
            modifier = Modifier.fillMaxWidth().heightIn(min = 48.dp),
            shape = MaterialTheme.shapes.medium,
            border = androidx.compose.foundation.BorderStroke(1.dp, warna.teks.copy(alpha = ALFA_GARIS)),
            colors = ButtonDefaults.textButtonColors(contentColor = warna.pilAktif)
        ) {
            val label = stringResource(if (lebar) R.string.menu_ringkas else R.string.menu_perluas)
            Icon(
                painterResource(RDesain.drawable.dad_ikon_kembali),
                if (lebar) null else label,
                Modifier.rotate(if (lebar) 0f else ROTASI_PERLUAS)
            )
            if (lebar) Text(label, Modifier.padding(start = TokenDad.Jarak.j2))
        }
    }
}

@Composable
private fun ItemSisi(menu: MenuUtama, terpilih: Boolean, lebar: Boolean, warna: WarnaSisi, onKlik: () -> Unit) {
    val fase by animateFloatAsState(
        if (terpilih) 1f else 0f,
        tween(TokenDad.Animasi.MIKRO_MS),
        label = "Pilihan modul"
    )
    val warnaIsi = lerp(warna.teks, warna.teksAktif, fase)
    val sorotan = Brush.horizontalGradient(listOf(warna.pilAktif.copy(alpha = fase), Color.White.copy(alpha = fase)))
    val modItem =
        Modifier
            .fillMaxWidth()
            .heightIn(min = TINGGI_ITEM_SISI)
            .clip(RoundedCornerShape(TokenDad.Sudut.sedang))
            .background(sorotan)
            .selectable(selected = terpilih, role = Role.Tab, onClick = onKlik)
    val ikon = @Composable {
        Box(
            Modifier.size(34.dp)
                .background(warnaIsi.copy(alpha = ALFA_PANEL), MaterialTheme.shapes.small)
                .border(1.dp, warnaIsi.copy(alpha = ALFA_GARIS), MaterialTheme.shapes.small),
            contentAlignment = Alignment.Center
        ) {
            Icon(painterResource(menu.ikon), null, Modifier.size(21.dp), tint = warnaIsi)
        }
    }
    val label = @Composable { gaya: TextStyle ->
        Text(
            stringResource(menu.label),
            style = gaya,
            color = warnaIsi,
            fontWeight = if (terpilih) FontWeight.Bold else FontWeight.Medium,
            maxLines = 1
        )
    }
    if (lebar) {
        Row(
            modifier = modItem.padding(horizontal = TokenDad.Jarak.j2),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j3)
        ) {
            Box(
                Modifier.width(
                    3.dp
                ).height(26.dp).background(warna.teksAktif.copy(alpha = fase), MaterialTheme.shapes.small)
            )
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
private class WarnaSisi(val teks: Color, val pilAktif: Color, val teksAktif: Color)

private val WARNA_SISI_TIM = WarnaSisi(Color.White, Color(0xFFEDE9FE), Color(0xFF40118B))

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

@Composable
private fun DaftarMenu(
    menu: List<MenuUtama>,
    aktif: MenuUtama?,
    lebar: Boolean,
    warna: WarnaSisi,
    pilih: (MenuUtama) -> Unit,
    asisten: (() -> Unit)?
) {
    if (lebar) {
        Text(
            stringResource(R.string.menu_bagian_utama),
            color = warna.pilAktif,
            style = MaterialTheme.typography.labelSmall,
            modifier = Modifier.padding(start = 16.dp, top = 20.dp)
        )
    }
    menu.forEach { m ->
        ItemSisi(m, terpilih = m == aktif, lebar = lebar, warna = warna, onKlik = { pilih(m) })
        if (lebar && m == MenuUtama.LAINNYA && asisten != null) {
            TextButton(
                onClick = asisten,
                modifier = Modifier.padding(start = TokenDad.Jarak.j4),
                colors = ButtonDefaults.textButtonColors(contentColor = warna.teks)
            ) {
                Icon(painterResource(R.drawable.ikon_asisten), null)
                Text(stringResource(R.string.lainnya_asisten), Modifier.padding(start = TokenDad.Jarak.j2))
            }
        }
    }
}
