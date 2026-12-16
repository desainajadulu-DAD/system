package id.desainajadulu.fitur.absensi

import androidx.annotation.StringRes
import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import id.desainajadulu.core.data.HasilData
import id.desainajadulu.core.data.absensi.AKURASI_MAKS_METER
import id.desainajadulu.core.data.absensi.AbsensiRepository
import id.desainajadulu.core.data.absensi.HariIniAbsensi
import id.desainajadulu.core.data.absensi.JenisAbsen
import id.desainajadulu.core.data.absensi.JenisLokasiAbsen
import id.desainajadulu.core.data.absensi.KodeTindakanAbsen
import id.desainajadulu.core.data.absensi.LokasiPerangkat
import id.desainajadulu.core.data.absensi.PANJANG_MAKS_SWAFOTO
import id.desainajadulu.core.data.absensi.PANJANG_MIN_SWAFOTO
import id.desainajadulu.core.data.absensi.PermintaanAbsen
import id.desainajadulu.core.data.absensi.PermintaanPrivasiAbsensi
import id.desainajadulu.core.data.absensi.ResponsAbsensi
import id.desainajadulu.fitur.absensi.lokasi.HasilLokasi
import id.desainajadulu.fitur.absensi.lokasi.PengambilLokasi
import java.util.Base64
import java.util.UUID
import kotlin.math.roundToInt
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch

private const val STATUS_KONFLIK = 409

/** Teks untuk layar: pesan dari server apa adanya, atau teks aplikasi dengan satu angka opsional. */
sealed interface TeksAbsensi {
    data class Server(val teks: String) : TeksAbsensi

    data class Sumber(@param:StringRes val id: Int, val angka: Int? = null) : TeksAbsensi
}

/** Pesan satu tindakan untuk snackbar; dihapus layar setelah ditampilkan. */
data class PesanAbsensi(val teks: TeksAbsensi, val berhasil: Boolean)

/** Swafoto JPEG yang belum dikirim. Bukan data class: kesamaan berdasarkan objek, bukan isi larik. */
class Swafoto(val jpeg: ByteArray)

/** Langkah yang sedang berjalan, untuk keadaan memuat tombol. */
enum class ProsesAbsensi { PRIVASI, LOKASI, KIRIM }

data class KeadaanAbsensi(
    val absensi: HariIniAbsensi? = null,
    val memuat: Boolean = true,
    val pesanGalat: String? = null,
    val centangPrivasi: Boolean = false,
    val swafoto: Swafoto? = null,
    /** SPK proyek tempat absen; `null` berarti di toko atau workshop. */
    val spkId: String? = null,
    val proses: ProsesAbsensi? = null,
    /** Penolakan absen terakhir (misalnya di luar area kerja); tampil di bawah tombol sampai dicoba lagi. */
    val galatAbsen: TeksAbsensi? = null,
    val pesan: PesanAbsensi? = null
)

/**
 * Absensi hari ini milik karyawan sendiri (TASK-074; ABS-01 sampai ABS-04). Urutan: pemberitahuan privasi sekali →
 * swafoto kamera depan → tombol absen mengambil lokasi sekali lalu mengirim. Radius area kerja dan titik lokasi
 * diperiksa server; HP hanya menolak lokasi yang terlalu tidak akurat atau palsu. Tombol mengikuti `tindakan`.
 */
