package id.desainajadulu.fitur.pembayaran.layar

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import id.desainajadulu.core.data.HasilData
import id.desainajadulu.core.data.pembayaran.BuktiTertunda
import id.desainajadulu.core.data.pembayaran.KeuanganPesanan
import id.desainajadulu.core.data.pembayaran.PembayaranRepository
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch

data class KeadaanKeuangan(
    val keuangan: KeuanganPesanan? = null,
    val memuat: Boolean = true,
    val kodeGalat: String? = null,
    val pesanGalat: String? = null,
    /** Foto bukti yang masih di HP, belum diterima server. */
    val buktiTertunda: List<BuktiTertunda> = emptyList()
)

/** Ringkasan pembayaran satu pesanan (TASK-041, BYR-01): total, terverifikasi, menunggu, sisa, DP, refund. */
class KeuanganViewModel(
    private val repositori: PembayaranRepository,
    private val idPesanan: String,
    private val unggah: UnggahBukti? = null
) : ViewModel() {
    private val _keadaan = MutableStateFlow(KeadaanKeuangan())
    val keadaan: StateFlow<KeadaanKeuangan> = _keadaan.asStateFlow()

    init {
        muat()
    }

    fun muat() {
        viewModelScope.launch {
            _keadaan.update { it.copy(memuat = true, kodeGalat = null, pesanGalat = null) }
            when (val hasil = repositori.keuangan(idPesanan)) {
                is HasilData.Berhasil -> {
                    val k = hasil.data.keuangan
                    val ids = k.pembayaran.map { it.id } + k.refund.map { it.id }
                    val tertunda = unggah?.tertunda(ids).orEmpty()
                    _keadaan.update { it.copy(keuangan = k, memuat = false, buktiTertunda = tertunda) }
                }
                is HasilData.Galat -> _keadaan.update {
                    it.copy(memuat = false, kodeGalat = hasil.kode, pesanGalat = hasil.pesan)
                }
            }
        }
    }
}
