package id.desainajadulu.fitur.kasir.layar

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import id.desainajadulu.core.data.HasilData
import id.desainajadulu.core.data.kasir.LaporanHarianKasir
import id.desainajadulu.core.data.kasir.LaporanKasirRepository
import id.desainajadulu.core.umum.ZonaWib
import java.time.LocalDate
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch

/** Berkas CSV yang siap dibagikan; dikosongkan layar setelah lembar bagikan dibuka. */
data class BerkasLaporan(val nama: String, val isi: String)

data class KeadaanLaporanKasir(
    /** Tanggal laporan `TTTT-BB-HH` (WIB). */
    val tanggal: String,
    val hariIni: String,
    val laporan: LaporanHarianKasir? = null,
    val memuat: Boolean = true,
    val galat: HasilData.Galat? = null,
    val tersambungServer: Boolean = false,
    val menyiapkanCsv: Boolean = false,
    val berkas: BerkasLaporan? = null,
    /** Galat saat menyiapkan CSV, ditampilkan sekali lewat snackbar. */
    val galatCsv: HasilData.Galat? = null
) {
    /** Tanggal ke depan tidak punya sesi kasir, jadi tidak bisa dibuka. */
    val bolehMaju: Boolean get() = tanggal < hariIni
}

/**
 * Laporan harian kasir untuk Owner dan Manager (TASK-119; keputusan N44). Angka dihitung dan dicocokkan server dengan
 * tutup kasir; layar hanya menampilkan dan membagikan CSV. Hak akses resmi diperiksa server.
 */
class LaporanKasirViewModel(
    private val repositori: LaporanKasirRepository,
    hariIni: () -> LocalDate = { LocalDate.now(ZonaWib) }
) : ViewModel() {
    private val _keadaan = MutableStateFlow(
        hariIni().toString().let {
            KeadaanLaporanKasir(
                tanggal = repositori.tanggalBawaan(it),
                hariIni = it,
                tersambungServer = repositori.sumberResmi
            )
        }
    )
    val keadaan: StateFlow<KeadaanLaporanKasir> = _keadaan.asStateFlow()

    fun muat() {
        val tanggal = _keadaan.value.tanggal
        _keadaan.update { it.copy(memuat = true, galat = null) }
        viewModelScope.launch {
            val hasil = repositori.laporan(tanggal)
            _keadaan.update {
                // Jawaban untuk tanggal lama diabaikan bila pengguna sudah pindah tanggal.
                if (it.tanggal != tanggal) {
                    it
                } else {
                    when (hasil) {
                        is HasilData.Berhasil -> it.copy(laporan = hasil.data.laporan, memuat = false, galat = null)
                        is HasilData.Galat -> it.copy(laporan = null, memuat = false, galat = hasil)
                    }
                }
            }
        }
    }

    /** Geser tanggal [hari] hari; tidak melewati hari ini. */
    fun geserTanggal(hari: Long) {
        val baru = LocalDate.parse(_keadaan.value.tanggal).plusDays(hari).toString()
        if (baru > _keadaan.value.hariIni) return
        _keadaan.update { it.copy(tanggal = baru, laporan = null) }
        muat()
    }

    fun siapkanCsv() {
        val tanggal = _keadaan.value.tanggal
        if (_keadaan.value.menyiapkanCsv) return
        _keadaan.update { it.copy(menyiapkanCsv = true, galatCsv = null) }
        viewModelScope.launch {
            val hasil = repositori.csv(tanggal)
            _keadaan.update {
                when (hasil) {
                    is HasilData.Berhasil ->
                        it.copy(menyiapkanCsv = false, berkas = BerkasLaporan("laporan-kasir-$tanggal.csv", hasil.data))
                    is HasilData.Galat -> it.copy(menyiapkanCsv = false, galatCsv = hasil)
                }
            }
        }
    }

    fun berkasDibagikan() = _keadaan.update { it.copy(berkas = null) }

    fun galatCsvDitampilkan() = _keadaan.update { it.copy(galatCsv = null) }
}
