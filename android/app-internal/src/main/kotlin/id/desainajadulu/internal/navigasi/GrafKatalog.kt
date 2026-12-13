package id.desainajadulu.internal.navigasi

import androidx.compose.runtime.Composable
import androidx.compose.ui.platform.LocalContext
import androidx.lifecycle.Lifecycle
import androidx.navigation.NavBackStackEntry
import androidx.navigation.NavGraphBuilder
import androidx.navigation.NavHostController
import androidx.navigation.compose.composable
import id.desainajadulu.core.data.katalog.KatalogRepository
import id.desainajadulu.fitur.katalog.layar.LayarDaftarKatalog
import id.desainajadulu.fitur.katalog.layar.LayarDetailKatalog
import id.desainajadulu.internal.AplikasiDadTim
import id.desainajadulu.internal.R

/** Peran yang boleh membaca katalog, sama dengan `bolehLihat` di `server/src/modul/master/katalog.ts`. */
val PERAN_LIHAT_KATALOG =
    setOf(PeranInternal.OWNER, PeranInternal.MANAGER, PeranInternal.ADMIN, PeranInternal.PERIKLANAN)

private fun NavBackStackEntry.aktif(): Boolean = lifecycle.currentState == Lifecycle.State.RESUMED

@Composable
private fun repositoriKatalog(): KatalogRepository? =
    (LocalContext.current.applicationContext as? AplikasiDadTim)?.pabrikRepositori?.katalog()

/** Katalog dan kalkulator harga di menu Lainnya (TASK-022): daftar → detail. Hanya membaca. */
fun NavGraphBuilder.layarKatalog(pengendali: NavHostController, peran: PeranInternal?) {
    val boleh = peran in PERAN_LIHAT_KATALOG
    composable(Rute.DAFTAR_KATALOG) { entri ->
        DijagaPeran(boleh, R.string.akses_katalog, R.string.lainnya_katalog) {
            LayarDaftarKatalog(
                onKembali = { if (entri.aktif()) pengendali.popBackStack() },
                onBukaProduk = { if (entri.aktif()) pengendali.navigate(Rute.detailKatalog(it)) },
                repositori = repositoriKatalog()
            )
        }
    }
    composable(Rute.DETAIL_KATALOG) { entri ->
        val kode = entri.arguments?.getString(Rute.ARG_KODE).orEmpty()
        DijagaPeran(boleh, R.string.akses_katalog, R.string.lainnya_katalog) {
            LayarDetailKatalog(
                kode = kode,
                onKembali = { if (entri.aktif()) pengendali.popBackStack() },
                repositori = repositoriKatalog()
            )
        }
    }
}
