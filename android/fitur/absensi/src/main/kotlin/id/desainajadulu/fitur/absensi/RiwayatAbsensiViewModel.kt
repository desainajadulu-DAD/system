package id.desainajadulu.fitur.absensi

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import id.desainajadulu.core.data.HasilData
import id.desainajadulu.core.data.absensi.AbsensiRepository
import id.desainajadulu.core.data.absensi.ResponsRiwayatAbsensi
import id.desainajadulu.core.umum.ZonaWib
import java.time.YearMonth
import java.time.format.DateTimeParseException
import kotlinx.coroutines.Job
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch

data class KeadaanRiwayatAbsensi(
    val bulan: YearMonth,
    val riwayat: ResponsRiwayatAbsensi? = null,
    val memuat: Boolean = true,
    val pesanGalat: String? = null
) {
    /** Bulan depan belum punya catatan; tombolnya nonaktif. */
    fun bisaMaju(sekarang: YearMonth): Boolean = bulan < sekarang
}

/** Riwayat absensi sendiri per bulan (TASK-074; ABS-04), tanpa swafoto dan koordinat. */
class RiwayatAbsensiViewModel(
    private val repositori: AbsensiRepository,
    private val bulanIni: () -> YearMonth = { YearMonth.now(ZonaWib) }
) : ViewModel() {
    private val _keadaan = MutableStateFlow(KeadaanRiwayatAbsensi(bulan = bulanIni()))
    val keadaan: StateFlow<KeadaanRiwayatAbsensi> = _keadaan.asStateFlow()
    private var muatan: Job? = null

    init {
        muat()
    }

    fun sekarang(): YearMonth = bulanIni()

    fun sebelumnya() = pindah(_keadaan.value.bulan.minusMonths(1))

    fun berikutnya() {
        if (_keadaan.value.bisaMaju(bulanIni())) pindah(_keadaan.value.bulan.plusMonths(1))
    }

    fun muat() {
        val bulan = _keadaan.value.bulan
        muatan?.cancel()
        muatan = viewModelScope.launch {
            _keadaan.update { it.copy(memuat = true, pesanGalat = null) }
            when (val hasil = repositori.riwayat(bulan.toString())) {
                is HasilData.Berhasil -> _keadaan.update {
                    val bulanData = bacaBulan(hasil.data.bulan) ?: bulan
                    it.copy(bulan = bulanData, riwayat = hasil.data, memuat = false)
                }
                is HasilData.Galat -> _keadaan.update {
                    it.copy(riwayat = null, memuat = false, pesanGalat = hasil.pesan.orEmpty())
                }
            }
        }
    }

    private fun pindah(bulan: YearMonth) {
        _keadaan.update { it.copy(bulan = bulan, riwayat = null) }
        muat()
    }

    private fun bacaBulan(teks: String): YearMonth? = try {
        YearMonth.parse(teks)
    } catch (_: DateTimeParseException) {
        null
    }
}
