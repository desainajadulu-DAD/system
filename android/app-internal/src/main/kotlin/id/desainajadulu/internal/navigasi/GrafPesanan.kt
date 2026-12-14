package id.desainajadulu.internal.navigasi

import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.res.stringResource
import androidx.lifecycle.SavedStateHandle
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.navigation.NavGraphBuilder
import androidx.navigation.NavHostController
import androidx.navigation.compose.composable
import androidx.navigation.compose.navigation
import androidx.navigation.navDeepLink
import id.desainajadulu.core.data.PabrikRepositori
import id.desainajadulu.core.desain.komponen.VisualSnackbarDad
import id.desainajadulu.fitur.pesanan.layar.CatatanMasuk
import id.desainajadulu.fitur.pesanan.layar.LayarDaftarPesanan
import id.desainajadulu.fitur.pesanan.layar.LayarDetailPesanan
import id.desainajadulu.internal.AplikasiDadTim
import id.desainajadulu.internal.R
import id.desainajadulu.internal.layar.pesanan.LayarUbahCatatan
import kotlinx.coroutines.flow.filterNotNull

/** Peran yang boleh melihat pesanan (PSN: lihat di matriks migrasi 0005). */
val PERAN_LIHAT_PESANAN =
    setOf(
        PeranInternal.OWNER,
        PeranInternal.MANAGER,
        PeranInternal.ADMIN,
        PeranInternal.DESAINER,
        PeranInternal.KEPALA_PRODUKSI
    )

/** Peran yang boleh mengubah pesanan (PSN: kelola). Peran lain tidak melihat tombol tindakan sama sekali. */
val PERAN_UBAH_PESANAN = setOf(PeranInternal.OWNER, PeranInternal.MANAGER, PeranInternal.ADMIN)

/** Peran yang boleh melihat data pembayaran (BYR: lihat); Desainer dan Kepala Produksi tidak (PRD bagian 2). */
val PERAN_LIHAT_PEMBAYARAN = setOf(PeranInternal.OWNER, PeranInternal.MANAGER, PeranInternal.ADMIN)

/** Kunci `SavedStateHandle` detail pesanan untuk hasil formulir ubah catatan. */
private const val KUNCI_NOMOR = "nomor"
private const val KUNCI_CATATAN = "catatan"
private const val KUNCI_CATATAN_BARU = "catatan_baru"
private const val KUNCI_DRAF = "draf"
private const val KUNCI_HASIL = "hasil"
private const val HASIL_DRAF = "draf"

/**
 * Kunci `SavedStateHandle` entri layar formulir: `true` bila ada perubahan belum disimpan.
 * Dibaca [KerangkaAplikasi] agar menekan menu yang aktif tidak membuang isi formulir tanpa dialog.
 */
const val KUNCI_ADA_PERUBAHAN = "ada_perubahan"

@Composable
private fun pabrik(): PabrikRepositori? = (LocalContext.current.applicationContext as? AplikasiDadTim)?.pabrikRepositori

/**
 * Graf menu Pesanan (TASK-040): daftar → detail → ubah catatan. Detail juga bisa dibuka dari notifikasi lewat
 * [TautanDalam.POLA_DETAIL_PESANAN]; Navigation menyusun riwayat induknya sehingga tombol kembali membuka daftar
 * pesanan, bukan menutup aplikasi. Hak peran menyembunyikan tindakan dan pembayaran; server tetap pemeriksa akhir.
 */
fun NavGraphBuilder.grafPesanan(
    pengendali: NavHostController,
    peran: PeranInternal?,
    tampilkanPesan: (VisualSnackbarDad) -> Unit
) {
    val bolehLihat = peran in PERAN_LIHAT_PESANAN
    navigation(startDestination = Rute.DAFTAR_PESANAN, route = Rute.GRAF_PESANAN) {
        composable(Rute.DAFTAR_PESANAN) { entri ->
            DijagaPeran(bolehLihat, R.string.akses_pesanan, judul = R.string.menu_pesanan) {
                LayarDaftarPesanan(
                    onBukaPesanan = { if (entri.masihAktif()) pengendali.navigate(Rute.detailPesanan(it)) },
                    tampilkanTotal = peran in PERAN_LIHAT_PEMBAYARAN,
                    repositori = pabrik()?.pesanan()
                )
            }
        }
        tujuanDetailPesanan(pengendali, peran, tampilkanPesan)
        tujuanUbahCatatanPesanan(pengendali)
    }
}

