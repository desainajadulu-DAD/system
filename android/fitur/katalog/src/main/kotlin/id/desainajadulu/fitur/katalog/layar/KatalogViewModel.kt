package id.desainajadulu.fitur.katalog.layar

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import id.desainajadulu.core.data.HasilData
import id.desainajadulu.core.data.katalog.DetailProduk
import id.desainajadulu.core.data.katalog.HasilKalkulator
import id.desainajadulu.core.data.katalog.KatalogRepository
import id.desainajadulu.core.data.katalog.MasukanKalkulator
import id.desainajadulu.core.data.katalog.RingkasanProduk
import id.desainajadulu.core.data.katalog.dihitungDariLuas
import id.desainajadulu.core.data.katalog.hitungHarga
import kotlinx.coroutines.Job
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch

data class KeadaanDaftarKatalog(
    val memuat: Boolean = true,
    val semua: List<RingkasanProduk> = emptyList(),
    val galat: HasilData.Galat? = null,
    val kataCari: String = "",
    /** `null` berarti semua jalur. */
    val jalur: String? = null,
    /** `null` berarti semua kategori. */
    val kategori: String? = null
) {
    /** Kategori yang ada di jalur terpilih, urut abjad, untuk keping saringan. */
    val pilihanKategori: List<String>
        get() = semua.filter {
            jalur == null || it.produk.jalur == jalur
        }.map { it.produk.kategori }.distinct().sorted()

    val tampil: List<RingkasanProduk>
        get() {
            val kata = kataCari.trim()
            return semua.filter {
                val p = it.produk
                (jalur == null || p.jalur == jalur) &&
                    (kategori == null || p.kategori == kategori) &&
                    (
                        kata.isEmpty() ||
                            p.nama.contains(kata, ignoreCase = true) ||
                            p.kode.contains(kata, ignoreCase = true)
                        )
            }
        }

    val adaSaringan: Boolean get() = kataCari.isNotBlank() || jalur != null || kategori != null
}

/**
 * Daftar produk dua jalur (F-018). Katalog paling banyak puluhan produk, jadi saringan jalur, kategori, dan
 * pencarian dikerjakan di HP tanpa permintaan baru ke server.
 */
class DaftarKatalogViewModel(private val repositori: KatalogRepository) : ViewModel() {
    private val _keadaan = MutableStateFlow(KeadaanDaftarKatalog())
    val keadaan: StateFlow<KeadaanDaftarKatalog> = _keadaan.asStateFlow()
    private var pekerjaan: Job? = null

    fun muat() {
        pekerjaan?.cancel()
        pekerjaan = viewModelScope.launch {
            _keadaan.update { it.copy(memuat = true, galat = null) }
            when (val hasil = repositori.daftar()) {
                is HasilData.Berhasil -> _keadaan.update { it.copy(memuat = false, semua = hasil.data.produk) }
                is HasilData.Galat -> _keadaan.update { it.copy(memuat = false, semua = emptyList(), galat = hasil) }
            }
        }
    }

    fun ubahKataCari(kata: String) = _keadaan.update { it.copy(kataCari = kata) }

    /** Kategori dikosongkan bila tidak ada di jalur baru, agar daftar tidak kosong tanpa sebab. */
    fun pilihJalur(jalur: String?) = _keadaan.update {
        val baru = it.copy(jalur = jalur)
        if (baru.kategori in baru.pilihanKategori) baru else baru.copy(kategori = null)
    }

    fun pilihKategori(kategori: String?) = _keadaan.update { it.copy(kategori = kategori) }

    fun hapusSaringan() = _keadaan.update { it.copy(kataCari = "", jalur = null, kategori = null) }
}

/** Isian kalkulator sebagai teks apa adanya dari kolom; hanya berisi angka karena kolom menyaring masukan. */
data class IsianKalkulator(
    val idVarian: String? = null,
    val lebarCm: String = "",
    val tinggiCm: String = "",
    val jumlah: String = "1"
)

data class KeadaanDetailKatalog(
    val memuat: Boolean = true,
    val detail: DetailProduk? = null,
    val galat: HasilData.Galat? = null,
    val isian: IsianKalkulator = IsianKalkulator()
) {
    /** `null` selama isian belum lengkap; selain itu hasil kalkulator yang sama dengan server. */
    val hasil: HasilKalkulator? get() = detail?.let { hitungDari(it, isian) }
}

/** Detail produk (MST-07) dan kalkulator harga (F-020, MST-08). */
class DetailKatalogViewModel(private val repositori: KatalogRepository, private val kode: String) : ViewModel() {
    private val _keadaan = MutableStateFlow(KeadaanDetailKatalog())
    val keadaan: StateFlow<KeadaanDetailKatalog> = _keadaan.asStateFlow()
    private var pekerjaan: Job? = null

    fun muat() {
        pekerjaan?.cancel()
        pekerjaan = viewModelScope.launch {
            _keadaan.update { it.copy(memuat = true, galat = null) }
            when (val hasil = repositori.detail(kode)) {
                is HasilData.Berhasil -> _keadaan.update {
                    // Isian staf tetap dipertahankan saat data dimuat ulang; varian dipilih ulang bila hilang.
                    val varianAktif = hasil.data.produk.varian.filter { v -> v.aktif }.map { v -> v.id }
                    val varian = it.isian.idVarian?.takeIf { id -> id in varianAktif } ?: varianAktif.firstOrNull()
                    it.copy(memuat = false, detail = hasil.data, isian = it.isian.copy(idVarian = varian))
                }
                is HasilData.Galat -> _keadaan.update { it.copy(memuat = false, galat = hasil) }
            }
        }
    }

    fun ubahIsian(ubah: (IsianKalkulator) -> IsianKalkulator) = _keadaan.update { it.copy(isian = ubah(it.isian)) }
}

/** Menghitung hanya bila semua kolom yang diperlukan terisi; kolom kosong bukan galat. */
internal fun hitungDari(detail: DetailProduk, isian: IsianKalkulator): HasilKalkulator? {
    val idVarian = isian.idVarian ?: return null
    val jumlah = isian.jumlah.toLongOrNull()
    val masukan = if (detail.produk.dihitungDariLuas()) {
        val lebar = isian.lebarCm.toLongOrNull()
        val tinggi = isian.tinggiCm.toLongOrNull()
        if (lebar == null ||
            tinggi == null ||
            jumlah == null
        ) {
            null
        } else {
            MasukanKalkulator.Luas(idVarian, lebar, tinggi, jumlah)
        }
    } else {
        jumlah?.let { MasukanKalkulator.Jumlah(idVarian, it) }
    }
    return masukan?.let { hitungHarga(detail.produk, detail.hargaBerlaku, it) }
}
