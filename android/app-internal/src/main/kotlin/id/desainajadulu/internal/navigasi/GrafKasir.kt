package id.desainajadulu.internal.navigasi

import androidx.compose.runtime.Composable
import androidx.compose.ui.platform.LocalContext
import androidx.lifecycle.Lifecycle
import androidx.navigation.NavGraphBuilder
import androidx.navigation.NavHostController
import androidx.navigation.NavType
import androidx.navigation.compose.composable
import androidx.navigation.compose.navigation
import androidx.navigation.navArgument
import id.desainajadulu.core.data.akses.Pengguna
import id.desainajadulu.core.data.kasir.OrangKasir
import id.desainajadulu.fitur.kasir.layar.LayarAntreanKasir
import id.desainajadulu.fitur.kasir.layar.LayarKasir
import id.desainajadulu.fitur.kasir.layar.LayarLaporanKasir
import id.desainajadulu.fitur.kasir.layar.LayarPelunasanKasir
import id.desainajadulu.fitur.kasir.layar.LayarVoidKasir
import id.desainajadulu.fitur.kasir.layar.PenggunaVoid
import id.desainajadulu.internal.AplikasiDadTim
import id.desainajadulu.internal.R

/**
 * Peran yang boleh melihat dan memajukan antrean pesanan kasir (keputusan Owner N42b, 14 Desember 2026),
 * sama dengan izin endpoint `/api/v1/kasir/antrean` di server.
 */
val PERAN_ANTREAN_KASIR =
    setOf(
        PeranInternal.OWNER,
        PeranInternal.MANAGER,
        PeranInternal.ADMIN,
        PeranInternal.DESAINER,
        PeranInternal.KEPALA_PRODUKSI,
        PeranInternal.PRODUKSI
    )

/**
 * Peran yang boleh membuka layar void kasir (TASK-117, N21): kasir mengajukan, Manager dan Owner memutuskan.
 * Sama dengan hak KSR LIHAT di server; siapa yang boleh mengajukan atau memutuskan tetap diputuskan server.
 */
val PERAN_VOID_KASIR = setOf(PeranInternal.OWNER, PeranInternal.MANAGER, PeranInternal.ADMIN)

/**
 * Peran yang boleh menerima pelunasan pesanan proyek di kasir (TASK-118, N60): Owner dan Admin, sama dengan hak
 * KSR KELOLA yang diperiksa server di `/api/v1/kasir/pelunasan`.
 */
val PERAN_PELUNASAN_KASIR = setOf(PeranInternal.OWNER, PeranInternal.ADMIN)

@Composable
private fun RuteAntrean(pengguna: Pengguna, onPesan: (String) -> Unit, onKembali: (() -> Unit)?) {
    val aplikasi = LocalContext.current.applicationContext as? AplikasiDadTim
    LayarAntreanKasir(
        pelaku = OrangKasir(pengguna.id, pengguna.nama),
        onPesan = onPesan,
        onKembali = onKembali,
        repositori = aplikasi?.pabrikRepositori?.kasir()
    )
}

/** Akar menu Produksi: antrean pesanan kasir (TASK-116). Peran di luar [PERAN_ANTREAN_KASIR] melihat alasannya. */
fun NavGraphBuilder.layarProduksi(pengguna: Pengguna, peran: PeranInternal?, onPesan: (String) -> Unit) {
    composable(Rute.PRODUKSI) {
        DijagaPeran(peran in PERAN_ANTREAN_KASIR, R.string.akses_antrean, R.string.menu_produksi) {
            RuteAntrean(pengguna, onPesan, onKembali = null)
        }
    }
}

/**
 * Menu Kasir: layar kasir (TASK-070, TASK-114), antrean yang dibuka dari kasir dengan tombol kembali (TASK-116), dan
 * layar void (TASK-117), dan pelunasan pesanan proyek (TASK-118). Tombol antrean hanya untuk [PERAN_ANTREAN_KASIR],
 * tombol void untuk [PERAN_VOID_KASIR], dan tombol pelunasan untuk [PERAN_PELUNASAN_KASIR].
 */
