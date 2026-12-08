package id.desainajadulu.fitur.akses.layar

import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.ui.Modifier
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewmodel.compose.viewModel
import id.desainajadulu.core.data.akses.Pengguna
import id.desainajadulu.fitur.akses.KeadaanAkses
import id.desainajadulu.fitur.akses.PemintaBiometrik
import id.desainajadulu.fitur.akses.PengelolaAkses

/**
 * Gerbang aplikasi internal: menampilkan layar akses sesuai [PengelolaAkses.keadaan], dan [isi] hanya saat
 * akses terbuka. Saat sesi dicabut atau pengguna keluar, [isi] dilepas sehingga keadaan layarnya ikut hilang.
 */
@Composable
fun GerbangAkses(pengelola: PengelolaAkses, peminta: PemintaBiometrik, isi: @Composable (Pengguna) -> Unit) {
    val keadaan by pengelola.keadaan.collectAsStateWithLifecycle()
    val proses by pengelola.proses.collectAsStateWithLifecycle()
    val isian: IsianAksesViewModel = viewModel()
    LaunchedEffect(keadaan) { isian.sesuaikan(keadaan) }
    val aksiBukaKunci =
        remember(pengelola) {
            object : AksiBukaKunci {
                override fun bukaDenganPin(pin: String) = pengelola.bukaDenganPin(pin)

                override fun bukaDenganBiometrik() = pengelola.bukaDenganBiometrik()

                override fun lupaPin() = pengelola.keluar()

                override fun hapusGalat() = pengelola.hapusGalat()
            }
        }

    when (val k = keadaan) {
        KeadaanAkses.Memuat ->
            Surface(Modifier.fillMaxSize(), color = MaterialTheme.colorScheme.background) { Box(Modifier) }
        is KeadaanAkses.PerluMasuk -> LayarMasuk(k.alasan, proses, isian, pengelola::masuk)
        is KeadaanAkses.PerluDuaLangkah ->
            LayarDuaLangkah(proses, isian, pengelola::verifikasiDuaLangkah, pengelola::batalDuaLangkah)
        is KeadaanAkses.PerluBuatPin -> LayarBuatPin(proses, isian, pengelola::buatPin)
        is KeadaanAkses.TawarkanBiometrik -> LayarTawarBiometrik(proses, peminta, pengelola::aturBiometrik)
        is KeadaanAkses.Terkunci -> LayarBukaKunci(k, proses, isian, peminta, aksiBukaKunci)
        is KeadaanAkses.Terbuka -> isi(k.pengguna)
    }
}
