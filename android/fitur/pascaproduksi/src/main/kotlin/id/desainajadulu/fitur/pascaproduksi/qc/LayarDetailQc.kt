package id.desainajadulu.fitur.pascaproduksi.qc

import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.stringResource
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewmodel.compose.viewModel
import androidx.lifecycle.viewmodel.initializer
import androidx.lifecycle.viewmodel.viewModelFactory
import id.desainajadulu.core.data.qc.DetailQc
import id.desainajadulu.core.data.qc.FakeQcRepository
import id.desainajadulu.core.data.qc.KodeTindakanQc
import id.desainajadulu.core.data.qc.QcRepository
import id.desainajadulu.core.data.qc.StatusQc
import id.desainajadulu.core.desain.TokenDad
import id.desainajadulu.core.desain.komponen.BilahAtas
import id.desainajadulu.core.desain.komponen.KerangkaMemuat
import id.desainajadulu.core.desain.komponen.LayarGalat
import id.desainajadulu.core.desain.komponen.LayarKosong
import id.desainajadulu.core.desain.komponen.TombolUtama
import id.desainajadulu.core.kamera.LayarKamera
import id.desainajadulu.fitur.pascaproduksi.R
import id.desainajadulu.fitur.pascaproduksi.umum.KerangkaIsi
import id.desainajadulu.fitur.pascaproduksi.umum.Keterangan
import id.desainajadulu.fitur.pascaproduksi.umum.MuatUlangSaatKembali
import id.desainajadulu.fitur.pascaproduksi.umum.TampilkanPesan

const val TAG_RINCIAN_QC = "rincian_qc"
const val TAG_SIMPAN_QC = "simpan_qc"

/**
 * Rincian QC (TASK-057; Stitch layar 1): checklist per kelompok sesuai SOP dengan Sesuai atau Tidak sesuai dan
 * catatan, foto bukti (wajib untuk Jalur Proyek, dikirim langsung), lalu hasil Lulus, Perbaikan, atau Tolak.
 * **Simpan hasil QC** nonaktif dengan alasan sampai isian lengkap. Manager hanya melihat.
 *
 * [kamera] mengganti layar kamera CameraX, dipakai di tes.
 */
@Composable
fun LayarDetailQc(
    idQc: String,
    onKembali: () -> Unit,
    onPesan: (String, Boolean) -> Unit,
    repositori: QcRepository? = null,
    hanyaLihat: Boolean = false,
    kamera: @Composable (onFoto: (ByteArray) -> Unit, onTutup: () -> Unit) -> Unit = { onFoto, onTutup ->
        LayarKamera(stringResource(R.string.qc_kamera_judul), onFoto, onTutup)
    },
    model: DetailQcViewModel = viewModel(
        key = "qc-$idQc",
        factory = viewModelFactory { initializer { DetailQcViewModel(repositori ?: FakeQcRepository(), idQc) } }
    )
) {
    val keadaan by model.keadaan.collectAsStateWithLifecycle()
    MuatUlangSaatKembali(model::muat)
    TampilkanPesan(keadaan.pesan, onPesan, model::pesanTerbaca)
    var bukaKamera by rememberSaveable { mutableStateOf(false) }
    if (bukaKamera) {
        kamera({
            model.unggahFoto(it)
            bukaKamera = false
        }, { bukaKamera = false })
        return
    }
    Column(Modifier.fillMaxSize()) {
        BilahAtas(
            judul = keadaan.qc?.let { stringResource(R.string.qc_rincian_judul_spk, it.spk.nomor) }
                ?: stringResource(R.string.qc_rincian_judul),
            onKembali = onKembali
        )
        val q = keadaan.qc
        when {
            keadaan.memuat -> KerangkaMemuat(Modifier.padding(TokenDad.Jarak.j4))
            keadaan.tidakDitemukan -> LayarKosong(
                judul = stringResource(R.string.qc_tidak_ditemukan),
                keterangan = keadaan.pesanGalat.orEmpty()
            )
            q == null -> LayarGalat(
                keterangan = keadaan.pesanGalat ?: stringResource(R.string.pas_galat_rincian),
                onCobaLagi = model::muat
            )
            else -> IsiDetailQc(q, keadaan, hanyaLihat, model) { bukaKamera = true }
        }
    }
}

@Composable
private fun IsiDetailQc(
    q: DetailQc,
    keadaan: KeadaanDetailQc,
    hanyaLihat: Boolean,
    model: DetailQcViewModel,
    onAmbilFoto: () -> Unit
) {
    val simpan = q.tindakan(KodeTindakanQc.SIMPAN_HASIL)
    val bisaIsi = simpan != null && q.status == StatusQc.MENUNGGU
    val alasanIsian = alasanIsianQc(q, keadaan.isian)
    KerangkaIsi(
        demo = q.demo,
        tag = TAG_RINCIAN_QC,
        bawah = simpan?.let { t ->
            {
                TombolUtama(
                    teks = t.label,
                    onKlik = model::simpan,
                    modifier = Modifier.fillMaxWidth().testTag(TAG_SIMPAN_QC),
                    aktif = t.boleh && alasanIsian == null && keadaan.proses == null,
                    memuat = keadaan.proses == t.kode,
                    alasanNonaktif = t.alasanTidakBoleh ?: alasanIsian?.let { stringResource(it) }
                )
            }
        }
    ) {
        KepalaQc(q)
        BagianSpesifikasiQc(q)
        BagianChecklist(q, keadaan.isian, bisaIsi, model::nilaiButir, model::catatanButir)
        BagianFotoQc(q, keadaan.proses, onAmbilFoto)
        if (bisaIsi) {
            BagianHasilQc(
                q,
                keadaan.isian,
                AksiHasilQc(model::pilihHasil, model::ubahAlasan, model::pilihPenanggungJawab)
            )
        }
        BagianRiwayatQc(q)
        when {
            q.status == StatusQc.LULUS -> Keterangan(stringResource(R.string.qc_lulus_keterangan))
            hanyaLihat -> Keterangan(stringResource(R.string.pas_hanya_lihat))
        }
    }
}
