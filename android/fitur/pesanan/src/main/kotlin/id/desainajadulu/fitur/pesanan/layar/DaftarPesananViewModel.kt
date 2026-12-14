package id.desainajadulu.fitur.pesanan.layar

import androidx.lifecycle.SavedStateHandle
import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import id.desainajadulu.core.data.HasilData
import id.desainajadulu.core.data.pesanan.KueriDaftarPesanan
import id.desainajadulu.core.data.pesanan.PenanggungJawab
import id.desainajadulu.core.data.pesanan.PesananRepository
import id.desainajadulu.core.data.pesanan.RingkasPesanan
import id.desainajadulu.core.desain.komponen.StatusPesanan
import id.desainajadulu.fitur.pesanan.model.SaringanPesanan
import kotlinx.coroutines.Job
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.combine
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch

/** Isi daftar dari server. Galat `null` berarti pemuatan terakhir berhasil. */
data class KeadaanDaftarPesanan(
    val pesanan: List<RingkasPesanan> = emptyList(),
    val pilihanPenanggungJawab: List<PenanggungJawab> = emptyList(),
    val memuat: Boolean = true,
    val menyegarkan: Boolean = false,
    /** Pesan galat dari server, atau kode galat klien bila pesannya kosong. */
    val galat: String? = null,
    /** Kueri yang menghasilkan [pesanan]; layar memakainya untuk tahu kapan hasil saringan baru sudah tiba. */
    val kueri: KueriDaftarPesanan? = null
)

/**
 * Daftar pesanan (PSN-09). Saringan, kata pencarian, dan posisi gulir disimpan di [SavedStateHandle] milik entri
 * Navigation, bukan `rememberSaveable`, karena keadaan layar yang sedang tertutup detail harus tetap pulih setelah
 * aplikasi dimatikan sistem (`docs/desain/komponen-dan-navigasi.md` bagian 3.2).
 */
