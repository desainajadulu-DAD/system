package id.desainajadulu.internal.navigasi

import android.content.Context
import androidx.compose.runtime.Composable
import androidx.compose.runtime.remember
import androidx.compose.ui.platform.LocalContext
import androidx.navigation.NavBackStackEntry
import androidx.navigation.NavGraphBuilder
import androidx.navigation.NavHostController
import androidx.navigation.compose.composable
import id.desainajadulu.core.data.pembayaran.JadwalUnggahBukti
import id.desainajadulu.core.data.pembayaran.PembayaranRepository
import id.desainajadulu.core.desain.komponen.VisualSnackbarDad
import id.desainajadulu.fitur.pembayaran.R as RBayar
import id.desainajadulu.fitur.pembayaran.layar.HasilCatat
import id.desainajadulu.fitur.pembayaran.layar.LayarAjukanRefund
import id.desainajadulu.fitur.pembayaran.layar.LayarAntreanVerifikasi
import id.desainajadulu.fitur.pembayaran.layar.LayarCatatPembayaran
import id.desainajadulu.fitur.pembayaran.layar.LayarDetailPembayaran
import id.desainajadulu.fitur.pembayaran.layar.LayarDetailRefund
import id.desainajadulu.fitur.pembayaran.layar.LayarKeuanganPesanan
import id.desainajadulu.fitur.pembayaran.layar.PembacaFotoAndroid
import id.desainajadulu.fitur.pembayaran.layar.UnggahBukti
import id.desainajadulu.internal.AplikasiDadTim
import id.desainajadulu.internal.R

/** Peran yang boleh melihat dan mencatat pembayaran, sama dengan hak BYR LIHAT dan KELOLA di server. */
val PERAN_LIHAT_PEMBAYARAN = setOf(PeranInternal.OWNER, PeranInternal.MANAGER, PeranInternal.ADMIN)

/** Peran yang boleh memverifikasi pembayaran, sama dengan hak BYR SETUJUI di server. */
val PERAN_VERIFIKASI_PEMBAYARAN = setOf(PeranInternal.OWNER, PeranInternal.MANAGER)

@Composable
private fun repositoriPembayaran(peran: PeranInternal?): PembayaranRepository? {
    val aplikasi = LocalContext.current.applicationContext as? AplikasiDadTim
    return remember(aplikasi, peran) { aplikasi?.pabrikRepositori?.pembayaran(peran?.name) }
}

@Composable
private fun unggahBukti(): UnggahBukti? {
    val konteks = LocalContext.current.applicationContext
    val aplikasi = konteks as? AplikasiDadTim
    return remember(aplikasi) {
        aplikasi?.let { UnggahBukti(it.antreanBukti, PembacaFotoAndroid(it)) { JadwalUnggahBukti.jadwalkan(it) } }
    }
}

private fun NavBackStackEntry.arg(nama: String): String = arguments?.getString(nama).orEmpty()

/**
 * Layar pembayaran di graf Pesanan (TASK-041): ringkasan → catat, ajukan refund, rincian pembayaran, rincian refund.
 * Rute menolak peran tanpa hak BYR walau pintu masuknya disembunyikan; server tetap pemeriksa akhir.
 */
fun NavGraphBuilder.layarPembayaranPesanan(
    pengendali: NavHostController,
    peran: PeranInternal?,
    tampilkanPesan: (VisualSnackbarDad) -> Unit
) {
    val boleh = peran in PERAN_LIHAT_PEMBAYARAN
    val onPesan: (
        String,
        Boolean
    ) -> Unit = { teks, berhasil -> tampilkanPesan(VisualSnackbarDad(teks, berhasil = berhasil)) }
    layarKeuangan(pengendali, peran, boleh)
    layarCatat(pengendali, peran, boleh, tampilkanPesan, onPesan)
    layarAjukanRefund(pengendali, peran, boleh, tampilkanPesan, onPesan)
    composable(Rute.DETAIL_PEMBAYARAN) { entri ->
        DijagaPeran(boleh, R.string.akses_pembayaran, judul = R.string.menu_pesanan) {
            LayarDetailPembayaran(
                idPembayaran = entri.arg(Rute.ARG_ID_PEMBAYARAN),
                onKembali = { if (entri.masihAktif()) pengendali.popBackStack() },
                onPesan = onPesan,
                repositori = repositoriPembayaran(peran),
                unggah = unggahBukti()
            )
        }
    }
    composable(Rute.DETAIL_REFUND) { entri ->
        DijagaPeran(boleh, R.string.akses_pembayaran, judul = R.string.menu_pesanan) {
            LayarDetailRefund(
                idRefund = entri.arg(Rute.ARG_ID_REFUND),
                onKembali = { if (entri.masihAktif()) pengendali.popBackStack() },
                onPesan = onPesan,
                repositori = repositoriPembayaran(peran),
                unggah = unggahBukti()
            )
        }
    }
}

