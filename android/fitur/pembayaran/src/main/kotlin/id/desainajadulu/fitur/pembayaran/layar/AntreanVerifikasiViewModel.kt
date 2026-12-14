package id.desainajadulu.fitur.pembayaran.layar

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import id.desainajadulu.core.data.HasilData
import id.desainajadulu.core.data.pembayaran.PembayaranRepository
import id.desainajadulu.core.data.pembayaran.RingkasPembayaran
import id.desainajadulu.core.data.pembayaran.RingkasanDaftar
import id.desainajadulu.core.data.pembayaran.StatusPembayaran
import kotlinx.coroutines.Job
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch

data class KeadaanAntrean(
    /** `null` berarti semua status. Bawaan: yang menunggu verifikasi. */
    val status: String? = StatusPembayaran.MENUNGGU,
    val metode: String? = null,
    val item: List<RingkasPembayaran> = emptyList(),
    val ringkasan: RingkasanDaftar? = null,
    val kursor: String? = null,
    val memuat: Boolean = true,
    val memuatBerikutnya: Boolean = false,
    val galat: Boolean = false,
    val pesanGalat: String? = null
)

/** Antrean verifikasi pembayaran (TASK-041, BYR-05) dengan saringan status dan metode. */
class AntreanVerifikasiViewModel(private val repositori: PembayaranRepository) : ViewModel() {
    private val _keadaan = MutableStateFlow(KeadaanAntrean())
    val keadaan: StateFlow<KeadaanAntrean> = _keadaan.asStateFlow()
    private var tugas: Job? = null

    init {
        muat()
    }

    fun saring(status: String?, metode: String?) {
        _keadaan.update { it.copy(status = status, metode = metode) }
        muat()
    }

    fun muat() {
        tugas?.cancel()
        val k = _keadaan.value
        tugas = viewModelScope.launch {
            _keadaan.update { it.copy(memuat = true, galat = false, pesanGalat = null, item = emptyList()) }
            when (val hasil = repositori.daftar(k.status, k.metode, null)) {
                is HasilData.Berhasil -> _keadaan.update {
                    it.copy(
                        item = hasil.data.pembayaran,
                        ringkasan = hasil.data.ringkasan,
                        kursor = hasil.data.kursorBerikutnya,
                        memuat = false
                    )
                }
                is HasilData.Galat -> _keadaan.update {
                    it.copy(memuat = false, galat = true, pesanGalat = hasil.pesan)
                }
            }
        }
    }

    fun muatBerikutnya() {
        val k = _keadaan.value
        val kursor = k.kursor ?: return
        if (k.memuatBerikutnya || k.memuat) return
        tugas = viewModelScope.launch {
            _keadaan.update { it.copy(memuatBerikutnya = true) }
            when (val hasil = repositori.daftar(k.status, k.metode, kursor)) {
                is HasilData.Berhasil -> _keadaan.update {
                    it.copy(
                        item = (it.item + hasil.data.pembayaran).distinctBy { p -> p.id },
                        kursor = hasil.data.kursorBerikutnya,
                        memuatBerikutnya = false
                    )
                }
                is HasilData.Galat -> _keadaan.update { it.copy(memuatBerikutnya = false) }
            }
        }
    }
}
