package id.desainajadulu.fitur.desain.layar

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import id.desainajadulu.core.data.HasilData
import id.desainajadulu.core.data.desain.DesainRepository
import id.desainajadulu.core.data.desain.RingkasDesain
import id.desainajadulu.core.data.desain.TabAntreanDesain
import kotlinx.coroutines.Job
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch

data class KeadaanAntreanDesain(
    val tab: TabAntreanDesain = TabAntreanDesain.DIKERJAKAN,
    val hanyaSaya: Boolean = false,
    val item: List<RingkasDesain> = emptyList(),
    /** Jumlah pekerjaan di setiap tab, untuk angka di tab. Kosong sebelum jawaban pertama. */
    val jumlahPerTab: Map<TabAntreanDesain, Int> = emptyMap(),
    val kursor: String? = null,
    val memuat: Boolean = true,
    val memuatBerikutnya: Boolean = false,
    val galat: Boolean = false,
    val pesanGalat: String? = null
)

/**
 * Antrean desain per tab (TASK-055, DSN-02). [hanyaSayaAwal] menyaring pekerjaan desainer yang sedang masuk; Owner
 * dan Admin bawaannya melihat semua.
 */
class AntreanDesainViewModel(private val repositori: DesainRepository, hanyaSayaAwal: Boolean = false) :
    ViewModel() {
    private val _keadaan = MutableStateFlow(KeadaanAntreanDesain(hanyaSaya = hanyaSayaAwal))
    val keadaan: StateFlow<KeadaanAntreanDesain> = _keadaan.asStateFlow()
    private var tugas: Job? = null

    init {
        muat()
    }

    fun pilihTab(tab: TabAntreanDesain) {
        if (tab == _keadaan.value.tab) return
        _keadaan.update { it.copy(tab = tab) }
        muat()
    }

    fun ubahHanyaSaya(hanyaSaya: Boolean) {
        _keadaan.update { it.copy(hanyaSaya = hanyaSaya) }
        muat()
    }

    fun muat() {
        tugas?.cancel()
        val k = _keadaan.value
        tugas = viewModelScope.launch {
            _keadaan.update { it.copy(memuat = true, galat = false, pesanGalat = null, item = emptyList()) }
            when (val hasil = repositori.antrean(k.tab, k.hanyaSaya, null)) {
                is HasilData.Berhasil -> _keadaan.update {
                    it.copy(
                        item = hasil.data.pekerjaan,
                        jumlahPerTab = hasil.data.jumlahPerTab,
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
            when (val hasil = repositori.antrean(k.tab, k.hanyaSaya, kursor)) {
                is HasilData.Berhasil -> _keadaan.update {
                    it.copy(
                        item = (it.item + hasil.data.pekerjaan).distinctBy { d -> d.id },
                        kursor = hasil.data.kursorBerikutnya,
                        memuatBerikutnya = false
                    )
                }
                is HasilData.Galat -> _keadaan.update { it.copy(memuatBerikutnya = false) }
            }
        }
    }
}
