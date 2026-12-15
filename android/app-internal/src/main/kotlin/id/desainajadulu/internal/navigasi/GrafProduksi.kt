package id.desainajadulu.internal.navigasi

import androidx.compose.runtime.Composable
import androidx.compose.runtime.remember
import androidx.compose.ui.platform.LocalContext
import androidx.navigation.NavBackStackEntry
import androidx.navigation.NavGraphBuilder
import androidx.navigation.NavHostController
import androidx.navigation.compose.composable
import androidx.navigation.compose.navigation
import id.desainajadulu.core.data.akses.Pengguna
import id.desainajadulu.core.data.desain.DesainRepository
import id.desainajadulu.core.data.pembayaran.JadwalUnggahBukti
import id.desainajadulu.core.data.qc.QcRepository
import id.desainajadulu.core.data.serahterima.SerahTerimaRepository
import id.desainajadulu.core.data.spk.SpkRepository
import id.desainajadulu.core.desain.komponen.VisualSnackbarDad
import id.desainajadulu.fitur.desain.layar.LayarAntreanDesain
import id.desainajadulu.fitur.desain.layar.LayarDetailDesain
import id.desainajadulu.fitur.desain.layar.LayarSiapCetak
import id.desainajadulu.fitur.pascaproduksi.qc.LayarAntreanQc
import id.desainajadulu.fitur.pascaproduksi.qc.LayarDetailQc
import id.desainajadulu.fitur.pascaproduksi.serahterima.LayarAntreanSerahTerima
import id.desainajadulu.fitur.pascaproduksi.serahterima.LayarDetailSerahTerima
import id.desainajadulu.fitur.produksi.layar.AntreanFotoProgres
import id.desainajadulu.fitur.pascaproduksi.qc.LayarAntreanQc
import id.desainajadulu.fitur.pascaproduksi.qc.LayarDetailQc
import id.desainajadulu.fitur.pascaproduksi.serahterima.LayarAntreanSerahTerima
import id.desainajadulu.fitur.pascaproduksi.serahterima.LayarDetailSerahTerima
import id.desainajadulu.fitur.produksi.layar.AntreanFotoProgresBukti
import id.desainajadulu.fitur.produksi.layar.LayarAntreanSpk
import id.desainajadulu.fitur.produksi.layar.LayarDetailSpk
import id.desainajadulu.internal.AplikasiDadTim
import id.desainajadulu.internal.R
import id.desainajadulu.internal.layar.LayarProduksi

/** Peran yang boleh melihat pekerjaan desain, sama dengan hak DSN LIHAT di server (migrasi 0005). */
val PERAN_LIHAT_DESAIN =
    setOf(PeranInternal.OWNER, PeranInternal.MANAGER, PeranInternal.ADMIN, PeranInternal.DESAINER)

/** Peran yang boleh mengunggah draf dan menandai siap cetak, sama dengan hak DSN KELOLA di server. */
val PERAN_KELOLA_DESAIN = setOf(PeranInternal.OWNER, PeranInternal.DESAINER)

/** Peran yang boleh melihat SPK, sama dengan hak SPK LIHAT di kontrak (N64). Manager hanya melihat. */
val PERAN_LIHAT_SPK = setOf(
    PeranInternal.OWNER,
    PeranInternal.MANAGER,
    PeranInternal.ADMIN,
    PeranInternal.DESAINER,
    PeranInternal.KEPALA_PRODUKSI,
    PeranInternal.PRODUKSI
)

/** Peran yang boleh mengubah tahap, mencatat kendala, dan mengunggah foto progres SPK. */
val PERAN_KELOLA_SPK = PERAN_LIHAT_SPK - PeranInternal.MANAGER

/**
 * Peran yang boleh melihat QC dan serah terima (N66): Owner, Manager, Admin, Kepala produksi. Manager hanya melihat;
 * Kepala produksi hanya Jalur Proyek (disaring server).
 */
val PERAN_LIHAT_PASCAPRODUKSI = setOf(
    PeranInternal.OWNER,
    PeranInternal.MANAGER,
    PeranInternal.ADMIN,
    PeranInternal.KEPALA_PRODUKSI
)

/** Peran yang boleh mencatat hasil QC dan serah terima. */
val PERAN_KELOLA_PASCAPRODUKSI = PERAN_LIHAT_PASCAPRODUKSI - PeranInternal.MANAGER

@Composable
private fun repositoriQc(peran: PeranInternal?): QcRepository? {
    val aplikasi = LocalContext.current.applicationContext as? AplikasiDadTim
    return remember(aplikasi, peran) { aplikasi?.pabrikRepositori?.qc(peran?.name) }
}

