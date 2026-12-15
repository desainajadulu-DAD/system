package id.desainajadulu.fitur.pesanan.layar

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import id.desainajadulu.core.data.HasilData
import id.desainajadulu.core.data.pesanan.PenilaianDampak
import id.desainajadulu.core.data.pesanan.PermintaanCatatPerubahan
import id.desainajadulu.core.data.pesanan.PermintaanTindakanPerubahan
import id.desainajadulu.core.data.pesanan.PerubahanOrderRepository
import id.desainajadulu.core.data.pesanan.ResponsPerubahanOrder
import id.desainajadulu.core.data.pesanan.TindakanPerubahan
import java.util.UUID
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch

/** Batas panjang isian, sama dengan kontrak server (`kontrak/perubahan-order`). */
object AturanPerubahan {
    const val PERMINTAAN_MIN = 5
    const val PERMINTAAN_MAKS = 1000
    const val DAMPAK_MAKS = 500
    const val ALASAN_MIN = 5
    const val ALASAN_MAKS = 500
}

enum class GalatIsian { KOSONG, PENDEK, PANJANG }

enum class KolomDampak { BAHAN, JADWAL, PEKERJAAN }

/** Pemeriksaan permintaan baru; server tetap memeriksa ulang. */
fun periksaPermintaanPerubahan(teks: String): GalatIsian? {
    val t = teks.trim()
    return when {
        t.length < AturanPerubahan.PERMINTAAN_MIN -> GalatIsian.PENDEK
        t.length > AturanPerubahan.PERMINTAAN_MAKS -> GalatIsian.PANJANG
        else -> null
    }
}

/** Setiap kolom penilaian dampak wajib diisi, paling banyak 500 huruf. */
fun periksaDampak(bahan: String, jadwal: String, pekerjaan: String): Map<KolomDampak, GalatIsian> = buildMap {
    mapOf(KolomDampak.BAHAN to bahan, KolomDampak.JADWAL to jadwal, KolomDampak.PEKERJAAN to pekerjaan)
        .forEach { (kolom, teks) ->
            val t = teks.trim()
            when {
                t.isEmpty() -> put(kolom, GalatIsian.KOSONG)
                t.length > AturanPerubahan.DAMPAK_MAKS -> put(kolom, GalatIsian.PANJANG)
            }
        }
}

sealed interface PesanPerubahan {
    /** Tindakan atau pencatatan berhasil; [jenis] berisi `CATAT` atau nama tindakan. */
    data class Berhasil(val jenis: String) : PesanPerubahan

    /** [pesan] dari server; `null` berarti galat di sisi aplikasi (misalnya jaringan). */
    data class Gagal(val pesan: String?) : PesanPerubahan

    /** Alasan pembatalan terlalu pendek, diperiksa sebelum dikirim. */
    data object AlasanPendek : PesanPerubahan
}

data class KeadaanPerubahan(
    val data: ResponsPerubahanOrder? = null,
    val memuat: Boolean = true,
    val kodeGalatMuat: String? = null,
    val pesanGalatMuat: String? = null,
    val permintaan: String = "",
    val galatPermintaan: GalatIsian? = null,
    val bahan: String = "",
    val jadwal: String = "",
    val pekerjaan: String = "",
    val galatDampak: Map<KolomDampak, GalatIsian> = emptyMap(),
    /** Tindakan yang sedang dikonfirmasi di dialog (`BUAT_REVISI`, `AJUKAN_OWNER`, `TERAPKAN`, `BATALKAN`). */
    val konfirmasi: String? = null,
    val mengirim: Boolean = false,
    val pesan: PesanPerubahan? = null
) {
    /** Ada isian yang belum dikirim: tombol kembali menanyakan dulu sebelum membuangnya. */
    val adaIsian: Boolean
        get() = permintaan.isNotBlank() || bahan.isNotBlank() || jadwal.isNotBlank() || pekerjaan.isNotBlank()
}

/**
 * Permintaan perubahan order (TASK-043b-2; PSN-06; N67). Status dan tindakan datang dari server; ViewModel hanya
 * mengirim pencatatan atau tindakan yang diizinkan. Kunci idempotensi dipakai ulang bila sambungan putus, agar
 * ketukan ulang tidak menjalankan tindakan dua kali.
 */
