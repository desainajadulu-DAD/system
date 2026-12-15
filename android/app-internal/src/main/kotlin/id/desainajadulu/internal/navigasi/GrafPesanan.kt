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
import id.desainajadulu.core.data.pesanan.PesananRepository
import id.desainajadulu.core.desain.komponen.VisualSnackbarDad
import id.desainajadulu.fitur.pesanan.R as RPesanan
import id.desainajadulu.fitur.pesanan.layar.LayarDaftarPesanan
import id.desainajadulu.fitur.pesanan.layar.LayarDetailPesanan
import id.desainajadulu.fitur.pesanan.layar.LayarPembatalanPesanan
import id.desainajadulu.fitur.pesanan.layar.LayarPerubahanOrder
import id.desainajadulu.fitur.pesanan.layar.LayarUbahCatatan
import id.desainajadulu.internal.AplikasiDadTim
import id.desainajadulu.internal.R
import kotlinx.coroutines.flow.filterNotNull

/** Kunci `SavedStateHandle` entri detail pesanan untuk pertukaran data dengan formulir ubah catatan. */
private const val KUNCI_NOMOR = "nomor"
private const val KUNCI_CATATAN = "catatan"
private const val KUNCI_CATATAN_MASUK = "catatan_masuk"
private const val KUNCI_DRAF = "draf"
private const val KUNCI_HASIL = "hasil"
private const val HASIL_DRAF = "draf"
private const val KUNCI_MUAT_ULANG = "muat_ulang"

/**
 * Kunci `SavedStateHandle` entri layar formulir: `true` bila ada perubahan belum disimpan.
 * Dibaca [KerangkaAplikasi] agar menekan menu yang aktif tidak membuang isi formulir tanpa dialog.
 */
const val KUNCI_ADA_PERUBAHAN = "ada_perubahan"

/** Peran yang boleh membuka pesanan, sama dengan hak baca PSN di migrasi 0005. Menu bawah hanya 3 peran pertama. */
val PERAN_LIHAT_PESANAN =
    setOf(
        PeranInternal.OWNER,
        PeranInternal.MANAGER,
        PeranInternal.ADMIN,
        PeranInternal.DESAINER,
        PeranInternal.KEPALA_PRODUKSI
    )

/** Peran yang boleh membatalkan pesanan, sama dengan hak kelola PSN di migrasi 0005. Server tetap pemeriksa akhir. */
val PERAN_BATALKAN_PESANAN = setOf(PeranInternal.OWNER, PeranInternal.MANAGER, PeranInternal.ADMIN)

@Composable
private fun repositoriPesanan(peran: PeranInternal?): PesananRepository? {
    val pabrik: PabrikRepositori? = (LocalContext.current.applicationContext as? AplikasiDadTim)?.pabrikRepositori
    return remember(pabrik, peran) { pabrik?.pesanan(peran?.name) }
}

/**
 * Graf menu Pesanan (TASK-040): daftar → detail → ubah catatan. Detail juga bisa dibuka dari notifikasi lewat
 * [TautanDalam.POLA_DETAIL_PESANAN]; Navigation menyusun riwayat induknya sehingga tombol kembali membuka daftar
 * pesanan, bukan menutup aplikasi. Rute menolak peran tanpa hak baca walau pintu masuknya disembunyikan; server
 * tetap pemeriksa akhir.
 */