private fun NavGraphBuilder.layarKeuangan(pengendali: NavHostController, peran: PeranInternal?, boleh: Boolean) {
    composable(Rute.KEUANGAN_PESANAN) { entri ->
        val id = entri.arg(Rute.ARG_ID_PESANAN)
        val buka: (String) -> Unit = { rute -> if (entri.masihAktif()) pengendali.navigate(rute) }
        DijagaPeran(boleh, R.string.akses_pembayaran, judul = R.string.menu_pesanan) {
            LayarKeuanganPesanan(
                idPesanan = id,
                onKembali = { if (entri.masihAktif()) pengendali.popBackStack() },
                onCatat = { buka(RutePembayaran.catat(id)) },
                onAjukanRefund = { buka(RutePembayaran.ajukanRefund(id)) },
                onBukaPembayaran = { buka(RutePembayaran.rincian(it)) },
                onBukaRefund = { buka(RutePembayaran.rincianRefund(it)) },
                repositori = repositoriPembayaran(peran),
                unggah = unggahBukti()
            )
        }
    }
}

private fun NavGraphBuilder.layarCatat(
    pengendali: NavHostController,
    peran: PeranInternal?,
    boleh: Boolean,
    tampilkanPesan: (VisualSnackbarDad) -> Unit,
    onPesan: (String, Boolean) -> Unit
) {
    composable(Rute.CATAT_PEMBAYARAN) { entri ->
        val konteks = LocalContext.current
        DijagaPeran(boleh, R.string.akses_pembayaran, judul = R.string.menu_pesanan) {
            LayarCatatPembayaran(
                idPesanan = entri.arg(Rute.ARG_ID_PESANAN),
                onKeluar = { if (entri.masihAktif()) pengendali.popBackStack() },
                onSelesai = { hasil ->
                    if (entri.masihAktif()) {
                        tampilkanPesan(VisualSnackbarDad(teksTercatat(konteks, hasil), berhasil = hasil.fotoGagal == 0))
                        pengendali.popBackStack()
                    }
                },
                onPesan = onPesan,
                onAdaPerubahan = { entri.savedStateHandle[KUNCI_ADA_PERUBAHAN] = it },
                repositori = repositoriPembayaran(peran),
                unggah = unggahBukti()
            )
        }
    }
}

private fun NavGraphBuilder.layarAjukanRefund(
    pengendali: NavHostController,
    peran: PeranInternal?,
    boleh: Boolean,
    tampilkanPesan: (VisualSnackbarDad) -> Unit,
    onPesan: (String, Boolean) -> Unit
) {
    composable(Rute.AJUKAN_REFUND) { entri ->
        val konteks = LocalContext.current
        DijagaPeran(boleh, R.string.akses_pembayaran, judul = R.string.menu_pesanan) {
            LayarAjukanRefund(
                idPesanan = entri.arg(Rute.ARG_ID_PESANAN),
                onKeluar = { if (entri.masihAktif()) pengendali.popBackStack() },
                onSelesai = {
                    if (entri.masihAktif()) {
                        tampilkanPesan(
                            VisualSnackbarDad(konteks.getString(RBayar.string.refund_terkirim), berhasil = true)
                        )
                        pengendali.popBackStack()
                    }
                },
                onPesan = onPesan,
                onAdaPerubahan = { entri.savedStateHandle[KUNCI_ADA_PERUBAHAN] = it },
                repositori = repositoriPembayaran(peran)
            )
        }
    }
}

private fun teksTercatat(konteks: Context, hasil: HasilCatat): String = if (hasil.fotoGagal == 0) {
    konteks.getString(RBayar.string.bayar_tercatat)
} else {
    konteks.getString(RBayar.string.bayar_tercatat_foto_gagal, hasil.fotoGagal)
}

/** Antrean verifikasi pembayaran di menu Lainnya untuk Owner dan Manager (TASK-041, BYR-05). */
fun NavGraphBuilder.layarVerifikasiPembayaran(
    pengendali: NavHostController,
    peran: PeranInternal?,
    tampilkanPesan: (VisualSnackbarDad) -> Unit
) {
    val boleh = peran in PERAN_VERIFIKASI_PEMBAYARAN
    composable(Rute.ANTREAN_VERIFIKASI) { entri ->
        DijagaPeran(boleh, R.string.akses_verifikasi_pembayaran, judul = R.string.lainnya_verifikasi_pembayaran) {
            LayarAntreanVerifikasi(
                onBukaPembayaran = { if (entri.masihAktif()) pengendali.navigate(RutePembayaran.verifikasi(it)) },
                onKembali = { if (entri.masihAktif()) pengendali.popBackStack() },
                repositori = repositoriPembayaran(peran)
            )
        }
    }
    composable(Rute.VERIFIKASI_PEMBAYARAN) { entri ->
        DijagaPeran(boleh, R.string.akses_verifikasi_pembayaran, judul = R.string.lainnya_verifikasi_pembayaran) {
            LayarDetailPembayaran(
                idPembayaran = entri.arg(Rute.ARG_ID_PEMBAYARAN),
                onKembali = { if (entri.masihAktif()) pengendali.popBackStack() },
                onPesan = { teks, berhasil -> tampilkanPesan(VisualSnackbarDad(teks, berhasil = berhasil)) },
                repositori = repositoriPembayaran(peran),
                unggah = unggahBukti()
            )
        }
    }
}
