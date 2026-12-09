package id.desainajadulu.fitur.katalog

import androidx.lifecycle.SavedStateHandle
import androidx.lifecycle.ViewModel
import androidx.lifecycle.ViewModelProvider
import androidx.lifecycle.createSavedStateHandle
import androidx.lifecycle.viewModelScope
import androidx.lifecycle.viewmodel.initializer
import androidx.lifecycle.viewmodel.viewModelFactory
import id.desainajadulu.core.data.katalog.Jalur
import id.desainajadulu.core.data.katalog.KatalogRepository
import id.desainajadulu.core.data.katalog.Produk
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.launch

/** Produk yang cocok dengan saringan; `null` berarti semua. */
fun saringProduk(produk: List<Produk>, jalur: Jalur?, kategori: String?): List<Produk> = produk.filter {
    (jalur == null || it.jalur == jalur) && (kategori == null || it.kategori == kategori)
}

/** Kategori yang ada di [jalur] (atau semua jalur), tanpa duplikat, urut seperti katalog. */
fun daftarKategori(produk: List<Produk>, jalur: Jalur?): List<String> =
    saringProduk(produk, jalur, null).map { it.kategori }.distinct()

/**
 * Daftar produk katalog dengan saringan jalur dan kategori (F-018).
 *
 * Saringan dan posisi gulir disimpan di [SavedStateHandle] milik entri Navigation sehingga pulih setelah kembali
 * dari detail, pindah menu, putar layar, atau aplikasi dimatikan sistem (`komponen-dan-navigasi.md` 3.1, 3.2).
 */
class DaftarProdukViewModel(private val repositori: KatalogRepository, private val penyimpan: SavedStateHandle) :
    ViewModel() {
    private val _keadaan = MutableStateFlow<KeadaanData<List<Produk>>>(KeadaanData.Memuat)
    val keadaan: StateFlow<KeadaanData<List<Produk>>> = _keadaan.asStateFlow()

    private val _menyegarkan = MutableStateFlow(false)
    val menyegarkan: StateFlow<Boolean> = _menyegarkan.asStateFlow()

    // Disimpan sebagai nama enum agar aman di Bundle; dibaca ulang saat aplikasi dipulihkan.
    private val _jalur = MutableStateFlow(penyimpan.get<String>(KUNCI_JALUR)?.let(Jalur::valueOf))
    val jalur: StateFlow<Jalur?> = _jalur.asStateFlow()

    val kategori: StateFlow<String?> = penyimpan.getStateFlow(KUNCI_KATEGORI, null)

    /** Posisi gulir terakhir: indeks item teratas dan geserannya dalam piksel. */
    val posisiGulir: Pair<Int, Int>
        get() = (penyimpan[KUNCI_INDEKS_GULIR] ?: 0) to (penyimpan[KUNCI_GESER_GULIR] ?: 0)

    init {
        muat()
    }

    /** Muat ulang dari awal, misalnya setelah galat. */
    fun muatUlang() {
        _keadaan.value = KeadaanData.Memuat
        muat()
    }

    /** Tarik untuk segarkan: daftar lama tetap tampil sampai data baru datang. */
    fun segarkan() {
        if (_menyegarkan.value) return
        _menyegarkan.value = true
        viewModelScope.launch {
            val hasil = repositori.daftarProduk().keKeadaan { it.produk }
            // Galat saat menyegarkan tidak menghapus daftar yang sudah tampil.
            if (hasil is KeadaanData.Berhasil || _keadaan.value !is KeadaanData.Berhasil) _keadaan.value = hasil
            _menyegarkan.value = false
        }
    }

    fun pilihJalur(jalur: Jalur?) {
        _jalur.value = jalur
        penyimpan[KUNCI_JALUR] = jalur?.name
        val produk = (_keadaan.value as? KeadaanData.Berhasil)?.data.orEmpty()
        val kategoriSekarang = kategori.value
        if (kategoriSekarang != null && kategoriSekarang !in daftarKategori(produk, jalur)) {
            penyimpan[KUNCI_KATEGORI] = null
        }
    }

    fun pilihKategori(kategori: String?) {
        penyimpan[KUNCI_KATEGORI] = kategori
    }

    fun hapusSaringan() {
        _jalur.value = null
        penyimpan[KUNCI_JALUR] = null
        penyimpan[KUNCI_KATEGORI] = null
    }

    fun simpanPosisiGulir(indeks: Int, geser: Int) {
        penyimpan[KUNCI_INDEKS_GULIR] = indeks
        penyimpan[KUNCI_GESER_GULIR] = geser
    }

    private fun muat() {
        viewModelScope.launch { _keadaan.value = repositori.daftarProduk().keKeadaan { it.produk } }
    }

    companion object {
        private const val KUNCI_JALUR = "jalur"
        private const val KUNCI_KATEGORI = "kategori"
        private const val KUNCI_INDEKS_GULIR = "indeks_gulir"
        private const val KUNCI_GESER_GULIR = "geser_gulir"

        fun pabrik(repositori: KatalogRepository): ViewModelProvider.Factory = viewModelFactory {
            initializer { DaftarProdukViewModel(repositori, createSavedStateHandle()) }
        }
    }
}

/** Detail satu produk: MOQ, estimasi pengerjaan, varian, dan harga (F-018). */
class DetailProdukViewModel(private val repositori: KatalogRepository, private val produkId: String) : ViewModel() {
    private val _keadaan = MutableStateFlow<KeadaanData<Produk>>(KeadaanData.Memuat)
    val keadaan: StateFlow<KeadaanData<Produk>> = _keadaan.asStateFlow()

    init {
        muat()
    }

    fun muatUlang() {
        _keadaan.value = KeadaanData.Memuat
        muat()
    }

    private fun muat() {
        viewModelScope.launch { _keadaan.value = repositori.detailProduk(produkId).keKeadaan { it.produk } }
    }

    companion object {
        fun pabrik(repositori: KatalogRepository, produkId: String): ViewModelProvider.Factory = viewModelFactory {
            initializer { DetailProdukViewModel(repositori, produkId) }
        }
    }
}