fun NavGraphBuilder.grafPesanan(
    pengendali: NavHostController,
    peran: PeranInternal?,
    tampilkanPesan: (VisualSnackbarDad) -> Unit
) {
    val boleh = peran in PERAN_LIHAT_PESANAN
    navigation(startDestination = Rute.DAFTAR_PESANAN, route = Rute.GRAF_PESANAN) {
        composable(Rute.DAFTAR_PESANAN) { entri ->
            DijagaPeran(boleh, R.string.akses_pesanan, judul = R.string.menu_pesanan) {
                LayarDaftarPesanan(
                    onBukaPesanan = { if (entri.masihAktif()) pengendali.navigate(Rute.detailPesanan(it)) },
                    repositori = repositoriPesanan(peran)
                )
            }
        }
        composable(
            route = Rute.DETAIL_PESANAN,
            deepLinks = listOf(navDeepLink { uriPattern = TautanDalam.POLA_DETAIL_PESANAN })
        ) { entri ->
            val id = entri.arguments?.getString(Rute.ARG_ID_PESANAN).orEmpty()
            val penyimpan = entri.savedStateHandle
            val draf by penyimpan.getStateFlow<String?>(KUNCI_DRAF, null).collectAsStateWithLifecycle()
            val catatanMasuk by penyimpan.getStateFlow<String?>(KUNCI_CATATAN_MASUK, null).collectAsStateWithLifecycle()
            val muatUlang by penyimpan.getStateFlow(KUNCI_MUAT_ULANG, false).collectAsStateWithLifecycle()
            TampilkanHasilFormulir(penyimpan, tampilkanPesan)
            DijagaPeran(boleh, R.string.akses_pesanan, judul = R.string.menu_pesanan) {
                LayarDetailPesanan(
                    idPesanan = id,
                    draf = draf,
                    catatanMasuk = catatanMasuk,
                    onCatatanMasukDiproses = { penyimpan[KUNCI_CATATAN_MASUK] = null },
                    onCatatanTersimpan = { penyimpan[KUNCI_DRAF] = null },
                    onKembali = { if (entri.masihAktif()) pengendali.popBackStack() },
                    onUbahCatatan = { nomor, catatan ->
                        if (entri.masihAktif()) {
                            penyimpan[KUNCI_NOMOR] = nomor
                            penyimpan[KUNCI_CATATAN] = catatan
                            pengendali.navigate(Rute.ubahCatatanPesanan(id))
                        }
                    },
                    onPesan = { teks, berhasil -> tampilkanPesan(VisualSnackbarDad(teks, berhasil = berhasil)) },
                    onKelolaPembayaran = if (peran in PERAN_LIHAT_PEMBAYARAN) {
                        { if (entri.masihAktif()) pengendali.navigate(RutePembayaran.keuangan(id)) }
                    } else {
                        null
                    },
                    onBatalkanPesanan = if (peran in PERAN_BATALKAN_PESANAN) {
                        { if (entri.masihAktif()) pengendali.navigate(Rute.pembatalanPesanan(id)) }
                    } else {
                        null
                    },
                    onPerubahanOrder = { if (entri.masihAktif()) pengendali.navigate(Rute.perubahanOrder(id)) },
                    muatUlang = muatUlang,
                    onMuatUlangDiproses = { penyimpan[KUNCI_MUAT_ULANG] = false },
                    repositori = repositoriPesanan(peran)
                )
            }
        }
        layarUbahCatatan(pengendali)
        layarPembatalan(pengendali, peran, tampilkanPesan)
        layarPerubahanOrder(pengendali, peran, tampilkanPesan)
        layarPembayaranPesanan(pengendali, peran, tampilkanPesan)
    }
}

/**
 * Batalkan pesanan (TASK-043a). Setelah pengajuan atau pembatalan berhasil, detail pesanan di bawahnya diminta
 * memuat ulang agar status dan tindakannya sesuai server.
 */
private fun NavGraphBuilder.layarPembatalan(
    pengendali: NavHostController,
    peran: PeranInternal?,
    tampilkanPesan: (VisualSnackbarDad) -> Unit
) {
    composable(Rute.PEMBATALAN_PESANAN) { entri ->
        val induk = remember(entri) { pengendali.previousBackStackEntry?.savedStateHandle }
        val pabrik = (LocalContext.current.applicationContext as? AplikasiDadTim)?.pabrikRepositori
        val repositori = remember(pabrik) { pabrik?.pembatalanPesanan() }
        DijagaPeran(peran in PERAN_BATALKAN_PESANAN, R.string.akses_batal_pesanan, judul = R.string.menu_pesanan) {
            LayarPembatalanPesanan(
                idPesanan = entri.arguments?.getString(Rute.ARG_ID_PESANAN).orEmpty(),
                onKeluar = { if (entri.masihAktif()) pengendali.popBackStack() },
                onBerubah = { induk?.set(KUNCI_MUAT_ULANG, true) },
                onPesan = { teks, berhasil -> tampilkanPesan(VisualSnackbarDad(teks, berhasil = berhasil)) },
                onAdaPerubahan = { entri.savedStateHandle[KUNCI_ADA_PERUBAHAN] = it },
                repositori = repositori
            )
        }
    }
}

