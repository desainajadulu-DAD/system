package id.desainajadulu.internal

import androidx.compose.runtime.Composable
import androidx.compose.ui.res.stringResource
import androidx.navigation.compose.NavHost
import androidx.navigation.compose.composable
import androidx.navigation.compose.rememberNavController
import id.desainajadulu.core.desain.LayarSambutan
import id.desainajadulu.core.umum.formatTanggal
import java.time.Instant

@Composable
fun NavigasiAplikasi(sekarang: Instant) {
    val pengendali = rememberNavController()
    NavHost(navController = pengendali, startDestination = Rute.SAMBUTAN) {
        composable(Rute.SAMBUTAN) {
            LayarSambutan(
                judul = stringResource(R.string.sambutan_judul),
                keterangan = stringResource(R.string.sambutan_keterangan),
                tanggal = stringResource(R.string.sambutan_tanggal, formatTanggal(sekarang))
            )
        }
    }
}
