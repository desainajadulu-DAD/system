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
 * layar void (TASK-117). Tombol antrean hanya untuk [PERAN_ANTREAN_KASIR]; tombol void hanya untuk [PERAN_VOID_KASIR].
 */
fun NavGraphBuilder.grafKasir(
    pengendali: NavHostController,
    pengguna: Pengguna,
    peran: PeranInternal?,
    onPesan: (String) -> Unit
) = navigation(startDestination = Rute.KASIR, route = Rute.GRAF_KASIR) {
    val bolehAntrean = peran in PERAN_ANTREAN_KASIR
    val bolehVoid = peran in PERAN_VOID_KASIR
    composable(Rute.KASIR) {
        val aplikasi = LocalContext.current.applicationContext as? AplikasiDadTim
        LayarKasir(
            onPesan = onPesan,
            namaKasir = pengguna.nama,
            repositori = aplikasi?.pabrikRepositori?.kasir(),
            repositoriPelanggan = aplikasi?.pabrikRepositori?.pelanggan(),
            onBukaAntrean = if (bolehAntrean) ({ pengendali.navigate(Rute.ANTREAN_KASIR) }) else null,
            onBukaVoid = if (bolehVoid) ({ sesiId -> pengendali.navigate(Rute.voidKasir(sesiId)) }) else null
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
    composable(Rute.ANTREAN_KASIR) { entri ->
        DijagaPeran(bolehAntrean, R.string.akses_antrean, R.string.menu_produksi) {
            RuteAntrean(pengguna, onPesan) {
                if (entri.lifecycle.currentState == Lifecycle.State.RESUMED) pengendali.popBackStack()
            }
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