@Composable
private fun repositoriSerahTerima(peran: PeranInternal?): SerahTerimaRepository? {
    val aplikasi = LocalContext.current.applicationContext as? AplikasiDadTim
    return remember(aplikasi, peran) { aplikasi?.pabrikRepositori?.serahTerima(peran?.name) }
}

@Composable
private fun repositoriSpk(peran: PeranInternal?): SpkRepository? {
    val aplikasi = LocalContext.current.applicationContext as? AplikasiDadTim
    return remember(aplikasi, peran) { aplikasi?.pabrikRepositori?.spk(peran?.name) }
}

@Composable
private fun antreanFotoProgres(): AntreanFotoProgres? {
    val aplikasi = LocalContext.current.applicationContext as? AplikasiDadTim
    return remember(aplikasi) {
        aplikasi?.let { AntreanFotoProgresBukti(it.antreanBukti) { JadwalUnggahBukti.jadwalkan(it) } }
    }
}

@Composable
private fun repositoriDesain(peran: PeranInternal?): DesainRepository? {
    val aplikasi = LocalContext.current.applicationContext as? AplikasiDadTim
    return remember(aplikasi, peran) { aplikasi?.pabrikRepositori?.desain(peran?.name) }
}

private fun NavBackStackEntry.arg(nama: String): String = arguments?.getString(nama).orEmpty()

/**
 * Menu Produksi: pusat produksi → antrean desain (TASK-055), antrean SPK (TASK-056), QC dan serah terima
 * (TASK-057), dan antrean pesanan kasir (TASK-116). Rute menolak peran
 * tanpa hak walau pintunya disembunyikan; server tetap pemeriksa akhir.
 */
fun NavGraphBuilder.grafProduksi(
    pengendali: NavHostController,
    pengguna: Pengguna,
    peran: PeranInternal?,
    tampilkanPesan: (VisualSnackbarDad) -> Unit
) = navigation(startDestination = Rute.PRODUKSI, route = Rute.GRAF_PRODUKSI) {
    val bolehDesain = peran in PERAN_LIHAT_DESAIN
    val bolehAntrean = peran in PERAN_ANTREAN_KASIR
    val bolehSpk = peran in PERAN_LIHAT_SPK
    val bolehPasca = peran in PERAN_LIHAT_PASCAPRODUKSI
    val onPesan: (String, Boolean) -> Unit = { teks, berhasil ->
        tampilkanPesan(VisualSnackbarDad(teks, berhasil = berhasil))
    }
    composable(Rute.PRODUKSI) { entri ->
        val buka: (String) -> Unit = { rute -> if (entri.masihAktif()) pengendali.navigate(rute) }
        LayarProduksi(
            onBukaDesain = if (bolehDesain) ({ buka(Rute.ANTREAN_DESAIN) }) else null,
            onBukaSpk = if (bolehSpk) ({ buka(Rute.ANTREAN_SPK) }) else null,
            onBukaAntreanKasir = if (bolehAntrean) ({ buka(Rute.ANTREAN_PRODUKSI_KASIR) }) else null,
            onBukaQc = if (bolehPasca) ({ buka(Rute.ANTREAN_QC) }) else null,
            onBukaSerahTerima = if (bolehPasca) ({ buka(Rute.ANTREAN_SERAH_TERIMA) }) else null
        )
    }
    composable(Rute.ANTREAN_PRODUKSI_KASIR) { entri ->
        DijagaPeran(bolehAntrean, R.string.akses_antrean, R.string.menu_produksi) {
            RuteAntrean(pengguna, { tampilkanPesan(VisualSnackbarDad(it)) }) {
                if (entri.masihAktif()) pengendali.popBackStack()
            }
        }
    }
    composable(Rute.ANTREAN_DESAIN) { entri ->
        DijagaPeran(bolehDesain, R.string.akses_desain, R.string.menu_produksi) {
            LayarAntreanDesain(
                onBukaDesain = { if (entri.masihAktif()) pengendali.navigate(RuteDesain.rincian(it)) },
                onKembali = { if (entri.masihAktif()) pengendali.popBackStack() },
                repositori = repositoriDesain(peran),
                hanyaSayaAwal = peran == PeranInternal.DESAINER
            )
        }
    }
    composable(Rute.DETAIL_DESAIN) { entri ->
        DijagaPeran(bolehDesain, R.string.akses_desain, R.string.menu_produksi) {
            LayarDetailDesain(
                idDesain = entri.arg(Rute.ARG_ID_DESAIN),
                onKembali = { if (entri.masihAktif()) pengendali.popBackStack() },
                onBukaSiapCetak = { if (entri.masihAktif()) pengendali.navigate(RuteDesain.siapCetak(it)) },
                onPesan = onPesan,
                repositori = repositoriDesain(peran),
                hanyaLihat = peran !in PERAN_KELOLA_DESAIN
            )
        }
    }
    composable(Rute.SIAP_CETAK_DESAIN) { entri ->
        DijagaPeran(peran in PERAN_KELOLA_DESAIN, R.string.akses_desain, R.string.menu_produksi) {
            val kembali = { if (entri.masihAktif()) pengendali.popBackStack() }
            LayarSiapCetak(
                idDesain = entri.arg(Rute.ARG_ID_DESAIN),
                onKembali = { kembali() },
                onSelesai = { kembali() },
                onPesan = onPesan,
                repositori = repositoriDesain(peran)
            )
        }
    }
    ruteSpk(pengendali, peran, bolehSpk, onPesan)
    rutePascaproduksi(pengendali, peran, bolehPasca, onPesan)
}

