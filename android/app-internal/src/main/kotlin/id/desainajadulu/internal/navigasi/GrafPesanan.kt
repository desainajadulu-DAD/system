package id.desainajadulu.internal.navigasi

import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.ui.res.stringResource
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.SavedStateHandle
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.navigation.NavBackStackEntry
import androidx.navigation.NavGraphBuilder
import androidx.navigation.NavHostController
import androidx.navigation.compose.composable
import androidx.navigation.compose.navigation
import androidx.navigation.navDeepLink
import id.desainajadulu.core.desain.komponen.VisualSnackbarDad
import id.desainajadulu.internal.R
import id.desainajadulu.internal.layar.pesanan.LayarDaftarPesanan
import id.desainajadulu.internal.layar.pesanan.LayarDetailPesanan
import id.desainajadulu.internal.layar.pesanan.LayarUbahCatatan
import kotlinx.coroutines.flow.filterNotNull

/** Kunci `SavedStateHandle` detail pesanan untuk hasil formulir ubah catatan. */
private const val KUNCI_CATATAN = "catatan"
private const val KUNCI_DRAF = "draf"
private const val KUNCI_HASIL = "hasil"
private const val HASIL_TERSIMPAN = "tersimpan"
private const val HASIL_DRAF = "draf"

/**
 * Kunci `SavedStateHandle` entri layar formulir: `true` bila ada perubahan belum disimpan.
 * Dibaca [KerangkaAplikasi] agar menekan menu yang aktif tidak membuang isi formulir tanpa dialog.
 */
const val KUNCI_ADA_PERUBAHAN = "ada_perubahan"

/**
 * Aksi navigasi hanya dijalankan bila layar ini masih teratas dan aktif. Tanpa penjaga ini,
 * ketukan ganda selama animasi transisi bisa menutup dua layar sekaligus (aturan 3.1 butir 1).
 */
internal fun NavBackStackEntry.masihAktif(): Boolean = lifecycle.currentState == Lifecycle.State.RESUMED

/**
 * Graf menu Pesanan: daftar → detail → ubah catatan. Detail juga bisa dibuka dari notifikasi lewat
 * [TautanDalam.POLA_DETAIL_PESANAN]; Navigation menyusun riwayat induknya sehingga tombol kembali
 * membuka daftar pesanan, bukan menutup aplikasi.
 */
fun NavGraphBuilder.grafPesanan(pengendali: NavHostController, tampilkanPesan: (VisualSnackbarDad) -> Unit) {
    navigation(startDestination = Rute.DAFTAR_PESANAN, route = Rute.GRAF_PESANAN) {
        composable(Rute.DAFTAR_PESANAN) { entri ->
            LayarDaftarPesanan(
                onBukaPesanan = { if (entri.masihAktif()) pengendali.navigate(Rute.detailPesanan(it)) }
            )
        }
        composable(
            route = Rute.DETAIL_PESANAN,
            deepLinks = listOf(navDeepLink { uriPattern = TautanDalam.POLA_DETAIL_PESANAN })
        ) { entri ->
            val nomor = entri.arguments?.getString(Rute.ARG_NOMOR).orEmpty()
            val penyimpan = entri.savedStateHandle
            val catatan by penyimpan.getStateFlow(KUNCI_CATATAN, "").collectAsStateWithLifecycle()
            val draf by penyimpan.getStateFlow<String?>(KUNCI_DRAF, null).collectAsStateWithLifecycle()
            TampilkanHasilFormulir(penyimpan, tampilkanPesan)
            LayarDetailPesanan(
                nomor = nomor,
                catatan = catatan,
                draf = draf,
                onKembali = { if (entri.masihAktif()) pengendali.popBackStack() },
                onUbahCatatan = { if (entri.masihAktif()) pengendali.navigate(Rute.ubahCatatanPesanan(nomor)) }
            )
        }
        composable(Rute.UBAH_CATATAN_PESANAN) { entri ->
            // Induk diingat per entri: selama transisi, previousBackStackEntry bisa sudah menunjuk layar lain.
            val induk = remember(entri) { pengendali.previousBackStackEntry?.savedStateHandle }
            LayarUbahCatatan(
                nomor = entri.arguments?.getString(Rute.ARG_NOMOR).orEmpty(),
                isiAwal = induk?.get<String>(KUNCI_DRAF) ?: induk?.get<String>(KUNCI_CATATAN).orEmpty(),
                onSimpan = { teks ->
                    if (entri.masihAktif()) {
                        induk?.set(KUNCI_CATATAN, teks)
                        induk?.set<String?>(KUNCI_DRAF, null)
                        induk?.set(KUNCI_HASIL, HASIL_TERSIMPAN)
                        pengendali.popBackStack()
                    }
                },
                onSimpanDraf = { teks ->
                    if (entri.masihAktif()) {
                        induk?.set(KUNCI_DRAF, teks)
                        induk?.set(KUNCI_HASIL, HASIL_DRAF)
                        pengendali.popBackStack()
                    }
                },
                onKeluar = { if (entri.masihAktif()) pengendali.popBackStack() },
                onAdaPerubahan = { entri.savedStateHandle[KUNCI_ADA_PERUBAHAN] = it }
            )
        }
    }
}

/**
 * Aturan 3.1 butir 3: setelah formulir disimpan, layar pembuka menampilkan snackbar.
 * Hasil dihapus begitu dibaca agar snackbar tidak muncul lagi saat layar dipulihkan.
 */
@Composable
private fun TampilkanHasilFormulir(penyimpan: SavedStateHandle, tampilkanPesan: (VisualSnackbarDad) -> Unit) {
    val pesanTersimpan = stringResource(R.string.pesanan_tersimpan)
    val pesanDraf = stringResource(R.string.pesanan_draf_tersimpan)
    LaunchedEffect(penyimpan) {
        penyimpan.getStateFlow<String?>(KUNCI_HASIL, null).filterNotNull().collect { hasil ->
            penyimpan[KUNCI_HASIL] = null
            when (hasil) {
                HASIL_TERSIMPAN -> tampilkanPesan(VisualSnackbarDad(pesanTersimpan, berhasil = true))
                HASIL_DRAF -> tampilkanPesan(VisualSnackbarDad(pesanDraf))
            }
        }
    }
}