class DaftarPesananViewModel(private val repositori: PesananRepository, private val penyimpan: SavedStateHandle) :
    ViewModel() {
    private val status: StateFlow<StatusPesanan?> = penyimpan.getStateFlow(KUNCI_STATUS, null)
    private val jalur: StateFlow<String?> = penyimpan.getStateFlow(KUNCI_JALUR, null)
    private val penanggungJawab: StateFlow<String?> = penyimpan.getStateFlow(KUNCI_PJ, null)
    private val tenggat: StateFlow<String?> = penyimpan.getStateFlow(KUNCI_TENGGAT, null)
    private val terlambat: StateFlow<Boolean> = penyimpan.getStateFlow(KUNCI_TERLAMBAT, false)

    private val _saringan = MutableStateFlow(bacaSaringan())
    val saringan: StateFlow<SaringanPesanan> = _saringan.asStateFlow()
    val pencarianAktif: StateFlow<Boolean> = penyimpan.getStateFlow(KUNCI_PENCARIAN_AKTIF, false)
    val kataCari: StateFlow<String> = penyimpan.getStateFlow(KUNCI_KATA_CARI, "")

    private val _keadaan = MutableStateFlow(KeadaanDaftarPesanan())
    val keadaan: StateFlow<KeadaanDaftarPesanan> = _keadaan.asStateFlow()
    private var muatan: Job? = null

    /** Posisi gulir terakhir: indeks item teratas dan geserannya dalam piksel. */
    val posisiGulir: Pair<Int, Int>
        get() = (penyimpan[KUNCI_INDEKS_GULIR] ?: 0) to (penyimpan[KUNCI_GESER_GULIR] ?: 0)

    init {
        viewModelScope.launch {
            combine(status, jalur, penanggungJawab, tenggat, terlambat) { s, j, p, t, l ->
                SaringanPesanan(s, j, p, t, l)
            }.combine(kataCari) { s, k -> s to k }.collect { (s, k) ->
                _saringan.value = s
                muat(s, k, menyegarkan = false)
            }
        }
    }

    private fun bacaSaringan() = SaringanPesanan(
        penyimpan[KUNCI_STATUS],
        penyimpan[KUNCI_JALUR],
        penyimpan[KUNCI_PJ],
        penyimpan[KUNCI_TENGGAT],
        penyimpan[KUNCI_TERLAMBAT] ?: false
    )

    /** Tarik untuk segarkan, atau memuat ulang diam-diam saat kembali dari detail. */
    fun segarkan(tampilkanIndikator: Boolean = true) = muat(_saringan.value, kataCari.value, tampilkanIndikator)

    private fun muat(s: SaringanPesanan, kata: String, menyegarkan: Boolean) {
        muatan?.cancel()
        muatan = viewModelScope.launch {
            _keadaan.update { it.copy(memuat = it.pesanan.isEmpty(), menyegarkan = menyegarkan) }
            val kueri = s.keKueri(kata)
            val hasil = repositori.daftar(kueri)
            _keadaan.update {
                when (hasil) {
                    is HasilData.Berhasil -> KeadaanDaftarPesanan(
                        pesanan = hasil.data.pesanan,
                        pilihanPenanggungJawab = hasil.data.pilihanPenanggungJawab,
                        memuat = false,
                        kueri = kueri
                    )
                    is HasilData.Galat -> it.copy(
                        memuat = false,
                        menyegarkan = false,
                        galat = hasil.pesan ?: hasil.kode
                    )
                }
            }
        }
    }

    /** Mengganti seluruh saringan; tiap nilai disimpan di [SavedStateHandle] lalu daftar dimuat ulang. */
    fun aturSaringan(baru: SaringanPesanan) {
        penyimpan[KUNCI_STATUS] = baru.status
        penyimpan[KUNCI_JALUR] = baru.jalur
        penyimpan[KUNCI_PJ] = baru.penanggungJawab
        penyimpan[KUNCI_TENGGAT] = baru.tenggat
        penyimpan[KUNCI_TERLAMBAT] = baru.terlambat
    }

    fun hapusSaringan() = aturSaringan(SaringanPesanan())

    /** Membuka pencarian dan mengingat posisi daftar agar bisa kembali ke posisi semula. */
    fun bukaPencarian(indeksSekarang: Int) {
        penyimpan[KUNCI_INDEKS_SEBELUM_CARI] = indeksSekarang
        penyimpan[KUNCI_PENCARIAN_AKTIF] = true
    }

    fun ubahKataCari(kata: String) {
        penyimpan[KUNCI_KATA_CARI] = kata
    }

    /** Menutup pencarian dan mengembalikan indeks daftar sebelum pencarian dibuka. */
    fun tutupPencarian(): Int {
        penyimpan[KUNCI_PENCARIAN_AKTIF] = false
        penyimpan[KUNCI_KATA_CARI] = ""
        return penyimpan[KUNCI_INDEKS_SEBELUM_CARI] ?: 0
    }

    fun simpanPosisiGulir(indeks: Int, geser: Int) {
        penyimpan[KUNCI_INDEKS_GULIR] = indeks
        penyimpan[KUNCI_GESER_GULIR] = geser
    }

    private companion object {
        const val KUNCI_STATUS = "saringan"
        const val KUNCI_JALUR = "saringan_jalur"
        const val KUNCI_PJ = "saringan_pj"
        const val KUNCI_TENGGAT = "saringan_tenggat"
        const val KUNCI_TERLAMBAT = "saringan_terlambat"
        const val KUNCI_PENCARIAN_AKTIF = "pencarian_aktif"
        const val KUNCI_KATA_CARI = "kata_cari"
        const val KUNCI_INDEKS_SEBELUM_CARI = "indeks_sebelum_cari"
        const val KUNCI_INDEKS_GULIR = "indeks_gulir"
        const val KUNCI_GESER_GULIR = "geser_gulir"
    }
}
