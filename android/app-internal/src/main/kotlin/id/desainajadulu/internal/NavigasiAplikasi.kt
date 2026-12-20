package id.desainajadulu.internal

import androidx.activity.compose.LocalActivity
import androidx.compose.material3.SnackbarHostState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.res.stringResource
import androidx.navigation.compose.NavHost
import androidx.navigation.compose.composable
import androidx.navigation.compose.navigation
import androidx.navigation.compose.rememberNavController
import id.desainajadulu.core.data.akses.Pengguna
import id.desainajadulu.core.desain.komponen.VisualSnackbarDad
import id.desainajadulu.fitur.asisten.layar.LayarAsisten
import id.desainajadulu.internal.layar.LayarBeranda
import id.desainajadulu.internal.layar.LayarLainnya
import id.desainajadulu.internal.layar.LayarSegera
import id.desainajadulu.internal.navigasi.KerangkaAplikasi
import id.desainajadulu.internal.navigasi.PeranInternal
import id.desainajadulu.internal.navigasi.Rute
import id.desainajadulu.internal.navigasi.grafKasir
import id.desainajadulu.internal.navigasi.grafPesanan
import id.desainajadulu.internal.navigasi.grafProduksi
import id.desainajadulu.internal.navigasi.layarAbsensi
import id.desainajadulu.internal.navigasi.layarKatalog
import id.desainajadulu.internal.navigasi.layarLaporanKasir
import id.desainajadulu.internal.navigasi.layarPelanggan
import id.desainajadulu.internal.navigasi.layarPenawaran
import id.desainajadulu.internal.navigasi.layarVerifikasiPembayaran
import id.desainajadulu.internal.navigasi.menuUntukPeran
import java.time.Instant
import kotlinx.coroutines.launch

/**
 * Akar navigasi aplikasi internal. Setiap menu utama adalah graf bersarang dengan riwayatnya sendiri.
 * Menu bawah mengikuti peran [pengguna] dari sesi login; [onKeluarAkun] menghapus sesi di HP ini.
 */
@Composable
fun NavigasiAplikasi(sekarang: Instant, pengguna: Pengguna, onKeluarAkun: () -> Unit, onKeluar: (() -> Unit)? = null) {
    val pengendali = rememberNavController()
    val statusSnackbar = remember { SnackbarHostState() }
    // Snackbar diluncurkan di cakupan aplikasi agar tidak ikut batal saat layar pemanggilnya ditutup.
    val cakupan = rememberCoroutineScope()
    val tampilkanPesan: (VisualSnackbarDad) -> Unit = { pesan -> cakupan.launch { statusSnackbar.showSnackbar(pesan) } }
    val peran = PeranInternal.dariKode(pengguna.peran)
    val aktivitas = LocalActivity.current
    val keluar: () -> Unit = onKeluar ?: { aktivitas?.finish() }

    KerangkaAplikasi(
        pengendali,
        menuUntukPeran(peran),
        statusSnackbar,
        peran == PeranInternal.OWNER,
        pengguna.nama
    ) { modifier ->
        NavHost(navController = pengendali, startDestination = Rute.GRAF_BERANDA, modifier = modifier) {
            navigation(startDestination = Rute.BERANDA, route = Rute.GRAF_BERANDA) {
                composable(Rute.BERANDA) { LayarBeranda(sekarang, statusSnackbar, onKeluar = keluar) }
            }
            grafPesanan(pengendali, peran, tampilkanPesan)
            grafKasir(pengendali, pengguna, peran) { tampilkanPesan(VisualSnackbarDad(it)) }
            grafProduksi(pengendali, pengguna, peran, tampilkanPesan)
            navigation(startDestination = Rute.LAINNYA, route = Rute.GRAF_LAINNYA) {
                composable(Rute.LAINNYA) {
                    LayarLainnya(
                        pengguna,
                        peran,
                        onKeluarAkun,
                        onBukaAsisten = { pengendali.navigate(Rute.ASISTEN) },
                        onBukaPelanggan = { pengendali.navigate(Rute.DAFTAR_PELANGGAN) },
                        onBukaKatalog = { pengendali.navigate(Rute.DAFTAR_KATALOG) },
                        onBukaLaporanKasir = { pengendali.navigate(Rute.LAPORAN_KASIR) },
                        onBukaInquiryBaru = { pengendali.navigate(Rute.INQUIRY_BARU) },
                        onBukaVerifikasiPembayaran = { pengendali.navigate(Rute.ANTREAN_VERIFIKASI) },
                        onBukaAbsensi = { pengendali.navigate(Rute.ABSENSI) }
                    )
                }
                // Hanya Owner; peran lain tidak punya pintu masuk dan rute ini menolak mereka.
                composable(Rute.ASISTEN) {
                    if (peran == PeranInternal.OWNER) {
                        val aplikasi = LocalContext.current.applicationContext as? AplikasiDadTim
                        LayarAsisten(
                            onPesan = { pesan -> tampilkanPesan(VisualSnackbarDad(pesan)) },
                            repositori = aplikasi?.pabrikRepositori?.asisten()
                        )
                    } else {
                        LayarSegera(
                            stringResource(R.string.lainnya_asisten),
                            stringResource(R.string.akses_khusus_owner)
                        )
                    }
                }
                layarPelanggan(pengendali, peran, tampilkanPesan)
                layarPenawaran(pengendali, peran, tampilkanPesan)
                layarKatalog(pengendali, peran)
                layarLaporanKasir(pengendali, peran) { tampilkanPesan(VisualSnackbarDad(it)) }
                layarVerifikasiPembayaran(pengendali, peran, tampilkanPesan)
                layarAbsensi(pengendali, peran, tampilkanPesan)
            }
        }
    }
}