@Suppress("TooManyFunctions") // satu fungsi per aksi layar (privasi, swafoto, SPK, izin, absen)
class AbsensiViewModel(
    private val repositori: AbsensiRepository,
    private val pengambilLokasi: PengambilLokasi,
    private val buatKunci: () -> String = { UUID.randomUUID().toString() }
) : ViewModel() {
    private val _keadaan = MutableStateFlow(KeadaanAbsensi())
    val keadaan: StateFlow<KeadaanAbsensi> = _keadaan.asStateFlow()

    /** Kunci idempotensi per isi permintaan: ketukan ulang dengan isi sama memakai kunci yang sama. */
    private var kunciTerakhir: Pair<Any, String>? = null

    init {
        muat()
    }

    fun muat() {
        viewModelScope.launch {
            _keadaan.update { it.copy(memuat = it.absensi == null, pesanGalat = null) }
            when (val hasil = repositori.hariIni()) {
                is HasilData.Berhasil -> terima(hasil.data.absensi)
                is HasilData.Galat -> _keadaan.update { it.copy(memuat = false, pesanGalat = hasil.pesan.orEmpty()) }
            }
        }
    }

    fun pesanTerbaca() = _keadaan.update { it.copy(pesan = null) }

    fun ubahCentangPrivasi(setuju: Boolean) = _keadaan.update { it.copy(centangPrivasi = setuju) }

    fun setujuiPrivasi() {
        val k = _keadaan.value
        val a = k.absensi ?: return
        if (!k.centangPrivasi || k.proses != null) return
        val isi = PermintaanPrivasiAbsensi(kunciIdempotensi = "", versi = a.privasi.versi)
        kirim(ProsesAbsensi.PRIVASI, TeksAbsensi.Sumber(R.string.abs_privasi_tersimpan)) {
            repositori.setujuiPrivasi(isi.copy(kunciIdempotensi = kunci(isi)))
        }
    }

    fun terimaSwafoto(jpeg: ByteArray) = _keadaan.update { it.copy(swafoto = Swafoto(jpeg), galatAbsen = null) }

    fun pilihSpk(spkId: String?) = _keadaan.update { it.copy(spkId = spkId) }

    /** Dipanggil layar bila izin lokasi ditolak pengguna. */
    fun izinLokasiDitolak() = _keadaan.update { it.copy(galatAbsen = TeksAbsensi.Sumber(R.string.abs_lokasi_izin)) }

    /** Alasan tombol absen nonaktif, `null` bila boleh ditekan. */
    fun alasanTidakBisaAbsen(): TeksAbsensi? = alasanTidakBisaAbsen(_keadaan.value)

    /** Mengambil lokasi sekali lalu mengirim absen. Izin lokasi sudah diberikan sebelum fungsi ini dipanggil. */
    @Suppress("ReturnCount") // berhenti di setiap penolakan lokasi, urut seperti pesan ke pengguna
    fun absen() {
        val k = _keadaan.value
        val a = k.absensi ?: return
        val jenis = a.absenBerikutnya ?: return
        val foto = k.swafoto ?: return
        if (k.proses != null || alasanTidakBisaAbsen(k) != null) return
        viewModelScope.launch {
            _keadaan.update { it.copy(proses = ProsesAbsensi.LOKASI, galatAbsen = null) }
            val lokasi = when (val hasil = pengambilLokasi.ambil()) {
                is HasilLokasi.Berhasil -> hasil.lokasi
                HasilLokasi.TidakAktif -> return@launch tolak(TeksAbsensi.Sumber(R.string.abs_lokasi_mati))
                HasilLokasi.Palsu, HasilLokasi.Gagal -> return@launch tolak(
                    TeksAbsensi.Sumber(R.string.abs_lokasi_gagal)
                )
            }
            if (lokasi.akurasiMeter > AKURASI_MAKS_METER) {
                return@launch tolak(
                    TeksAbsensi.Sumber(R.string.abs_lokasi_kurang_akurat, lokasi.akurasiMeter.roundToInt())
                )
            }
            kirimAbsen(jenis, lokasi, foto)
        }
    }

    private suspend fun kirimAbsen(jenis: String, lokasi: LokasiPerangkat, foto: Swafoto) {
        _keadaan.update { it.copy(proses = ProsesAbsensi.KIRIM) }
        val isi = PermintaanAbsen(
            kunciIdempotensi = "",
            jenis = jenis,
            lokasi = lokasi,
            spkId = _keadaan.value.spkId,
            swafotoJpeg = Base64.getEncoder().encodeToString(foto.jpeg)
        )
        val berhasil = if (jenis == JenisAbsen.MASUK) R.string.abs_berhasil_masuk else R.string.abs_berhasil_pulang
        when (val hasil = repositori.absen(isi.copy(kunciIdempotensi = kunci(isi)))) {
            is HasilData.Berhasil -> {
                kunciTerakhir = null
                _keadaan.update { it.copy(swafoto = null) }
                terima(hasil.data.absensi)
                _keadaan.update { it.copy(proses = null, pesan = PesanAbsensi(TeksAbsensi.Sumber(berhasil), true)) }
            }
            is HasilData.Galat -> {
                if (hasil.status != 0) kunciTerakhir = null
                tolak(hasil.pesan?.let { TeksAbsensi.Server(it) } ?: TeksAbsensi.Sumber(R.string.abs_galat_umum))
                if (hasil.status == STATUS_KONFLIK) muat()
            }
        }
    }

    private fun tolak(teks: TeksAbsensi) = _keadaan.update { it.copy(proses = null, galatAbsen = teks) }

    private fun kirim(proses: ProsesAbsensi, berhasil: TeksAbsensi, aksi: suspend () -> HasilData<ResponsAbsensi>) {
        viewModelScope.launch {
            _keadaan.update { it.copy(proses = proses) }
            when (val hasil = aksi()) {
                is HasilData.Berhasil -> {
                    kunciTerakhir = null
                    terima(hasil.data.absensi)
                    _keadaan.update { it.copy(proses = null, pesan = PesanAbsensi(berhasil, true)) }
                }
                is HasilData.Galat -> {
                    if (hasil.status != 0) kunciTerakhir = null
                    val teks =
                        hasil.pesan?.let { TeksAbsensi.Server(it) } ?: TeksAbsensi.Sumber(R.string.abs_galat_umum)
                    _keadaan.update { it.copy(proses = null, pesan = PesanAbsensi(teks, false)) }
                    if (hasil.status == STATUS_KONFLIK) muat()
                }
            }
        }
    }

    private fun kunci(isi: Any): String {
        val ada = kunciTerakhir
        if (ada != null && ada.first == isi) return ada.second
        return buatKunci().also { kunciTerakhir = isi to it }
    }

    /** SPK dipilih ulang dari absen masuk di proyek agar absen pulang dicek di lokasi yang sama. */
    private fun terima(absensi: HariIniAbsensi) = _keadaan.update { k ->
        val spkMasuk = absensi.masuk?.lokasi?.takeIf { it.jenis == JenisLokasiAbsen.PROYEK }?.spkNomor
        val spk = absensi.spkProyek.firstOrNull { it.nomor == spkMasuk }?.id
            ?: k.spkId?.takeIf { id -> absensi.spkProyek.any { it.id == id } }
        k.copy(absensi = absensi, memuat = false, pesanGalat = null, spkId = spk)
    }
}

