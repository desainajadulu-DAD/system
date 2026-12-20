package id.desainajadulu.internal.navigasi

import androidx.compose.runtime.Composable
import androidx.compose.runtime.remember
import androidx.compose.ui.platform.LocalContext
import androidx.navigation.NavGraphBuilder
import androidx.navigation.NavHostController
import androidx.navigation.compose.composable
import id.desainajadulu.core.data.SumberData
import id.desainajadulu.core.data.absensi.AbsensiRepository
import id.desainajadulu.core.desain.komponen.VisualSnackbarDad
import id.desainajadulu.fitur.absensi.layar.LayarAbsensi
import id.desainajadulu.fitur.absensi.layar.LayarRiwayatAbsensi
import id.desainajadulu.internal.AplikasiDadTim
import id.desainajadulu.internal.R
import id.desainajadulu.internal.data.ModulData

@Composable
private fun repositoriAbsensi(): AbsensiRepository? {
    val aplikasi = LocalContext.current.applicationContext as? AplikasiDadTim
    return remember(aplikasi) { aplikasi?.pabrikRepositori?.absensi() }
}

/**
 * Absensi milik sendiri di menu Lainnya (TASK-074): absen hari ini → riwayat. Semua peran internal punya pintu masuk
 * dalam mode contoh. Mode API menunggu TASK-073.
 */
fun NavGraphBuilder.layarAbsensi(
    pengendali: NavHostController,
    peran: PeranInternal?,
    tampilkanPesan: (VisualSnackbarDad) -> Unit
) {
    val boleh = peran != null && ModulData.konfigurasiBuild().sumber == SumberData.CONTOH
    composable(Rute.ABSENSI) { entri ->
        DijagaPeran(boleh, R.string.akses_absensi, R.string.lainnya_absensi) {
            LayarAbsensi(
                onKembali = { if (entri.masihAktif()) pengendali.popBackStack() },
                onBukaRiwayat = { if (entri.masihAktif()) pengendali.navigate(Rute.RIWAYAT_ABSENSI) },
                onPesan = { teks, berhasil -> tampilkanPesan(VisualSnackbarDad(teks, berhasil = berhasil)) },
                repositori = repositoriAbsensi()
            )
        }
    }
    composable(Rute.RIWAYAT_ABSENSI) { entri ->
        DijagaPeran(boleh, R.string.akses_absensi, R.string.lainnya_absensi) {
            LayarRiwayatAbsensi(
                onKembali = { if (entri.masihAktif()) pengendali.popBackStack() },
                repositori = repositoriAbsensi()
            )
        }
    }
}
