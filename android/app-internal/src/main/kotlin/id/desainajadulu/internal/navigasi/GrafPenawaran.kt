package id.desainajadulu.internal.navigasi

import androidx.compose.runtime.Composable
import androidx.compose.runtime.remember
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.res.stringResource
import androidx.navigation.NavGraphBuilder
import androidx.navigation.NavHostController
import androidx.navigation.compose.composable
import id.desainajadulu.core.data.PabrikRepositori
import id.desainajadulu.core.data.penawaran.PenyimpanDrafPreferensi
import id.desainajadulu.core.desain.komponen.VisualSnackbarDad
import id.desainajadulu.fitur.penawaran.R as RPenawaran
import id.desainajadulu.fitur.penawaran.layar.LayarInquiryBaru
import id.desainajadulu.fitur.penawaran.layar.LayarPenawaran
import id.desainajadulu.internal.AplikasiDadTim
import id.desainajadulu.internal.R

/** Peran yang boleh melihat penawaran; Manager hanya membaca, sama dengan matriks PNW di migrasi 0005. */
val PERAN_LIHAT_PENAWARAN = setOf(PeranInternal.OWNER, PeranInternal.MANAGER, PeranInternal.ADMIN)

/** Peran yang boleh membuat inquiry dan menyusun penawaran. */
val PERAN_KELOLA_PENAWARAN = setOf(PeranInternal.OWNER, PeranInternal.ADMIN)

@Composable
private fun pabrik(): PabrikRepositori? = (LocalContext.current.applicationContext as? AplikasiDadTim)?.pabrikRepositori

/**
 * Inquiry dan penawaran di menu Lainnya (TASK-039): inquiry baru → penyusun penawaran. Rute menolak peran tanpa
 * izin walau pintu masuknya sudah disembunyikan; server tetap pemeriksa akhir.
 */
fun NavGraphBuilder.layarPenawaran(
    pengendali: NavHostController,
    peran: PeranInternal?,
    tampilkanPesan: (VisualSnackbarDad) -> Unit
) {
    val bolehLihat = peran in PERAN_LIHAT_PENAWARAN
    val bolehKelola = peran in PERAN_KELOLA_PENAWARAN

    composable(Rute.INQUIRY_BARU) { entri ->
        val konteks = LocalContext.current
        val penyimpan = remember { PenyimpanDrafPreferensi(konteks) }
        val pesanDraf = stringResource(RPenawaran.string.inquiry_draf_disimpan)
        val p = pabrik()
        DijagaPeran(bolehKelola, R.string.akses_kelola_penawaran, judul = R.string.lainnya_inquiry_baru) {
            LayarInquiryBaru(
                onTutup = { drafDisimpan ->
                    if (entri.masihAktif()) {
                        pengendali.popBackStack()
                        if (drafDisimpan) tampilkanPesan(VisualSnackbarDad(pesanDraf))
                    }
                },
                onSelesai = { idInquiry ->
                    // Formulir inquiry diganti penyusun penawaran, jadi kembali membuka menu Lainnya.
                    pengendali.navigate(Rute.penawaranDariInquiry(idInquiry)) {
                        popUpTo(Rute.INQUIRY_BARU) { inclusive = true }
                    }
                },
                onTambahPelanggan = { if (entri.masihAktif()) pengendali.navigate(Rute.PELANGGAN_BARU) },
                repositori = p?.penawaran(),
                pelanggan = p?.pelanggan(),
                katalog = p?.katalog(),
                penyimpan = penyimpan
            )
        }
    }
    composable(Rute.PENAWARAN_DARI_INQUIRY) { entri ->
        val idInquiry = entri.arguments?.getString(Rute.ARG_ID).orEmpty()
        DijagaPeran(bolehKelola, R.string.akses_kelola_penawaran, judul = R.string.lainnya_penawaran) {
            LayarPenawaran(
                idPenawaran = null,
                idInquiry = idInquiry,
                bolehKelola = true,
                onKembali = { if (entri.masihAktif()) pengendali.popBackStack() },
                repositori = pabrik()?.penawaran()
            )
        }
    }
    composable(Rute.DETAIL_PENAWARAN) { entri ->
        val id = entri.arguments?.getString(Rute.ARG_ID).orEmpty()
        DijagaPeran(bolehLihat, R.string.akses_penawaran, judul = R.string.lainnya_penawaran) {
            LayarPenawaran(
                idPenawaran = id,
                idInquiry = null,
                bolehKelola = bolehKelola,
                onKembali = { if (entri.masihAktif()) pengendali.popBackStack() },
                repositori = pabrik()?.penawaran()
            )
        }
    }
}
