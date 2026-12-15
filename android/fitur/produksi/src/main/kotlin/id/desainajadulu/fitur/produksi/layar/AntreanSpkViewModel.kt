package id.desainajadulu.fitur.produksi.layar

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import id.desainajadulu.core.data.HasilData
import id.desainajadulu.core.data.spk.RingkasSpk
import id.desainajadulu.core.data.spk.SpkRepository
import id.desainajadulu.core.data.spk.TabAntreanSpk
import kotlinx.coroutines.Job
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch

data class KeadaanAntreanSpk(
    /** `null` sebelum jawaban pertama: server memilih tab pertama yang tersedia untuk peran pelaku. */
    val tab: TabAntreanSpk? = null,
    val tabTersedia: List<TabAntreanSpk> = emptyList(),
    val hanyaSaya: Boolean = false,
    val item: List<RingkasSpk> = emptyList(),
    val jumlahPerTab: Map<TabAntreanSpk, Int> = emptyMap(),
    val kursor: String? = null,
    val memuat: Boolean = true,
    val memuatBerikutnya: Boolean = false,
    val galat: Boolean = false,
    val pesanGalat: String? = null,
    /** Foto progres yang belum sampai server, per SPK, untuk tanda di kartu. */
    val fotoTertunda: Map<String, FotoTertunda> = emptyMap()
)

/**
 * Antrean SPK per tab (TASK-056, SPK-03): Cetak urut tenggat, Proyek dikelompokkan per tahap aktif, dan Tertahan.
 * Tab yang tampil dari server sesuai peran pelaku.
 */
class AntreanSpkViewModel(
    private val repositori: SpkRepository,
    private val antreanFoto: AntreanFotoProgres? = null,
    hanyaSayaAwal: Boolean = false
) : ViewModel() {
    private val _keadaan = MutableStateFlow(KeadaanAntreanSpk(hanyaSaya = hanyaSayaAwal))
    val keadaan: StateFlow<KeadaanAntreanSpk> = _keadaan.asStateFlow()
    private var tugas: Job? = null

    init {
        muat()
    }

    fun pilihTab(tab: TabAntreanSpk) {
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
            val foto = antreanFoto?.tertunda().orEmpty()
            when (val hasil = repositori.antrean(k.tab, k.hanyaSaya, null)) {
                is HasilData.Berhasil -> _keadaan.update {
                    it.copy(
                        tab = hasil.data.tab,
                        tabTersedia = hasil.data.tabTersedia,
                        item = hasil.data.spk,
                        jumlahPerTab = hasil.data.jumlahPerTab,
                        kursor = hasil.data.kursorBerikutnya,
                        memuat = false,
                        fotoTertunda = foto
                    )
                }
                is HasilData.Galat -> _keadaan.update {
                    it.copy(memuat = false, galat = true, pesanGalat = hasil.pesan, fotoTertunda = foto)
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
                        item = (it.item + hasil.data.spk).distinctBy { s -> s.id },
                        kursor = hasil.data.kursorBerikutnya,
                        memuatBerikutnya = false
                    )
                }
                is HasilData.Galat -> _keadaan.update { it.copy(memuatBerikutnya = false) }
            }
        }
    }
}

/** Baris daftar antrean: judul kelompok tahap (tab Proyek) atau kartu SPK. */
sealed interface BarisAntreanSpk {
    val kunci: String

    data class Kelompok(val nama: String?, val jumlah: Int) : BarisAntreanSpk {
        override val kunci = "kelompok-${nama.orEmpty()}"
    }

    data class Kartu(val spk: RingkasSpk) : BarisAntreanSpk {
        override val kunci = spk.id
    }
}

/**
 * Tab Proyek dikelompokkan per tahap aktif (SPK-03), urut kemunculan pertama agar urutan tenggat server tetap
 * terjaga di dalam kelompok; tab lain tampil rata.
 */
fun barisAntrean(tab: TabAntreanSpk?, item: List<RingkasSpk>): List<BarisAntreanSpk> =
    if (tab != TabAntreanSpk.PROYEK) {
        item.map { BarisAntreanSpk.Kartu(it) }
    } else {
        item.groupBy { it.tahapAktif?.nama }.flatMap { (nama, isi) ->
            listOf(BarisAntreanSpk.Kelompok(nama, isi.size)) + isi.map { BarisAntreanSpk.Kartu(it) }
        }
    }
