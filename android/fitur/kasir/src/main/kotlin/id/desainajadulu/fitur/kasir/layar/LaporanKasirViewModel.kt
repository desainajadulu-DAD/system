package id.desainajadulu.fitur.kasir.layar

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import id.desainajadulu.core.data.HasilData
import id.desainajadulu.core.data.kasir.LaporanKasirHarian
import id.desainajadulu.core.data.kasir.LaporanKasirRepository
import id.desainajadulu.core.umum.ZonaWib
import id.desainajadulu.fitur.kasir.model.AturanLaporanKasir
import java.time.LocalDate
import kotlinx.coroutines.Job
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch

data class KeadaanLaporanKasir(
    /** Tanggal yang ditampilkan; `null` sebelum laporan pertama dimuat (server memilih hari ini). */
    val tanggal: String? = null,
    val laporan: LaporanKasirHarian? = null,
    val memuat: Boolean = true,
    val galat: HasilData.Galat? = null,
    val tersambungServer: Boolean = false,
    val bolehMaju: Boolean = false
)

/** Laporan harian kasir untuk Owner dan Manager (TASK-119): satu tanggal, geser per hari. */
class LaporanKasirViewModel(
    private val repositori: LaporanKasirRepository,
    private val hariIni: () -> LocalDate = { LocalDate.now(ZonaWib) }
) : ViewModel() {
    private val _keadaan = MutableStateFlow(KeadaanLaporanKasir(tersambungServer = repositori.sumberResmi))
    val keadaan: StateFlow<KeadaanLaporanKasir> = _keadaan.asStateFlow()
    private var muatan: Job? = null

    /** Muat ulang tanggal yang sedang tampil (atau hari ini bila belum ada). */
    fun muat() = muatTanggal(_keadaan.value.tanggal)

    fun hariSebelumnya() = geser(-1)

    fun hariBerikutnya() {
        if (_keadaan.value.bolehMaju) geser(1)
    }

    private fun geser(hari: Long) {
        val tanggal = _keadaan.value.tanggal ?: return
        AturanLaporanKasir.geserTanggal(tanggal, hari)?.let(::muatTanggal)
    }

    private fun muatTanggal(tanggal: String?) {
        // Ketukan cepat berturut-turut: hanya permintaan terakhir yang boleh mengisi layar.
        muatan?.cancel()
        _keadaan.update { it.copy(tanggal = tanggal, memuat = true, galat = null) }
        muatan = viewModelScope.launch {
            when (val hasil = repositori.harian(tanggal)) {
                is HasilData.Berhasil -> {
                    val laporan = hasil.data.laporan
                    _keadaan.update {
                        it.copy(
                            tanggal = laporan.tanggal,
                            laporan = laporan,
                            memuat = false,
                            bolehMaju = AturanLaporanKasir.bolehMaju(laporan.tanggal, hariIni())
                        )
                    }
                }
                is HasilData.Galat -> _keadaan.update { it.copy(memuat = false, galat = hasil) }
            }
        }
    }
}
