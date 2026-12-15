package id.desainajadulu.fitur.produksi.layar

import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.text.input.rememberTextFieldState
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.stringResource
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewmodel.compose.viewModel
import androidx.lifecycle.viewmodel.initializer
import androidx.lifecycle.viewmodel.viewModelFactory
import id.desainajadulu.core.data.spk.DetailSpk
import id.desainajadulu.core.data.spk.FakeSpkRepository
import id.desainajadulu.core.data.spk.KodeTindakanSpk
import id.desainajadulu.core.data.spk.PANJANG_MAKS_ALASAN_SPK
import id.desainajadulu.core.data.spk.PANJANG_MIN_ALASAN_SPK
import id.desainajadulu.core.data.spk.SpkRepository
import id.desainajadulu.core.data.spk.StatusSpk
import id.desainajadulu.core.desain.TokenDad
import id.desainajadulu.core.desain.komponen.BilahAtas
import id.desainajadulu.core.desain.komponen.KerangkaMemuat
import id.desainajadulu.core.desain.komponen.KolomTeks
import id.desainajadulu.core.desain.komponen.LayarGalat
import id.desainajadulu.core.desain.komponen.LayarKosong
import id.desainajadulu.core.desain.komponen.TombolKedua
import id.desainajadulu.core.desain.komponen.TombolTeks
import id.desainajadulu.core.desain.komponen.TombolUtama
import id.desainajadulu.core.kamera.LayarKamera
import id.desainajadulu.fitur.produksi.R

const val TAG_RINCIAN_SPK = "rincian_spk"
const val TAG_KIRIM_DIALOG = "kirim_dialog_spk"

/** Dialog isian di rincian SPK. */
private enum class DialogSpk { KENDALA, KLARIFIKASI }

/**
 * Rincian SPK (TASK-056; Stitch layar 2 dan 3): lokasi proyek dengan **Buka di Google Maps**, salinan spesifikasi,
 * file final, tahap kerja berurutan, foto progres lewat antrean unggah, kendala, dan **Hentikan dan minta
 * klarifikasi**. Tombol hanya dari daftar `tindakan` server; Manager hanya melihat.
 *
 * [kamera] mengganti layar kamera CameraX, dipakai di tes.
 */
@Composable
fun LayarDetailSpk(
    idSpk: String,
    onKembali: () -> Unit,
    onPesan: (String, Boolean) -> Unit,
    repositori: SpkRepository? = null,
    antreanFoto: AntreanFotoProgres? = null,
    hanyaLihat: Boolean = false,
    kamera: @Composable (onFoto: (ByteArray) -> Unit, onTutup: () -> Unit) -> Unit = { onFoto, onTutup ->
        LayarKamera(stringResource(R.string.prd_kamera_judul), onFoto, onTutup)
    },
    model: DetailSpkViewModel = viewModel(
        key = "spk-$idSpk",
        factory = viewModelFactory {
            initializer { DetailSpkViewModel(repositori ?: FakeSpkRepository(), idSpk, antreanFoto) }
        }
    )
) {
    val keadaan by model.keadaan.collectAsStateWithLifecycle()
    MuatUlangSaatKembali(model::muat)
    TampilkanPesan(keadaan.pesan, onPesan, model::pesanTerbaca)
    var dialog by rememberSaveable { mutableStateOf<DialogSpk?>(null) }
    var bukaKamera by rememberSaveable { mutableStateOf(false) }
    if (bukaKamera) {
        kamera({
            model.titipFoto(it)
            bukaKamera = false
        }, { bukaKamera = false })
        return
    }
    Column(Modifier.fillMaxSize()) {
        BilahAtas(
            judul = keadaan.spk?.nomor ?: stringResource(R.string.prd_rincian_judul),
            onKembali = onKembali
        )
        val s = keadaan.spk
        when {
            keadaan.memuat -> KerangkaMemuat(Modifier.padding(TokenDad.Jarak.j4))
            keadaan.tidakDitemukan -> LayarKosong(
                judul = stringResource(R.string.prd_tidak_ditemukan),
                keterangan = keadaan.pesanGalat.orEmpty()
            )
            s == null -> LayarGalat(
                keterangan = keadaan.pesanGalat ?: stringResource(R.string.prd_galat_rincian),
                onCobaLagi = model::muat
            )
            else -> IsiDetailSpk(
                s = s,
                keadaan = keadaan,
                hanyaLihat = hanyaLihat,
                aksi = AksiDetailSpk(
                    onPerbaruiTahap = model::perbaruiTahap,
                    onAmbilFoto = { bukaKamera = true },
                    onCatatKendala = { dialog = DialogSpk.KENDALA },
                    onHentikan = { dialog = DialogSpk.KLARIFIKASI },
                    onJawab = { jawaban, selesai -> model.jawabKlarifikasi(jawaban, selesai) },
                    onPesan = onPesan
                )
            )
        }
    }
    DialogDetailSpk(dialog, keadaan, model) { dialog = null }
}