private fun NavGraphBuilder.rutePascaproduksi(
    pengendali: NavHostController,
    peran: PeranInternal?,
    boleh: Boolean,
    onPesan: (String, Boolean) -> Unit
) {
    val hanyaLihat = peran !in PERAN_KELOLA_PASCAPRODUKSI
    composable(Rute.ANTREAN_QC) { entri ->
        DijagaPeran(boleh, R.string.akses_qc, R.string.menu_produksi) {
            LayarAntreanQc(
                onBukaQc = { if (entri.masihAktif()) pengendali.navigate(RutePascaproduksi.qc(it)) },
                onKembali = { if (entri.masihAktif()) pengendali.popBackStack() },
                repositori = repositoriQc(peran)
            )
        }
    }
    composable(Rute.DETAIL_QC) { entri ->
        DijagaPeran(boleh, R.string.akses_qc, R.string.menu_produksi) {
            LayarDetailQc(
                idQc = entri.arg(Rute.ARG_ID_QC),
                onKembali = { if (entri.masihAktif()) pengendali.popBackStack() },
                onPesan = onPesan,
                repositori = repositoriQc(peran),
                hanyaLihat = hanyaLihat
            )
        }
    }
    composable(Rute.ANTREAN_SERAH_TERIMA) { entri ->
        DijagaPeran(boleh, R.string.akses_serah_terima, R.string.menu_produksi) {
            LayarAntreanSerahTerima(
                onBuka = { if (entri.masihAktif()) pengendali.navigate(RutePascaproduksi.serahTerima(it)) },
                onKembali = { if (entri.masihAktif()) pengendali.popBackStack() },
                repositori = repositoriSerahTerima(peran)
            )
        }
    }
    composable(Rute.DETAIL_SERAH_TERIMA) { entri ->
        DijagaPeran(boleh, R.string.akses_serah_terima, R.string.menu_produksi) {
            LayarDetailSerahTerima(
                idSerahTerima = entri.arg(Rute.ARG_ID_SERAH_TERIMA),
                onKembali = { if (entri.masihAktif()) pengendali.popBackStack() },
                onPesan = onPesan,
                repositori = repositoriSerahTerima(peran),
                hanyaLihat = hanyaLihat
            )
        }
    }
}

private fun NavGraphBuilder.ruteSpk(
    pengendali: NavHostController,
    peran: PeranInternal?,
    bolehSpk: Boolean,
    onPesan: (String, Boolean) -> Unit
) {
    composable(Rute.ANTREAN_SPK) { entri ->
        DijagaPeran(bolehSpk, R.string.akses_spk, R.string.menu_produksi) {
            LayarAntreanSpk(
                onBukaSpk = { if (entri.masihAktif()) pengendali.navigate(RuteSpk.rincian(it)) },
                onKembali = { if (entri.masihAktif()) pengendali.popBackStack() },
                repositori = repositoriSpk(peran),
                antreanFoto = antreanFotoProgres(),
                hanyaSayaAwal = peran == PeranInternal.PRODUKSI
            )
        }
    }
    composable(Rute.DETAIL_SPK) { entri ->
        DijagaPeran(bolehSpk, R.string.akses_spk, R.string.menu_produksi) {
            LayarDetailSpk(
                idSpk = entri.arg(Rute.ARG_ID_SPK),
                onKembali = { if (entri.masihAktif()) pengendali.popBackStack() },
                onPesan = onPesan,
                repositori = repositoriSpk(peran),
                antreanFoto = antreanFotoProgres(),
                hanyaLihat = peran !in PERAN_KELOLA_SPK
            )
        }
    }
}
