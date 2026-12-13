package id.desainajadulu.fitur.pelanggan.layar

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import id.desainajadulu.core.data.HasilData
import id.desainajadulu.core.data.pelanggan.PelangganRepository
import id.desainajadulu.core.data.pelanggan.RingkasanPelanggan
import kotlinx.coroutines.Job
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch

/** Jeda setelah staf berhenti mengetik sebelum pencarian dikirim, agar tidak satu permintaan per huruf. */
const val JEDA_CARI_MS = 300L

data class KeadaanDaftarPelanggan(
    val memuat: Boolean = true,
    val pelanggan: List<RingkasanPelanggan> = emptyList(),
    val galat: HasilData.Galat? = null,
    val kataCari: String = "",
    /** `null` berarti semua jenis. */
    val jenis: String? = null,
    /** Sudah pernah berhasil dimuat; membedakan "belum ada pelanggan" dari "pencarian tidak cocok". */
    val pernahDimuat: Boolean = false
)

/**
 * Daftar pelanggan (PLG-01): pencarian nama, nama usaha, atau nomor, dan saringan jenis. Kata cari dan
 * saringan disimpan di sini sehingga pulih saat staf kembali dari detail.
 */
class DaftarPelangganViewModel(
    private val repositori: PelangganRepository,
    private val jedaCariMs: Long = JEDA_CARI_MS
) : ViewModel() {
    private val _keadaan = MutableStateFlow(KeadaanDaftarPelanggan())
    val keadaan: StateFlow<KeadaanDaftarPelanggan> = _keadaan.asStateFlow()
    private var pekerjaan: Job? = null

    /** Memuat ulang dengan kata cari dan saringan sekarang. Isi lama tetap tampil selama memuat. */
    fun muat() {
        pekerjaan?.cancel()
        pekerjaan = viewModelScope.launch { ambil() }
    }

    fun ubahKataCari(kata: String) {
        if (kata == _keadaan.value.kataCari) return
        _keadaan.update { it.copy(kataCari = kata) }
        pekerjaan?.cancel()
        pekerjaan = viewModelScope.launch {
            delay(jedaCariMs)
            ambil()
        }
    }

    fun pilihJenis(jenis: String?) {
        if (jenis == _keadaan.value.jenis) return
        _keadaan.update { it.copy(jenis = jenis) }
        muat()
    }

    private suspend fun ambil() {
        _keadaan.update { it.copy(memuat = true, galat = null) }
        val sekarang = _keadaan.value
        when (val hasil = repositori.daftar(sekarang.kataCari, sekarang.jenis)) {
            is HasilData.Berhasil -> _keadaan.update {
                it.copy(memuat = false, pelanggan = hasil.data.pelanggan, pernahDimuat = true)
            }
            is HasilData.Galat -> _keadaan.update { it.copy(memuat = false, pelanggan = emptyList(), galat = hasil) }
        }
    }
}