fun NavGraphBuilder.grafKasir(
    pengendali: NavHostController,
    pengguna: Pengguna,
    peran: PeranInternal?,
    onPesan: (String) -> Unit
) = navigation(startDestination = Rute.KASIR, route = Rute.GRAF_KASIR) {
    val bolehAntrean = peran in PERAN_ANTREAN_KASIR
    val bolehVoid = peran in PERAN_VOID_KASIR
    val bolehPelunasan = peran in PERAN_PELUNASAN_KASIR
    composable(Rute.KASIR) {
        val aplikasi = LocalContext.current.applicationContext as? AplikasiDadTim
        LayarKasir(
            onPesan = onPesan,
            namaKasir = pengguna.nama,
            repositori = aplikasi?.pabrikRepositori?.kasir(),
            repositoriPelanggan = aplikasi?.pabrikRepositori?.pelanggan(),
            onBukaAntrean = if (bolehAntrean) ({ pengendali.navigate(Rute.ANTREAN_KASIR) }) else null,
            onBukaVoid = if (bolehVoid) ({ sesiId -> pengendali.navigate(Rute.voidKasir(sesiId)) }) else null,
            onBukaPelunasan = if (bolehPelunasan) ({ pengendali.navigate(Rute.pelunasanKasir(it)) }) else null
        )
    }
    composable(
        Rute.VOID_KASIR,
        arguments = listOf(
            navArgument(Rute.ARG_SESI) {
                type = NavType.StringType
                nullable = true
                defaultValue = null
            }
        )
    ) { entri ->
        DijagaPeran(bolehVoid, R.string.akses_void, R.string.menu_kasir) {
            val aplikasi = LocalContext.current.applicationContext as? AplikasiDadTim
            LayarVoidKasir(
                sesiId = entri.arguments?.getString(Rute.ARG_SESI),
                pengguna = PenggunaVoid(OrangKasir(pengguna.id, pengguna.nama), pengguna.peran),
                onPesan = onPesan,
                onKembali = { if (entri.lifecycle.currentState == Lifecycle.State.RESUMED) pengendali.popBackStack() },
                repositori = aplikasi?.pabrikRepositori?.voidKasir()
            )
        }
    }
    rutePelunasanKasir(pengendali, bolehPelunasan, onPesan)
    composable(Rute.ANTREAN_KASIR) { entri ->
        DijagaPeran(bolehAntrean, R.string.akses_antrean, R.string.menu_produksi) {
            RuteAntrean(pengguna, onPesan) {
                if (entri.lifecycle.currentState == Lifecycle.State.RESUMED) pengendali.popBackStack()
            }
        }
    }
}

/** Pelunasan pesanan proyek dari spanduk kasir (TASK-118); peran di luar [PERAN_PELUNASAN_KASIR] melihat alasannya. */
private fun NavGraphBuilder.rutePelunasanKasir(
    pengendali: NavHostController,
    boleh: Boolean,
    onPesan: (String) -> Unit
) {
    composable(
        Rute.PELUNASAN_KASIR,
        arguments = listOf(
            navArgument(Rute.ARG_SESI) {
                type = NavType.StringType
                nullable = true
                defaultValue = null
            }
        )
    ) { entri ->
        DijagaPeran(boleh, R.string.akses_pelunasan, R.string.menu_kasir) {
            val aplikasi = LocalContext.current.applicationContext as? AplikasiDadTim
            LayarPelunasanKasir(
                sesiId = entri.arguments?.getString(Rute.ARG_SESI),
                onPesan = onPesan,
                onKembali = { if (entri.lifecycle.currentState == Lifecycle.State.RESUMED) pengendali.popBackStack() },
                repositori = aplikasi?.pabrikRepositori?.pelunasanKasir
            )
        }
    }
}

/**
 * Peran yang boleh membuka laporan harian kasir (TASK-119, N44): Owner dan Manager, sama dengan hak KSR SETUJUI
 * yang diperiksa server di `/api/v1/kasir/laporan-harian`.
 */
val PERAN_LAPORAN_KASIR = setOf(PeranInternal.OWNER, PeranInternal.MANAGER)

/** Laporan harian kasir di menu Lainnya; peran lain melihat alasannya. */
fun NavGraphBuilder.layarLaporanKasir(pengendali: NavHostController, peran: PeranInternal?, onPesan: (String) -> Unit) {
    composable(Rute.LAPORAN_KASIR) { entri ->
        DijagaPeran(peran in PERAN_LAPORAN_KASIR, R.string.akses_laporan_kasir, R.string.lainnya_laporan_kasir) {
            val aplikasi = LocalContext.current.applicationContext as? AplikasiDadTim
            LayarLaporanKasir(
                onPesan = onPesan,
                onKembali = { if (entri.lifecycle.currentState == Lifecycle.State.RESUMED) pengendali.popBackStack() },
                repositori = aplikasi?.pabrikRepositori?.laporanKasir()
            )
        }
    }
}
