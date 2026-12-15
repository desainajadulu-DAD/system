package id.desainajadulu.fitur.produksi.layar

import androidx.annotation.StringRes
import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import id.desainajadulu.core.data.HasilData
import id.desainajadulu.core.data.spk.AksiTahap
import id.desainajadulu.core.data.spk.DetailSpk
import id.desainajadulu.core.data.spk.KodeTindakanSpk
import id.desainajadulu.core.data.spk.PANJANG_MIN_ALASAN_SPK
import id.desainajadulu.core.data.spk.PermintaanJawabKlarifikasiSpk
import id.desainajadulu.core.data.spk.PermintaanKendalaSpk
import id.desainajadulu.core.data.spk.PermintaanKlarifikasiSpk
import id.desainajadulu.core.data.spk.PermintaanTahapSpk
import id.desainajadulu.core.data.spk.ResponsSpk
import id.desainajadulu.core.data.spk.SpkRepository
import id.desainajadulu.core.data.spk.StatusSpk
import id.desainajadulu.fitur.produksi.R
import java.util.UUID
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch

/** Pesan satu tindakan untuk snackbar; dihapus layar setelah ditampilkan. */
sealed interface PesanSpk {
    data class Berhasil(@param:StringRes val teks: Int) : PesanSpk

    /** [pesan] dari server; `null` berarti galat di sisi aplikasi (misalnya jaringan). */
    data class Gagal(val pesan: String?, @param:StringRes val teks: Int = R.string.prd_galat_umum) : PesanSpk
}

data class KeadaanDetailSpk(
    val spk: DetailSpk? = null,
    val memuat: Boolean = true,
    val galat: Boolean = false,
    val pesanGalat: String? = null,
    val tidakDitemukan: Boolean = false,
    /** Kode tindakan yang sedang berjalan, untuk keadaan memuat tombolnya. */
    val proses: String? = null,
    val fotoTertunda: FotoTertunda = FotoTertunda(),
    val pesan: PesanSpk? = null
)

/**
 * Rincian satu SPK (TASK-056, SPK-02 sampai SPK-06): perbarui tahap aktif, catat kendala, titip foto progres ke antrean
 * unggah, hentikan dan minta klarifikasi, dan jawab klarifikasi. Tombol hanya dari daftar `tindakan` server.
 */
