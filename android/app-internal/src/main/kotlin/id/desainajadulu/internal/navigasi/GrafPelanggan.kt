package id.desainajadulu.internal.navigasi

import androidx.compose.runtime.Composable
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.res.stringResource
import androidx.lifecycle.Lifecycle
import androidx.navigation.NavBackStackEntry
import androidx.navigation.NavGraphBuilder
import androidx.navigation.NavHostController
import androidx.navigation.compose.composable
import id.desainajadulu.core.data.pelanggan.PelangganRepository
import id.desainajadulu.core.desain.komponen.VisualSnackbarDad
import id.desainajadulu.fitur.pelanggan.R as RPelanggan
import id.desainajadulu.fitur.pelanggan.layar.LayarDaftarPelanggan
import id.desainajadulu.fitur.pelanggan.layar.LayarDetailPelanggan
import id.desainajadulu.fitur.pelanggan.layar.LayarFormulirPelanggan
import id.desainajadulu.internal.AplikasiDadTim
import id.desainajadulu.internal.R
import id.desainajadulu.internal.layar.LayarSegera

/** Peran yang boleh melihat pelanggan; Manager hanya melihat (keputusan N33), sama dengan matriks PLG di server. */
val PERAN_LIHAT_PELANGGAN = setOf(PeranInternal.OWNER, PeranInternal.MANAGER, PeranInternal.ADMIN)

/** Peran yang boleh menambah dan mengubah pelanggan. */
val PERAN_KELOLA_PELANGGAN = setOf(PeranInternal.OWNER, PeranInternal.ADMIN)

/**
 * Aksi navigasi hanya dijalankan bila layar ini masih teratas dan aktif. Tanpa penjaga ini,
 * ketukan ganda selama animasi transisi bisa menutup dua layar sekaligus (aturan 3.1 butir 1).
 */
internal fun NavBackStackEntry.masihAktif(): Boolean = lifecycle.currentState == Lifecycle.State.RESUMED

@Composable
private fun repositoriPelanggan(): PelangganRepository? =
    (LocalContext.current.applicationContext as? AplikasiDadTim)?.pabrikRepositori?.pelanggan()

/**
 * Layar pelanggan di menu Lainnya (TASK-025b): daftar → detail → ubah, dan daftar → tambah → detail.
 * Rute menolak peran tanpa izin walau pintu masuknya sudah disembunyikan; server tetap pemeriksa akhir.
 */
fun NavGraphBuilder.layarPelanggan(
    pengendali: NavHostController,
    peran: PeranInternal?,
    tampilkanPesan: (VisualSnackbarDad) -> Unit
) {
    val bolehLihat = peran in PERAN_LIHAT_PELANGGAN
    val bolehKelola = peran in PERAN_KELOLA_PELANGGAN

    composable(Rute.DAFTAR_PELANGGAN) { entri ->
        DijagaPeran(bolehLihat, R.string.akses_pelanggan) {
            LayarDaftarPelanggan(
                bolehKelola = bolehKelola,
                onKembali = { if (entri.masihAktif()) pengendali.popBackStack() },
                onBukaPelanggan = { if (entri.masihAktif()) pengendali.navigate(Rute.detailPelanggan(it)) },
                onTambah = { if (entri.masihAktif()) pengendali.navigate(Rute.PELANGGAN_BARU) },
                repositori = repositoriPelanggan()
            )
        }
    }
    composable(Rute.DETAIL_PELANGGAN) { entri ->
        val id = entri.arguments?.getString(Rute.ARG_ID).orEmpty()
        DijagaPeran(bolehLihat, R.string.akses_pelanggan) {
            LayarDetailPelanggan(
                id = id,
                bolehKelola = bolehKelola,
                onKembali = { if (entri.masihAktif()) pengendali.popBackStack() },
                onUbah = { if (entri.masihAktif()) pengendali.navigate(Rute.ubahPelanggan(id)) },
                onPesan = { tampilkanPesan(VisualSnackbarDad(it)) },
                repositori = repositoriPelanggan()
            )
        }
    }
    formulirPelanggan(pengendali, bolehKelola, tampilkanPesan)
}

/** Formulir tambah dan ubah pelanggan; hanya Owner dan Admin. */
private fun NavGraphBuilder.formulirPelanggan(
    pengendali: NavHostController,
    bolehKelola: Boolean,
    tampilkanPesan: (VisualSnackbarDad) -> Unit
) {
    composable(Rute.PELANGGAN_BARU) { entri ->
        val pesanTersimpan = stringResource(RPelanggan.string.pelanggan_tersimpan)
        DijagaPeran(bolehKelola, R.string.akses_kelola_pelanggan) {
            LayarFormulirPelanggan(
                id = null,
                onKeluar = { if (entri.masihAktif()) pengendali.popBackStack() },
                onTersimpan = { idBaru ->
                    // Formulir diganti detail pelanggan baru, jadi tombol kembali membuka daftar.
                    pengendali.navigate(Rute.detailPelanggan(idBaru)) {
                        popUpTo(Rute.PELANGGAN_BARU) { inclusive = true }
                    }
                    tampilkanPesan(VisualSnackbarDad(pesanTersimpan, berhasil = true))
                },
                onBukaPelanggan = { if (entri.masihAktif()) pengendali.navigate(Rute.detailPelanggan(it)) },
                repositori = repositoriPelanggan(),
                onAdaPerubahan = { entri.savedStateHandle[KUNCI_ADA_PERUBAHAN] = it }
            )
        }
    }
    composable(Rute.UBAH_PELANGGAN) { entri ->
        val id = entri.arguments?.getString(Rute.ARG_ID).orEmpty()
        val pesanTersimpan = stringResource(RPelanggan.string.pelanggan_perubahan_tersimpan)
        DijagaPeran(bolehKelola, R.string.akses_kelola_pelanggan) {
            LayarFormulirPelanggan(
                id = id,
                onKeluar = { if (entri.masihAktif()) pengendali.popBackStack() },
                onTersimpan = {
                    if (entri.masihAktif()) {
                        pengendali.popBackStack()
                        tampilkanPesan(VisualSnackbarDad(pesanTersimpan, berhasil = true))
                    }
                },
                onBukaPelanggan = { if (entri.masihAktif()) pengendali.navigate(Rute.detailPelanggan(it)) },
                repositori = repositoriPelanggan(),
                onAdaPerubahan = { entri.savedStateHandle[KUNCI_ADA_PERUBAHAN] = it }
            )
        }
    }
}

/** Rute menolak peran tanpa izin walau pintu masuknya sudah disembunyikan; server tetap pemeriksa akhir. */
@Composable
internal fun DijagaPeran(
    boleh: Boolean,
    alasan: Int,
    judul: Int = R.string.lainnya_pelanggan,
    isi: @Composable () -> Unit
) {
    if (boleh) isi() else LayarSegera(stringResource(judul), stringResource(alasan))
}