class PerubahanOrderViewModel(
    private val repositori: PerubahanOrderRepository,
    private val idPesanan: String,
    private val buatKunci: () -> String = { UUID.randomUUID().toString() }
) : ViewModel() {
    private val _keadaan = MutableStateFlow(KeadaanPerubahan())
    val keadaan: StateFlow<KeadaanPerubahan> = _keadaan.asStateFlow()
    private var kunci: Pair<String, String>? = null

    init {
        muat()
    }

    fun muat() {
        viewModelScope.launch {
            _keadaan.update { it.copy(memuat = true, kodeGalatMuat = null, pesanGalatMuat = null) }
            when (val hasil = repositori.baca(idPesanan)) {
                is HasilData.Berhasil -> _keadaan.update { it.copy(data = hasil.data, memuat = false) }
                is HasilData.Galat -> _keadaan.update {
                    it.copy(memuat = false, kodeGalatMuat = hasil.kode, pesanGalatMuat = hasil.pesan)
                }
            }
        }
    }

    fun ubahPermintaan(teks: String) = _keadaan.update { it.copy(permintaan = teks, galatPermintaan = null) }

    /** Mengubah satu kolom penilaian dampak dan menghapus galat kolom itu. */
    fun ubahDampak(kolom: KolomDampak, teks: String) = _keadaan.update {
        val galat = it.galatDampak - kolom
        when (kolom) {
            KolomDampak.BAHAN -> it.copy(bahan = teks, galatDampak = galat)
            KolomDampak.JADWAL -> it.copy(jadwal = teks, galatDampak = galat)
            KolomDampak.PEKERJAAN -> it.copy(pekerjaan = teks, galatDampak = galat)
        }
    }

    /** Memeriksa lalu mencatat permintaan baru. */
    fun catat() {
        val k = _keadaan.value
        val data = k.data
        if (data == null || k.mengirim) return
        val galat = periksaPermintaanPerubahan(k.permintaan)
        if (galat != null) {
            _keadaan.update { it.copy(galatPermintaan = galat) }
        } else {
            kirim(JENIS_CATAT) { kunciIni ->
                repositori.catat(
                    data.pesanan.id,
                    PermintaanCatatPerubahan(kunciIni, data.pesanan.versiData, k.permintaan.trim())
                )
            }
        }
    }

    /** Memeriksa lalu menyimpan penilaian dampak. */
    fun simpanPenilaian() {
        val k = _keadaan.value
        val o = k.data?.aktif
        if (o == null || k.mengirim) return
        val galat = periksaDampak(k.bahan, k.jadwal, k.pekerjaan)
        val penilaian = PenilaianDampak(k.bahan.trim(), k.jadwal.trim(), k.pekerjaan.trim())
        if (galat.isNotEmpty()) {
            _keadaan.update { it.copy(galatDampak = galat) }
        } else {
            kirim(TindakanPerubahan.NILAI_DAMPAK) { kunciIni ->
                repositori.tindakan(
                    idPesanan,
                    PermintaanTindakanPerubahan(
                        kunciIni,
                        o.id,
                        o.versiData,
                        TindakanPerubahan.NILAI_DAMPAK,
                        penilaian = penilaian
                    )
                )
            }
        }
    }

    /** Membuka dialog konfirmasi untuk [tindakan] (buat revisi, ajukan, terapkan, atau batalkan). */
    fun minta(tindakan: String) = _keadaan.update { it.copy(konfirmasi = tindakan) }

    fun tutupKonfirmasi() {
        if (!_keadaan.value.mengirim) _keadaan.update { it.copy(konfirmasi = null) }
    }

    /** Menjalankan tindakan yang dikonfirmasi; [alasan] wajib untuk pembatalan. */
    fun konfirmasi(alasan: String? = null) {
        val k = _keadaan.value
        val o = k.data?.aktif
        val tindakan = k.konfirmasi
        if (o == null || tindakan == null || k.mengirim) return
        val alasanRapi = alasan?.trim()
        val batal = tindakan == TindakanPerubahan.BATALKAN
        if (batal && (alasanRapi?.length ?: 0) < AturanPerubahan.ALASAN_MIN) {
            _keadaan.update { it.copy(pesan = PesanPerubahan.AlasanPendek) }
        } else {
            kirim(tindakan) { kunciIni ->
                repositori.tindakan(
                    idPesanan,
                    PermintaanTindakanPerubahan(
                        kunciIni,
                        o.id,
                        o.versiData,
                        tindakan,
                        alasan = if (batal) alasanRapi?.take(AturanPerubahan.ALASAN_MAKS) else null
                    )
                )
            }
        }
    }

    private fun kirim(jenis: String, panggil: suspend (String) -> HasilData<ResponsPerubahanOrder>) {
        val kunciIni = kunci?.takeIf { it.first == jenis }?.second ?: buatKunci()
        kunci = jenis to kunciIni
        viewModelScope.launch {
            _keadaan.update { it.copy(mengirim = true) }
            when (val hasil = panggil(kunciIni)) {
                is HasilData.Berhasil -> {
                    kunci = null
                    _keadaan.update {
                        KeadaanPerubahan(data = hasil.data, memuat = false, pesan = PesanPerubahan.Berhasil(jenis))
                    }
                }
                is HasilData.Galat -> {
                    // Galat dari server berarti permintaan sudah diputuskan: kunci baru untuk percobaan berikutnya.
                    if (hasil.status != 0) kunci = null
                    _keadaan.update {
                        it.copy(mengirim = false, konfirmasi = null, pesan = PesanPerubahan.Gagal(hasil.pesan))
                    }
                    if (hasil.status == STATUS_KONFLIK) muat()
                }
            }
        }
    }

    fun pesanDitampilkan() = _keadaan.update { it.copy(pesan = null) }

    companion object {
        const val JENIS_CATAT = "CATAT"
        private const val STATUS_KONFLIK = 409
    }
}
