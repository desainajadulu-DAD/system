package id.desainajadulu.fitur.pesanan.layar

import androidx.lifecycle.SavedStateHandle
import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import id.desainajadulu.core.data.HasilData
import id.desainajadulu.core.data.pesanan.OrangPesanan
import id.desainajadulu.core.data.pesanan.PesananRepository
import id.desainajadulu.core.data.pesanan.RingkasanPesanan
import id.desainajadulu.core.data.pesanan.SaringanPesanan
import kotlinx.coroutines.Job
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch

/** Jeda setelah staf berhenti mengetik sebelum pencarian dikirim. */
const val JEDA_CARI_PESANAN_MS = 300L

data class KeadaanDaftarPesanan(
    val memuat: Boolean = true,
    /** Tarik untuk segarkan sedang berjalan; isi lama tetap tampil. */
    val menyegarkan: Boolean = false,
    val pesanan: List<RingkasanPesanan> = emptyList(),
    val penanggungJawab: List<OrangPesanan> = emptyList(),
    val galat: HasilData.Galat? = null
)

/**
 * Daftar pesanan (PSN-09): saringan status, jalur, penanggung jawab, tenggat, terlambat, dan pencarian.
 *
 * Saringan, pencarian, dan posisi gulir disimpan di [SavedStateHandle] milik entri Navigation, bukan
 * `rememberSaveable`, karena keadaan daftar yang tertutup layar detail harus tetap pulih setelah aplikasi dimatikan
 * sistem (`docs/desain/komponen-dan-navigasi.md` bagian 3.2). Data pesanan sendiri dimuat ulang dari server.
 */
// Satu fungsi per saringan PSN-09 ditambah pencarian dan posisi gulir; semuanya berbagi keadaan yang sama.
@Suppress("TooManyFunctions")
class DaftarPesananViewModel(
    private val penyimpan: SavedStateHandle,
    private val repositori: PesananRepository,
    private val jedaCariMs: Long = JEDA_CARI_PESANAN_MS
) : ViewModel() {
    private val _keadaan = MutableStateFlow(KeadaanDaftarPesanan())
    val keadaan: StateFlow<KeadaanDaftarPesanan> = _keadaan.asStateFlow()
    private var pekerjaan: Job? = null

    private val _saringan = MutableStateFlow(bacaSaringan())
    val saringan: StateFlow<SaringanPesanan> = _saringan.asStateFlow()
    val pencarianAktif: StateFlow<Boolean> = penyimpan.getStateFlow(KUNCI_PENCARIAN_AKTIF, false)

    /** Posisi gulir terakhir: indeks item teratas dan geserannya dalam piksel. */
    val posisiGulir: Pair<Int, Int>
        get() = (penyimpan[KUNCI_INDEKS_GULIR] ?: 0) to (penyimpan[KUNCI_GESER_GULIR] ?: 0)

    /** Memuat daftar dengan saringan sekarang; isi lama tetap tampil selama memuat. */
    fun muat() {
        pekerjaan?.cancel()
        pekerjaan = viewModelScope.launch { ambil(segarkan = false) }
    }

    /** Tarik untuk segarkan. */
    fun segarkan() {
        pekerjaan?.cancel()
        pekerjaan = viewModelScope.launch { ambil(segarkan = true) }
    }

    fun pilihStatus(status: String?) = ubahSaringan { it.copy(status = status) }

    fun pilihJalur(jalur: String?) = ubahSaringan { it.copy(jalur = jalur) }

    fun pilihPenanggungJawab(id: String?) = ubahSaringan { it.copy(penanggungJawabId = id) }

    fun pilihTenggat(tenggat: String?) = ubahSaringan { it.copy(tenggat = tenggat) }

    fun ubahTerlambat(hanyaTerlambat: Boolean) = ubahSaringan { it.copy(hanyaTerlambat = hanyaTerlambat) }

    /** Menghapus semua saringan dan pencarian. */
    fun hapusSaringan() = ubahSaringan { SaringanPesanan() }

    /** Membuka pencarian dan mengingat posisi daftar agar bisa kembali ke posisi semula. */
    fun bukaPencarian(indeksSekarang: Int) {
        penyimpan[KUNCI_INDEKS_SEBELUM_CARI] = indeksSekarang
        penyimpan[KUNCI_PENCARIAN_AKTIF] = true
    }

    fun ubahKataCari(kata: String) {
        if (kata == _saringan.value.cari) return
        simpanSaringan(_saringan.value.copy(cari = kata))
        pekerjaan?.cancel()
        pekerjaan = viewModelScope.launch {
            delay(jedaCariMs)
            ambil(segarkan = false)
        }
    }

    /** Menutup pencarian dan mengembalikan indeks daftar sebelum pencarian dibuka. */
    fun tutupPencarian(): Int {
        penyimpan[KUNCI_PENCARIAN_AKTIF] = false
        ubahSaringan { it.copy(cari = "") }
        return penyimpan[KUNCI_INDEKS_SEBELUM_CARI] ?: 0
    }

    fun simpanPosisiGulir(indeks: Int, geser: Int) {
        penyimpan[KUNCI_INDEKS_GULIR] = indeks
        penyimpan[KUNCI_GESER_GULIR] = geser
    }

    private fun ubahSaringan(ubah: (SaringanPesanan) -> SaringanPesanan) {
        val baru = ubah(_saringan.value)
        if (baru == _saringan.value) return
        simpanSaringan(baru)
        muat()
    }

    private fun simpanSaringan(s: SaringanPesanan) {
        _saringan.value = s
        penyimpan[KUNCI_STATUS] = s.status
        penyimpan[KUNCI_JALUR] = s.jalur
        penyimpan[KUNCI_PJ] = s.penanggungJawabId
        penyimpan[KUNCI_TENGGAT] = s.tenggat
        penyimpan[KUNCI_TERLAMBAT] = s.hanyaTerlambat
        penyimpan[KUNCI_KATA_CARI] = s.cari
    }

    private fun bacaSaringan() = SaringanPesanan(
        status = penyimpan[KUNCI_STATUS],
        jalur = penyimpan[KUNCI_JALUR],
        penanggungJawabId = penyimpan[KUNCI_PJ],
        tenggat = penyimpan[KUNCI_TENGGAT],
        hanyaTerlambat = penyimpan[KUNCI_TERLAMBAT] ?: false,
        cari = penyimpan[KUNCI_KATA_CARI] ?: ""
    )

    private suspend fun ambil(segarkan: Boolean) {
        _keadaan.update { it.copy(memuat = !segarkan, menyegarkan = segarkan, galat = null) }
        when (val hasil = repositori.daftar(_saringan.value)) {
            is HasilData.Berhasil -> _keadaan.update {
                it.copy(
                    memuat = false,
                    menyegarkan = false,
                    pesanan = hasil.data.pesanan,
                    penanggungJawab = hasil.data.penanggungJawab
                )
            }
            is HasilData.Galat -> _keadaan.update {
                it.copy(memuat = false, menyegarkan = false, pesanan = emptyList(), galat = hasil)
            }
        }
    }

    private companion object {
        const val KUNCI_STATUS = "saringan_status"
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
