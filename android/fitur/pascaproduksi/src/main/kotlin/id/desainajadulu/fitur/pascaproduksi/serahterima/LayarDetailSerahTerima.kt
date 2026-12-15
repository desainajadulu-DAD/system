package id.desainajadulu.fitur.pascaproduksi.serahterima

import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.key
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
import id.desainajadulu.core.data.serahterima.CaraSerahTerima
import id.desainajadulu.core.data.serahterima.DetailSerahTerima
import id.desainajadulu.core.data.serahterima.FakeSerahTerimaRepository
import id.desainajadulu.core.data.serahterima.KodeTindakanSerahTerima
import id.desainajadulu.core.data.serahterima.SerahTerimaRepository
import id.desainajadulu.core.data.serahterima.StatusSerahTerima
import id.desainajadulu.core.desain.TokenDad
import id.desainajadulu.core.desain.komponen.BilahAtas
import id.desainajadulu.core.desain.komponen.KerangkaMemuat
import id.desainajadulu.core.desain.komponen.LayarGalat
import id.desainajadulu.core.desain.komponen.LayarKosong
import id.desainajadulu.core.desain.komponen.TombolUtama
import id.desainajadulu.core.kamera.LayarKamera
import id.desainajadulu.fitur.pascaproduksi.R
import id.desainajadulu.fitur.pascaproduksi.umum.KartuLokasi
import id.desainajadulu.fitur.pascaproduksi.umum.KerangkaIsi
import id.desainajadulu.fitur.pascaproduksi.umum.Keterangan
import id.desainajadulu.fitur.pascaproduksi.umum.MuatUlangSaatKembali
import id.desainajadulu.fitur.pascaproduksi.umum.TampilkanPesan
import id.desainajadulu.fitur.pascaproduksi.umum.tautanMaps

const val TAG_RINCIAN_SERAH_TERIMA = "rincian_serah_terima"
const val TAG_SERAHKAN = "serahkan"

/**
 * Rincian serah terima (TASK-057; Stitch layar 2 dan 3): status pembayaran tanpa nominal, cara serah terima, jumlah
 * per item, kondisi, resi, foto, nama penerima, dan tanda tangan. Untuk instalasi Jalur Proyek: jadwal, lokasi dengan
 * **Buka di Google Maps**, foto sebelum dan sesudah, dan garansi mulai saat disimpan. Tombol **Serahkan** nonaktif
 * dengan alasan selama saldo belum nol dan tempo belum disetujui. Manager hanya melihat.
 *
 * [kamera] mengganti layar kamera CameraX, dipakai di tes.
 */
@Composable
fun LayarDetailSerahTerima(
    idSerahTerima: String,
    onKembali: () -> Unit,
    onPesan: (String, Boolean) -> Unit,
    repositori: SerahTerimaRepository? = null,
    hanyaLihat: Boolean = false,
    kamera: @Composable (onFoto: (ByteArray) -> Unit, onTutup: () -> Unit) -> Unit = { onFoto, onTutup ->
        LayarKamera(stringResource(R.string.srt_kamera_judul), onFoto, onTutup)
    },
    model: DetailSerahTerimaViewModel = viewModel(
        key = "serah-terima-$idSerahTerima",
        factory = viewModelFactory {
            initializer { DetailSerahTerimaViewModel(repositori ?: FakeSerahTerimaRepository(), idSerahTerima) }
        }
    )
) {
    val keadaan by model.keadaan.collectAsStateWithLifecycle()
    MuatUlangSaatKembali(model::muat)
    TampilkanPesan(keadaan.pesan, onPesan, model::pesanTerbaca)
    var jenisKamera by rememberSaveable { mutableStateOf<String?>(null) }
    jenisKamera?.let { jenis ->
        kamera({
            model.unggahFoto(jenis, it)
            jenisKamera = null
        }, { jenisKamera = null })
        return
    }
    Column(Modifier.fillMaxSize()) {
        val s = keadaan.data
        BilahAtas(
            judul = s?.let {
                val judul = if (it.jalur == "PROYEK") R.string.srt_judul_instalasi else R.string.srt_judul
                stringResource(judul, it.pesanan.nomor)
            } ?: stringResource(R.string.srt_rincian_judul),
            onKembali = onKembali
        )
        when {
            keadaan.memuat -> KerangkaMemuat(Modifier.padding(TokenDad.Jarak.j4))
            keadaan.tidakDitemukan -> LayarKosong(
                judul = stringResource(R.string.srt_tidak_ditemukan),
                keterangan = keadaan.pesanGalat.orEmpty()
            )
            s == null -> LayarGalat(
                keterangan = keadaan.pesanGalat ?: stringResource(R.string.pas_galat_rincian),
                onCobaLagi = model::muat
            )
            else -> IsiDetailSerahTerima(s, keadaan, hanyaLihat, model, onPesan) { jenisKamera = it }
        }
    }
}

@Composable
private fun IsiDetailSerahTerima(
    s: DetailSerahTerima,
    keadaan: KeadaanDetailSerahTerima,
    hanyaLihat: Boolean,
    model: DetailSerahTerimaViewModel,
    onPesan: (String, Boolean) -> Unit,
    onAmbilFoto: (String) -> Unit
) {
    val serahkan = s.tindakan(KodeTindakanSerahTerima.SERAHKAN)
    val alasanIsian = alasanIsianSerahTerima(s, keadaan.isian)
    val instalasi = keadaan.isian.cara == CaraSerahTerima.INSTALASI
    KerangkaIsi(
        demo = s.demo,
        tag = TAG_RINCIAN_SERAH_TERIMA,
        bawah = serahkan?.let { t ->
            {
                TombolUtama(
                    teks = t.label,
                    onKlik = model::serahkan,
                    modifier = Modifier.fillMaxWidth().testTag(TAG_SERAHKAN),
                    aktif = t.boleh && alasanIsian == null && keadaan.proses == null,
                    memuat = keadaan.proses == t.kode,
                    alasanNonaktif = t.alasanTidakBoleh ?: alasanIsian?.let { stringResource(it) }
                )
            }
        }
    ) {
        KepalaSerahTerima(s)
        if (s.jalur == "PROYEK") {
            s.lokasi?.let { l ->
                KartuLokasi(
                    judul = stringResource(R.string.srt_alamat_proyek),
                    alamat = l.alamat,
                    tautan = tautanMaps(l.alamat, l.lintang, l.bujur),
                    onPesan = onPesan
                ) { s.jadwalInstalasi?.let { JadwalInstalasi(it) } }
            }
        }
        KartuPembayaran(s)
        // Kunci menyegarkan kolom ketikan setelah penyerahan tersimpan dan isian kembali ke awal.
        key(s.penyerahan.size) {
            if (serahkan != null) {
                BagianCara(s, keadaan.isian, model::pilihCara)
                BagianFotoSerahTerima(s, instalasi, keadaan.proses, onAmbilFoto)
                BagianFormulir(s, keadaan.isian, model)
            } else {
                BagianFotoSerahTerima(s, instalasi, keadaan.proses, onAmbilFoto)
            }
        }
        BagianRiwayatPenyerahan(s)
        when {
            s.status == StatusSerahTerima.SELESAI -> Keterangan(stringResource(R.string.srt_selesai_keterangan))
            hanyaLihat -> Keterangan(stringResource(R.string.pas_hanya_lihat))
        }
    }
}