/** Aturan tombol absen: tindakan dari server dulu, lalu swafoto wajib dan ukurannya dalam batas kontrak. */
internal fun alasanTidakBisaAbsen(k: KeadaanAbsensi): TeksAbsensi? {
    val a = k.absensi ?: return TeksAbsensi.Sumber(R.string.abs_galat_muat)
    val jenis = a.absenBerikutnya
    val kode = if (jenis == JenisAbsen.PULANG) KodeTindakanAbsen.ABSEN_PULANG else KodeTindakanAbsen.ABSEN_MASUK
    val tindakan = a.tindakan(kode)
    return when {
        jenis == null || tindakan == null || !tindakan.boleh ->
            tindakan?.alasanTidakBoleh?.let { TeksAbsensi.Server(it) }
                ?: TeksAbsensi.Sumber(R.string.abs_status_selesai)
        k.swafoto == null -> TeksAbsensi.Sumber(R.string.abs_alasan_swafoto)
        panjangBase64(
            k.swafoto.jpeg.size
        ) !in PANJANG_MIN_SWAFOTO..PANJANG_MAKS_SWAFOTO -> TeksAbsensi.Sumber(R.string.abs_swafoto_ulang)
        else -> null
    }
}

private const val BLOK_BASE64 = 3
private const val KARAKTER_PER_BLOK = 4

private fun panjangBase64(byte: Int) = (byte + BLOK_BASE64 - 1) / BLOK_BASE64 * KARAKTER_PER_BLOK