@Composable
private fun DialogDetailSpk(
    dialog: DialogSpk?,
    keadaan: KeadaanDetailSpk,
    model: DetailSpkViewModel,
    onTutup: () -> Unit
) {
    when (dialog) {
        DialogSpk.KENDALA -> DialogIsian(
            judul = stringResource(R.string.prd_catat_kendala),
            keterangan = null,
            label = stringResource(R.string.prd_kendala_label),
            tombol = stringResource(R.string.prd_simpan_kendala),
            memuat = keadaan.proses == KodeTindakanSpk.CATAT_KENDALA,
            onKirim = { model.catatKendala(it, onTutup) },
            onTutup = onTutup
        )
        DialogSpk.KLARIFIKASI -> DialogIsian(
            judul = stringResource(R.string.prd_hentikan_judul),
            keterangan = stringResource(R.string.prd_hentikan_keterangan),
            label = stringResource(R.string.prd_alasan_label),
            tombol = stringResource(R.string.prd_kirim_klarifikasi),
            memuat = keadaan.proses == KodeTindakanSpk.MINTA_KLARIFIKASI,
            onKirim = { model.mintaKlarifikasi(it, onTutup) },
            onTutup = onTutup
        )
        null -> Unit
    }
}

/** Kumpulan aksi rincian, agar fungsi isi tidak berparameter panjang. */
internal class AksiDetailSpk(
    val onPerbaruiTahap: () -> Unit,
    val onAmbilFoto: () -> Unit,
    val onCatatKendala: () -> Unit,
    val onHentikan: () -> Unit,
    val onJawab: (String, () -> Unit) -> Unit,
    val onPesan: (String, Boolean) -> Unit
)

@Composable
private fun IsiDetailSpk(s: DetailSpk, keadaan: KeadaanDetailSpk, hanyaLihat: Boolean, aksi: AksiDetailSpk) {
    val hentikan = s.tindakan(KodeTindakanSpk.MINTA_KLARIFIKASI)
    KerangkaIsi(
        demo = s.demo,
        tag = TAG_RINCIAN_SPK,
        bawah = hentikan?.let { t ->
            {
                TombolKedua(
                    teks = t.label,
                    onKlik = aksi.onHentikan,
                    modifier = Modifier.fillMaxWidth(),
                    aktif = t.boleh && keadaan.proses == null,
                    memuat = keadaan.proses == t.kode,
                    alasanNonaktif = t.alasanTidakBoleh
                )
            }
        }
    ) {
        s.klarifikasiTerbuka?.let { KartuTertahan(s, it, keadaan.proses, aksi.onJawab) }
        KepalaSpk(s)
        s.lokasi?.let { KartuLokasi(it, aksi.onPesan) }
        BagianSpesifikasi(s)
        BagianFileFinal(s.fileFinal)
        BagianTahap(s, keadaan.proses, aksi.onPerbaruiTahap)
        BagianFoto(s, keadaan.fotoTertunda, aksi.onAmbilFoto)
        BagianKendala(s, aksi.onCatatKendala)
        BagianRiwayatKlarifikasi(s)
        when {
            s.status == StatusSpk.SELESAI -> Keterangan(stringResource(R.string.prd_selesai_keterangan))
            hanyaLihat -> Keterangan(stringResource(R.string.prd_hanya_lihat))
        }
    }
}

/** Dialog satu isian teks (kendala atau alasan klarifikasi), minimal 5 huruf sama dengan kontrak. */
@Composable
private fun DialogIsian(
    judul: String,
    keterangan: String?,
    label: String,
    tombol: String,
    memuat: Boolean,
    onKirim: (String) -> Unit,
    onTutup: () -> Unit
) {
    val teks = rememberTextFieldState()
    val panjang = teks.text.trim().length
    val pendek = stringResource(R.string.prd_teks_pendek, PANJANG_MIN_ALASAN_SPK)
    AlertDialog(
        onDismissRequest = onTutup,
        title = { Text(judul) },
        text = {
            Column {
                keterangan?.let { Keterangan(it, Modifier.padding(bottom = TokenDad.Jarak.j2)) }
                KolomTeks(
                    teks,
                    label,
                    satuBaris = false,
                    pesanGalat = pendek.takeIf { panjang in 1 until PANJANG_MIN_ALASAN_SPK },
                    petunjuk = "$panjang/$PANJANG_MAKS_ALASAN_SPK"
                )
            }
        },
        confirmButton = {
            TombolUtama(
                teks = tombol,
                onKlik = { onKirim(teks.text.toString()) },
                modifier = Modifier.testTag(TAG_KIRIM_DIALOG),
                aktif = panjang in PANJANG_MIN_ALASAN_SPK..PANJANG_MAKS_ALASAN_SPK,
                memuat = memuat,
                alasanNonaktif = pendek
            )
        },
        dismissButton = { TombolTeks(teks = stringResource(R.string.prd_batal), onKlik = onTutup) }
    )
}

@Composable
internal fun TampilkanPesan(pesan: PesanSpk?, onPesan: (String, Boolean) -> Unit, onTerbaca: () -> Unit) {
    val konteks = LocalContext.current
    LaunchedEffect(pesan) {
        when (pesan) {
            null -> Unit
            is PesanSpk.Berhasil -> onPesan(konteks.getString(pesan.teks), true)
            is PesanSpk.Gagal -> onPesan(pesan.pesan ?: konteks.getString(pesan.teks), false)
        }
        if (pesan != null) onTerbaca()
    }
}
