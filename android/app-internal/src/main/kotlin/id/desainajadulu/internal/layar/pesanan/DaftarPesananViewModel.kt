package id.desainajadulu.internal.layar.pesanan

import androidx.lifecycle.SavedStateHandle
import androidx.lifecycle.ViewModel
import id.desainajadulu.core.desain.komponen.StatusPesanan
import kotlinx.coroutines.flow.StateFlow

/**
 * Keadaan daftar pesanan: saringan, pencarian, dan posisi gulir.
 *
 * Disimpan di [SavedStateHandle] milik entri Navigation, bukan `rememberSaveable`, karena keadaan layar
 * yang sedang tertutup layar lain (daftar di bawah detail) harus tetap pulih setelah aplikasi dimatikan
 * sistem (`docs/desain/komponen-dan-navigasi.md` bagian 3.2).
 */
class DaftarPesananViewModel(private val penyimpan: SavedStateHandle) : ViewModel() {
    val saringan: StateFlow<StatusPesanan?> = penyimpan.getStateFlow(KUNCI_SARINGAN, null)
    val pencarianAktif: StateFlow<Boolean> = penyimpan.getStateFlow(KUNCI_PENCARIAN_AKTIF, false)
    val kataCari: StateFlow<String> = penyimpan.getStateFlow(KUNCI_KATA_CARI, "")

    /** Posisi gulir terakhir: indeks item teratas dan geserannya dalam piksel. */
    val posisiGulir: Pair<Int, Int>
        get() = (penyimpan[KUNCI_INDEKS_GULIR] ?: 0) to (penyimpan[KUNCI_GESER_GULIR] ?: 0)

    fun pilihSaringan(status: StatusPesanan?) {
        penyimpan[KUNCI_SARINGAN] = status
    }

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
        const val KUNCI_SARINGAN = "saringan"
        const val KUNCI_PENCARIAN_AKTIF = "pencarian_aktif"
        const val KUNCI_KATA_CARI = "kata_cari"
        const val KUNCI_INDEKS_SEBELUM_CARI = "indeks_sebelum_cari"
        const val KUNCI_INDEKS_GULIR = "indeks_gulir"
        const val KUNCI_GESER_GULIR = "geser_gulir"
    }
}
