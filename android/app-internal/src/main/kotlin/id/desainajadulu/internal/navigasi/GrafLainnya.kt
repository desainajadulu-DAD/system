package id.desainajadulu.internal.navigasi

import androidx.lifecycle.viewmodel.compose.viewModel
import androidx.navigation.NavGraphBuilder
import androidx.navigation.NavHostController
import androidx.navigation.compose.composable
import androidx.navigation.compose.navigation
import id.desainajadulu.core.data.akses.Pengguna
import id.desainajadulu.core.data.katalog.KatalogRepository
import id.desainajadulu.fitur.katalog.DaftarProdukViewModel
import id.desainajadulu.fitur.katalog.DetailProdukViewModel
import id.desainajadulu.fitur.katalog.KalkulatorViewModel
import id.desainajadulu.fitur.katalog.LayarDaftarProduk
import id.desainajadulu.fitur.katalog.LayarDetailProduk
import id.desainajadulu.fitur.katalog.LayarKalkulator
import id.desainajadulu.internal.layar.LayarLainnya

/**
 * Graf menu Lainnya: akun dan, untuk peran dengan izin lihat MST, Katalog dan harga
 * (daftar → detail produk → kalkulator, TASK-022). ViewModel tiap layar terikat ke entri riwayatnya,
 * jadi saringan dan isian kalkulator tetap ada saat kembali, pindah menu, atau layar diputar.
 */
fun NavGraphBuilder.grafLainnya(
    pengendali: NavHostController,
    pengguna: Pengguna,
    peran: PeranInternal?,
    katalog: KatalogRepository,
    onKeluarAkun: () -> Unit
) {
    navigation(startDestination = Rute.LAINNYA, route = Rute.GRAF_LAINNYA) {
        composable(Rute.LAINNYA) { entri ->
            LayarLainnya(
                pengguna = pengguna,
                peran = peran,
                onKeluarAkun = onKeluarAkun,
                onBukaKatalog =
                if (bolehBukaKatalog(peran)) {
                    { if (entri.masihAktif()) pengendali.navigate(Rute.KATALOG) }
                } else {
                    null
                }
            )
        }
        composable(Rute.KATALOG) { entri ->
            LayarDaftarProduk(
                onBukaProduk = { if (entri.masihAktif()) pengendali.navigate(Rute.detailProduk(it)) },
                onKembali = { if (entri.masihAktif()) pengendali.popBackStack() },
                model = viewModel(factory = DaftarProdukViewModel.pabrik(katalog))
            )
        }
        composable(Rute.DETAIL_PRODUK) { entri ->
            val produkId = entri.arguments?.getString(Rute.ARG_PRODUK).orEmpty()
            LayarDetailProduk(
                onHitung = { if (entri.masihAktif()) pengendali.navigate(Rute.kalkulator(it)) },
                onKembali = { if (entri.masihAktif()) pengendali.popBackStack() },
                model = viewModel(factory = DetailProdukViewModel.pabrik(katalog, produkId))
            )
        }
        composable(Rute.KALKULATOR) { entri ->
            val produkId = entri.arguments?.getString(Rute.ARG_PRODUK).orEmpty()
            LayarKalkulator(
                onKembali = { if (entri.masihAktif()) pengendali.popBackStack() },
                model = viewModel(factory = KalkulatorViewModel.pabrik(katalog, produkId))
            )
        }
    }
}