private fun NavGraphBuilder.tujuanDetailPesanan(
    pengendali: NavHostController,
    peran: PeranInternal?,
    tampilkanPesan: (VisualSnackbarDad) -> Unit
) {
    composable(
        route = Rute.DETAIL_PESANAN,
        deepLinks = listOf(navDeepLink { uriPattern = TautanDalam.POLA_DETAIL_PESANAN })
    ) { entri ->
        val id = entri.arguments?.getString(Rute.ARG_ID).orEmpty()
        val penyimpan = entri.savedStateHandle
        val catatanBaru by penyimpan.getStateFlow<String?>(KUNCI_CATATAN_BARU, null).collectAsStateWithLifecycle()
        val draf by penyimpan.getStateFlow<String?>(KUNCI_DRAF, null).collectAsStateWithLifecycle()
        TampilkanHasilFormulir(penyimpan, tampilkanPesan)
        DijagaPeran(peran in PERAN_LIHAT_PESANAN, R.string.akses_pesanan, judul = R.string.menu_pesanan) {
            LayarDetailPesanan(
                id = id,
                onKembali = { if (entri.masihAktif()) pengendali.popBackStack() },
                onUbahCatatan = { nomor, catatan ->
                    if (entri.masihAktif()) {
                        penyimpan[KUNCI_NOMOR] = nomor
                        penyimpan[KUNCI_CATATAN] = catatan
                        pengendali.navigate(Rute.ubahCatatanPesanan(id))
                    }
                },
                catatan = CatatanMasuk(catatanBaru, draf, onBaruDiproses = {
                    penyimpan[KUNCI_CATATAN_BARU] = null
                }),
                tampilkanPesan = tampilkanPesan,
                bolehUbah = peran in PERAN_UBAH_PESANAN,
                tampilkanPembayaran = peran in PERAN_LIHAT_PEMBAYARAN,
                repositori = pabrik()?.pesanan()
            )
        }
    }
}

private fun NavGraphBuilder.tujuanUbahCatatanPesanan(pengendali: NavHostController) {
    composable(Rute.UBAH_CATATAN_PESANAN) { entri ->
        // Induk diingat per entri: selama transisi, previousBackStackEntry bisa sudah menunjuk layar lain.
        val induk = remember(entri) { pengendali.previousBackStackEntry?.savedStateHandle }
        LayarUbahCatatan(
            nomor = induk?.get<String>(KUNCI_NOMOR).orEmpty(),
            isiAwal = induk?.get<String>(KUNCI_DRAF) ?: induk?.get<String>(KUNCI_CATATAN).orEmpty(),
            onSimpan = { teks ->
                if (entri.masihAktif()) {
                    // Detail mengirim catatan ke server lalu menampilkan snackbar hasilnya.
                    induk?.set<String?>(KUNCI_DRAF, null)
                    induk?.set(KUNCI_CATATAN_BARU, teks)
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

/**
 * Aturan 3.1 butir 3: setelah formulir disimpan, layar pembuka menampilkan snackbar.
 * Hasil dihapus begitu dibaca agar snackbar tidak muncul lagi saat layar dipulihkan.
 */
@Composable
private fun TampilkanHasilFormulir(penyimpan: SavedStateHandle, tampilkanPesan: (VisualSnackbarDad) -> Unit) {
    val pesanDraf = stringResource(R.string.pesanan_draf_tersimpan)
    LaunchedEffect(penyimpan) {
        penyimpan.getStateFlow<String?>(KUNCI_HASIL, null).filterNotNull().collect { hasil ->
            penyimpan[KUNCI_HASIL] = null
            if (hasil == HASIL_DRAF) tampilkanPesan(VisualSnackbarDad(pesanDraf))
        }
    }
}