@Suppress("TooManyFunctions") // satu fungsi per tindakan SPK, dipanggil langsung dari layar
class DetailSpkViewModel(
    private val repositori: SpkRepository,
    private val id: String,
    private val antreanFoto: AntreanFotoProgres? = null,
    buatKunci: () -> String = { UUID.randomUUID().toString() }
) : ViewModel() {
    private val _keadaan = MutableStateFlow(KeadaanDetailSpk())
    val keadaan: StateFlow<KeadaanDetailSpk> = _keadaan.asStateFlow()
    private val kunci = PenjagaKunci(buatKunci)

    init {
        muat()
    }

    fun muat() {
        viewModelScope.launch {
            _keadaan.update { it.copy(memuat = it.spk == null, galat = false, tidakDitemukan = false) }
            segarkanFoto()
            when (val hasil = repositori.detail(id)) {
                is HasilData.Berhasil -> terima(hasil.data.spk)
                is HasilData.Galat -> _keadaan.update {
                    it.copy(
                        memuat = false,
                        galat = it.spk == null,
                        pesanGalat = hasil.pesan,
                        tidakDitemukan = hasil.kode == KODE_TIDAK_DITEMUKAN
                    )
                }
            }
        }
    }

    fun pesanTerbaca() {
        _keadaan.update { it.copy(pesan = null) }
    }

    /** Mulai atau selesaikan tahap aktif, sesuai tindakan yang dikirim server. */
    fun perbaruiTahap() {
        val s = _keadaan.value.spk ?: return
        val tahap = s.tahapSekarang ?: return
        val mulai = s.tindakan(KodeTindakanSpk.MULAI_TAHAP)
        val kode = if (mulai != null) KodeTindakanSpk.MULAI_TAHAP else KodeTindakanSpk.SELESAIKAN_TAHAP
        val aksi = if (mulai != null) AksiTahap.MULAI else AksiTahap.SELESAI
        jalankan(kode, PermintaanTahapSpk("", s.versiData, tahap.id, aksi)) { isi ->
            repositori.tahap(id, isi.copy(kunciIdempotensi = kunci.ambil(kode, isi)))
        }
    }

    fun catatKendala(catatan: String, onSelesai: () -> Unit) {
        if (!cukup(catatan)) return
        val isi = PermintaanKendalaSpk("", catatan.trim())
        jalankan(KodeTindakanSpk.CATAT_KENDALA, isi, onSelesai) {
            repositori.kendala(id, it.copy(kunciIdempotensi = kunci.ambil(KodeTindakanSpk.CATAT_KENDALA, it)))
        }
    }

    fun mintaKlarifikasi(alasan: String, onSelesai: () -> Unit) {
        val s = _keadaan.value.spk ?: return
        if (!cukup(alasan)) return
        val kode = KodeTindakanSpk.MINTA_KLARIFIKASI
        jalankan(kode, PermintaanKlarifikasiSpk("", s.versiData, alasan.trim()), onSelesai) {
            repositori.mintaKlarifikasi(id, it.copy(kunciIdempotensi = kunci.ambil(kode, it)))
        }
    }

    fun jawabKlarifikasi(jawaban: String, onSelesai: () -> Unit) {
        val s = _keadaan.value.spk ?: return
        if (!cukup(jawaban)) return
        val kode = KodeTindakanSpk.JAWAB_KLARIFIKASI
        jalankan(kode, PermintaanJawabKlarifikasiSpk("", s.versiData, jawaban.trim()), onSelesai) {
            repositori.jawabKlarifikasi(id, it.copy(kunciIdempotensi = kunci.ambil(kode, it)))
        }
    }

    /** Foto dari kamera masuk antrean unggah dengan tahap aktif saat diambil; terkirim saat ada sinyal. */
    fun titipFoto(isi: ByteArray) {
        val s = _keadaan.value.spk ?: return
        val antrean = antreanFoto
        if (antrean == null) {
            pesan(PesanSpk.Gagal(null, R.string.prd_foto_tanpa_antrean))
            return
        }
        viewModelScope.launch {
            antrean.titipkan(id, s.tahapSekarang?.id, isi)
            segarkanFoto()
            pesan(PesanSpk.Berhasil(R.string.prd_foto_dititipkan))
        }
    }

    private fun cukup(teks: String) = teks.trim().length >= PANJANG_MIN_ALASAN_SPK

    private fun <T : Any> jalankan(
        kode: String,
        isi: T,
        onSelesai: () -> Unit = {},
        kirim: suspend (T) -> HasilData<ResponsSpk>
    ) {
        if (_keadaan.value.proses != null) return
        viewModelScope.launch {
            _keadaan.update { it.copy(proses = kode) }
            when (val hasil = kirim(isi)) {
                is HasilData.Berhasil -> {
                    kunci.lepas(kode)
                    terima(hasil.data.spk)
                    pesan(PesanSpk.Berhasil(pesanBerhasil(kode, hasil.data.spk)))
                    onSelesai()
                }
                is HasilData.Galat -> {
                    kunci.setelahGalat(kode, hasil.status)
                    pesan(PesanSpk.Gagal(hasil.pesan))
                    // Data berubah di tempat lain: muat ulang agar tombol dan versiData segar.
                    if (hasil.status == STATUS_KONFLIK) muat()
                }
            }
            _keadaan.update { it.copy(proses = null) }
        }
    }

    private fun pesanBerhasil(kode: String, s: DetailSpk): Int = when (kode) {
        KodeTindakanSpk.MULAI_TAHAP -> R.string.prd_tahap_dimulai
        KodeTindakanSpk.SELESAIKAN_TAHAP ->
            if (s.status == StatusSpk.SELESAI) R.string.prd_spk_selesai else R.string.prd_tahap_diselesaikan
        KodeTindakanSpk.CATAT_KENDALA -> R.string.prd_kendala_tersimpan
        KodeTindakanSpk.MINTA_KLARIFIKASI -> R.string.prd_klarifikasi_terkirim
        else -> R.string.prd_klarifikasi_dijawab
    }

    private suspend fun segarkanFoto() {
        val foto = antreanFoto?.tertunda()?.get(id) ?: FotoTertunda()
        _keadaan.update { it.copy(fotoTertunda = foto) }
    }

    private fun terima(spk: DetailSpk) {
        _keadaan.update { it.copy(spk = spk, memuat = false, galat = false, tidakDitemukan = false) }
    }

    private fun pesan(p: PesanSpk) {
        _keadaan.update { it.copy(pesan = p) }
    }
}

/**
 * Kunci idempotensi per tindakan. Kunci dipakai ulang selama isi permintaannya sama, agar ketukan ganda atau sambungan
 * putus tidak mencatat dua kali. Setelah server memutuskan (berhasil atau ditolak), kunci dilepas.
 */
internal class PenjagaKunci(private val buat: () -> String) {
    private val peta = mutableMapOf<String, Pair<Any, String>>()

    fun ambil(tanda: String, isi: Any): String {
        val ada = peta[tanda]
        if (ada != null && ada.first == isi) return ada.second
        return buat().also { peta[tanda] = isi to it }
    }

    fun lepas(tanda: String) {
        peta.remove(tanda)
    }

    /** Galat jaringan (status 0) menyimpan kunci untuk dicoba lagi; galat dari server berarti sudah diputuskan. */
    fun setelahGalat(tanda: String, status: Int) {
        if (status != 0) lepas(tanda)
    }
}

internal const val STATUS_KONFLIK = 409
internal const val KODE_TIDAK_DITEMUKAN = "TIDAK_DITEMUKAN"
