package id.desainajadulu.fitur.pelanggan.layar

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import id.desainajadulu.core.data.HasilData
import id.desainajadulu.core.data.pelanggan.DetailPelanggan
import id.desainajadulu.core.data.pelanggan.PelangganRepository
import kotlinx.coroutines.Job
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch

data class KeadaanDetailPelanggan(
    val memuat: Boolean = true,
    val pelanggan: DetailPelanggan? = null,
    val galat: HasilData.Galat? = null
)

/** Detail pelanggan (PLG-04): data, alamat dengan titik lokasi, izin, saldo, dan riwayat. */
class DetailPelangganViewModel(private val repositori: PelangganRepository, private val id: String) : ViewModel() {
    private val _keadaan = MutableStateFlow(KeadaanDetailPelanggan())
    val keadaan: StateFlow<KeadaanDetailPelanggan> = _keadaan.asStateFlow()
    private var pekerjaan: Job? = null

    /** Dipanggil setiap layar tampil lagi, misalnya setelah formulir ubah disimpan. */
    fun muat() {
        pekerjaan?.cancel()
        pekerjaan = viewModelScope.launch {
            _keadaan.update { it.copy(memuat = true, galat = null) }
            when (val hasil = repositori.detail(id)) {
                is HasilData.Berhasil -> _keadaan.update {
                    KeadaanDetailPelanggan(memuat = false, pelanggan = hasil.data.pelanggan)
                }
                is HasilData.Galat -> _keadaan.update { it.copy(memuat = false, galat = hasil) }
            }
        }
    }
}