/**
 * Perubahan order (TASK-043b-2, N67). Dibuka semua peran yang boleh melihat pesanan: desainer dan kepala produksi
 * menilai dampak, Owner/Manager/Admin mencatat dan meneruskan. Tombolnya ditentukan server per peran.
 */
private fun NavGraphBuilder.layarPerubahanOrder(
    pengendali: NavHostController,
    peran: PeranInternal?,
    tampilkanPesan: (VisualSnackbarDad) -> Unit
) {
    composable(Rute.PERUBAHAN_ORDER) { entri ->
        val induk = remember(entri) { pengendali.previousBackStackEntry?.savedStateHandle }
        val pabrik = (LocalContext.current.applicationContext as? AplikasiDadTim)?.pabrikRepositori
        val repositori = remember(pabrik) { pabrik?.perubahanOrder() }
        DijagaPeran(peran in PERAN_LIHAT_PESANAN, R.string.akses_pesanan, judul = R.string.menu_pesanan) {
            LayarPerubahanOrder(
                idPesanan = entri.arguments?.getString(Rute.ARG_ID_PESANAN).orEmpty(),
                onKeluar = { if (entri.masihAktif()) pengendali.popBackStack() },
                onBerubah = { induk?.set(KUNCI_MUAT_ULANG, true) },
                onPesan = { teks, berhasil -> tampilkanPesan(VisualSnackbarDad(teks, berhasil = berhasil)) },
                onAdaPerubahan = { entri.savedStateHandle[KUNCI_ADA_PERUBAHAN] = it },
                repositori = repositori
            )
        }
    }
}

/** Formulir ubah catatan; hasilnya dititipkan ke `SavedStateHandle` entri detail pesanan. */
private fun NavGraphBuilder.layarUbahCatatan(pengendali: NavHostController) {
    composable(Rute.UBAH_CATATAN_PESANAN) { entri ->
        // Induk diingat per entri: selama transisi, previousBackStackEntry bisa sudah menunjuk layar lain.
        val induk = remember(entri) { pengendali.previousBackStackEntry?.savedStateHandle }
        LayarUbahCatatan(
            nomor = induk?.get<String>(KUNCI_NOMOR).orEmpty(),
            isiAwal = induk?.get<String>(KUNCI_DRAF) ?: induk?.get<String>(KUNCI_CATATAN).orEmpty(),
            onSimpan = { teks ->
                if (entri.masihAktif()) {
                    // Teks dipegang sebagai draf sampai server menerimanya, agar tidak hilang bila gagal.
                    induk?.set(KUNCI_DRAF, teks)
                    induk?.set(KUNCI_CATATAN_MASUK, teks)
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
 * Aturan 3.1 butir 3: setelah draf disimpan, layar pembuka menampilkan snackbar. Snackbar "Catatan disimpan"
 * datang dari layar detail setelah server menerima catatannya. Hasil dihapus begitu dibaca agar snackbar tidak
 * muncul lagi saat layar dipulihkan.
 */
@Composable
private fun TampilkanHasilFormulir(penyimpan: SavedStateHandle, tampilkanPesan: (VisualSnackbarDad) -> Unit) {
    val pesanDraf = stringResource(RPesanan.string.pesanan_draf_tersimpan)
    LaunchedEffect(penyimpan) {
        penyimpan.getStateFlow<String?>(KUNCI_HASIL, null).filterNotNull().collect { hasil ->
            penyimpan[KUNCI_HASIL] = null
            if (hasil == HASIL_DRAF) tampilkanPesan(VisualSnackbarDad(pesanDraf))
        }
    }
}
