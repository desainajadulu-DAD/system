package id.desainajadulu.fitur.pesanan.layar

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import id.desainajadulu.core.data.HasilData
import id.desainajadulu.core.data.pesanan.LangkahPembatalan
import id.desainajadulu.core.data.pesanan.PembatalanPesananRepository
import id.desainajadulu.core.data.pesanan.PermintaanAjukanPembatalan
import id.desainajadulu.core.data.pesanan.PermintaanJalankanPembatalan
import id.desainajadulu.core.data.pesanan.ResponsPembatalan
import java.util.UUID
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch

/** Batas panjang isian, sama dengan kontrak server (`skemaPermintaanAjukanPembatalan`). */
object AturanPembatalan {
    const val ALASAN_MIN = 5
    const val TEKS_MAKS = 500
}

enum class GalatPembatalan { ALASAN_PENDEK, ALASAN_PANJANG, CATATAN_PANJANG }

/** Pemeriksaan sisi aplikasi; server tetap memeriksa ulang. */
fun periksaPembatalan(alasan: String, catatan: String): GalatPembatalan? {
    val a = alasan.trim()
    return when {
        a.length < AturanPembatalan.ALASAN_MIN -> GalatPembatalan.ALASAN_PENDEK
        a.length > AturanPembatalan.TEKS_MAKS -> GalatPembatalan.ALASAN_PANJANG
        catatan.trim().length > AturanPembatalan.TEKS_MAKS -> GalatPembatalan.CATATAN_PANJANG
        else -> null
    }
}

enum class KonfirmasiPembatalan { AJUKAN, JALANKAN }

sealed interface PesanPembatalan {
    data object Diajukan : PesanPembatalan

    data object Dibatalkan : PesanPembatalan

    /** [pesan] dari server; `null` berarti galat di sisi aplikasi (misalnya jaringan). */
    data class Gagal(val pesan: String?) : PesanPembatalan
}

data class KeadaanPembatalan(
    val data: ResponsPembatalan? = null,
    val memuat: Boolean = true,
    val kodeGalatMuat: String? = null,
    val pesanGalatMuat: String? = null,
    val alasan: String = "",
    val biayaRp: Long? = null,
    val catatan: String = "",
    val galat: GalatPembatalan? = null,
    val konfirmasi: KonfirmasiPembatalan? = null,
    val mengirim: Boolean = false,
    val pesan: PesanPembatalan? = null
) {
    /** Ada isian yang belum dikirim: tombol kembali menanyakan dulu sebelum membuangnya. */
    val adaIsian: Boolean get() = alasan.isNotBlank() || biayaRp != null || catatan.isNotBlank()
}

/**
 * Pembatalan pesanan (TASK-043a; PSN-07, U13). Langkah berikutnya datang dari server (`langkah`); ViewModel hanya
 * mengirim pengajuan atau menjalankan pembatalan yang sudah disetujui Owner. Kunci idempotensi dipakai ulang bila
 * sambungan putus, agar ketukan ulang tidak membuat pengajuan ganda.
 */
class PembatalanPesananViewModel(
    private val repositori: PembatalanPesananRepository,
    private val idPesanan: String,
    private val buatKunci: () -> String = { UUID.randomUUID().toString() }
) : ViewModel() {
    private val _keadaan = MutableStateFlow(KeadaanPembatalan())
    val keadaan: StateFlow<KeadaanPembatalan> = _keadaan.asStateFlow()
    private var kunci: Pair<KonfirmasiPembatalan, String>? = null

    init {
        muat()
    }

    fun muat() {
        viewModelScope.launch {
            _keadaan.update { it.copy(memuat = true, kodeGalatMuat = null, pesanGalatMuat = null) }
            when (val hasil = repositori.pratinjau(idPesanan)) {
                is HasilData.Berhasil -> _keadaan.update { it.copy(data = hasil.data, memuat = false) }
                is HasilData.Galat -> _keadaan.update {
                    it.copy(memuat = false, kodeGalatMuat = hasil.kode, pesanGalatMuat = hasil.pesan)
                }
            }
        }
    }

    fun ubahAlasan(teks: String) = _keadaan.update { it.copy(alasan = teks, galat = null) }

    fun ubahBiaya(nilai: Long?) = _keadaan.update { it.copy(biayaRp = nilai) }

    fun ubahCatatan(teks: String) = _keadaan.update { it.copy(catatan = teks, galat = null) }

    /** Memeriksa isian lalu membuka dialog konfirmasi. */
    fun mintaAjukan() {
        val k = _keadaan.value
        val galat = periksaPembatalan(k.alasan, k.catatan)
        _keadaan.update {
            it.copy(
                galat = galat,
                konfirmasi = if (galat ==
                    null
                ) {
                    KonfirmasiPembatalan.AJUKAN
                } else {
                    null
                }
            )
        }
    }

    fun mintaJalankan() = _keadaan.update { it.copy(konfirmasi = KonfirmasiPembatalan.JALANKAN) }

    fun tutupKonfirmasi() {
        if (!_keadaan.value.mengirim) _keadaan.update { it.copy(konfirmasi = null) }
    }

    fun konfirmasi() {
        val k = _keadaan.value
        val data = k.data
        val jenis = k.konfirmasi
        if (data == null || jenis == null || k.mengirim) return
        val kunciIni = kunci?.takeIf { it.first == jenis }?.second ?: buatKunci()
        kunci = jenis to kunciIni
        viewModelScope.launch {
            _keadaan.update { it.copy(mengirim = true) }
            val hasil = when (jenis) {
                KonfirmasiPembatalan.AJUKAN -> repositori.ajukan(
                    data.pesanan.id,
                    PermintaanAjukanPembatalan(
                        kunciIdempotensi = kunciIni,
                        versiData = data.pesanan.versiData,
                        alasan = k.alasan.trim(),
                        biayaKeluarRp = k.biayaRp,
                        catatanBiaya = k.catatan.trim().ifEmpty { null }
                    )
                )
                KonfirmasiPembatalan.JALANKAN -> repositori.jalankan(
                    data.pesanan.id,
                    PermintaanJalankanPembatalan(kunciIni, data.pesanan.versiData)
                )
            }
            selesai(hasil)
        }
    }

    private fun selesai(hasil: HasilData<ResponsPembatalan>) {
        when (hasil) {
            is HasilData.Berhasil -> {
                kunci = null
                val dibatalkan = hasil.data.langkah == LangkahPembatalan.SUDAH_DIBATALKAN
                _keadaan.update {
                    KeadaanPembatalan(
                        data = hasil.data,
                        memuat = false,
                        pesan = if (dibatalkan) PesanPembatalan.Dibatalkan else PesanPembatalan.Diajukan
                    )
                }
            }
            is HasilData.Galat -> {
                // Galat dari server berarti permintaan sudah diputuskan: kunci baru untuk percobaan berikutnya.
                if (hasil.status != 0) kunci = null
                _keadaan.update {
                    it.copy(mengirim = false, konfirmasi = null, pesan = PesanPembatalan.Gagal(hasil.pesan))
                }
                if (hasil.status == STATUS_KONFLIK) muat()
            }
        }
    }

    fun pesanDitampilkan() = _keadaan.update { it.copy(pesan = null) }

    private companion object {
        const val STATUS_KONFLIK = 409
    }
}
