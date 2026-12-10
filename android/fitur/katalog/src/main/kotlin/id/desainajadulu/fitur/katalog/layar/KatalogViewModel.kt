package id.desainajadulu.fitur.katalog.layar

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import id.desainajadulu.core.data.HasilData
import id.desainajadulu.core.data.katalog.FakeKatalogRepository
import id.desainajadulu.core.data.katalog.KatalogRepository
import id.desainajadulu.core.data.katalog.ProdukKatalog
import id.desainajadulu.core.data.katalog.VarianProdukKatalog
import id.desainajadulu.fitur.katalog.model.HasilKalkulator
import id.desainajadulu.fitur.katalog.model.KalkulatorHarga
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch

enum class FilterJalur {
    SEMUA,
    CETAK,
    PROYEK
}

enum class BidangKalkulator {
    PANJANG,
    LEBAR,
    JUMLAH
}

data class KeadaanKatalog(
    val sedangMemuat: Boolean = true,
    val galatMuat: String? = null,
    val semuaProduk: List<ProdukKatalog> = emptyList(),
    val produkTersaring: List<ProdukKatalog> = emptyList(),
    val jalurDipilih: FilterJalur = FilterJalur.SEMUA,
    val kategoriDipilih: String? = null,
    val daftarKategori: List<String> = emptyList(),
    val kataCari: String = "",
    val produkDipilih: ProdukKatalog? = null,
    val varianDipilih: VarianProdukKatalog? = null,
    val panjangInput: String = "300",
    val lebarInput: String = "100",
    val jumlahInput: String = "1",
    val hasilKalkulator: HasilKalkulator.Berhasil? = null,
    val galatKalkulator: String? = null
)

/**
 * Pengelola keadaan daftar produk, saring jalur/kategori, detail produk, dan kalkulator harga.
 */
class KatalogViewModel(private val repositori: KatalogRepository = FakeKatalogRepository()) : ViewModel() {
    private val _keadaan = MutableStateFlow(KeadaanKatalog())
    val keadaan: StateFlow<KeadaanKatalog> = _keadaan.asStateFlow()

    init {
        muatUlang()
    }

    fun muatUlang() {
        _keadaan.update { it.copy(sedangMemuat = true, galatMuat = null) }
        viewModelScope.launch {
            when (val hasil = repositori.daftarProduk()) {
                is HasilData.Berhasil -> {
                    val produk = hasil.data.produk
                    val kategori = produk.map { it.kategori }.distinct()
                    _keadaan.update { lama ->
                        val disaring = saringProduk(produk, lama.jalurDipilih, lama.kategoriDipilih, lama.kataCari)
                        lama.copy(
                            sedangMemuat = false,
                            galatMuat = null,
                            semuaProduk = produk,
                            daftarKategori = kategori,
                            produkTersaring = disaring
                        )
                    }
                }
                is HasilData.Galat -> {
                    _keadaan.update {
                        it.copy(
                            sedangMemuat = false,
                            galatMuat = hasil.pesan ?: "Gagal memuat katalog produk."
                        )
                    }
                }
            }
        }
    }

    fun ubahSaring(
        jalur: FilterJalur = _keadaan.value.jalurDipilih,
        kategori: String? = _keadaan.value.kategoriDipilih,
        kataCari: String = _keadaan.value.kataCari
    ) {
        _keadaan.update { lama ->
            val disaring = saringProduk(lama.semuaProduk, jalur, kategori, kataCari)
            lama.copy(
                jalurDipilih = jalur,
                kategoriDipilih = kategori,
                kataCari = kataCari,
                produkTersaring = disaring
            )
        }
    }

    fun aturUlangSaring() {
        ubahSaring(jalur = FilterJalur.SEMUA, kategori = null, kataCari = "")
    }

    fun pilihProduk(produk: ProdukKatalog) {
        _keadaan.update {
            it.copy(
                produkDipilih = produk,
                varianDipilih = produk.varian.firstOrNull(),
                panjangInput = "300",
                lebarInput = "100",
                jumlahInput = produk.moq.toString(),
                hasilKalkulator = null,
                galatKalkulator = null
            )
        }
    }

    fun tutupDetail() {
        _keadaan.update {
            it.copy(produkDipilih = null, varianDipilih = null, hasilKalkulator = null, galatKalkulator = null)
        }
    }

    fun pilihVarian(varian: VarianProdukKatalog) {
        _keadaan.update {
            it.copy(varianDipilih = varian, hasilKalkulator = null, galatKalkulator = null)
        }
    }

    fun ubahBidang(bidang: BidangKalkulator, teks: String) {
        val angka = teks.filter { it.isDigit() }
        _keadaan.update { lama ->
            val diperbarui = when (bidang) {
                BidangKalkulator.PANJANG -> lama.copy(panjangInput = angka)
                BidangKalkulator.LEBAR -> lama.copy(lebarInput = angka)
                BidangKalkulator.JUMLAH -> lama.copy(jumlahInput = angka)
            }
            diperbarui.copy(hasilKalkulator = null, galatKalkulator = null)
        }
    }

    fun geserJumlah(naik: Boolean) {
        val k = _keadaan.value
        val produk = k.produkDipilih ?: return
        val saatIni = k.jumlahInput.toIntOrNull() ?: if (naik) 0 else produk.moq
        val baru = if (naik) saatIni + produk.kelipatanOrder else (saatIni - produk.kelipatanOrder).coerceAtLeast(1)
        ubahBidang(BidangKalkulator.JUMLAH, baru.toString())
    }

    fun hitungHarga() {
        val k = _keadaan.value
        val produk = k.produkDipilih ?: return
        val varian = k.varianDipilih ?: return
        val jumlah = k.jumlahInput.toIntOrNull()
        if (jumlah == null || jumlah < 1) {
            _keadaan.update {
                it.copy(hasilKalkulator = null, galatKalkulator = "Jumlah wajib berupa angka bulat minimal 1.")
            }
        } else {
            val hasil = KalkulatorHarga.hitung(
                produk = produk,
                varian = varian,
                jumlah = jumlah,
                panjangCm = k.panjangInput.toIntOrNull(),
                lebarCm = k.lebarInput.toIntOrNull()
            )
            _keadaan.update { lama ->
                when (hasil) {
                    is HasilKalkulator.Berhasil -> lama.copy(hasilKalkulator = hasil, galatKalkulator = null)
                    is HasilKalkulator.Gagal -> lama.copy(hasilKalkulator = null, galatKalkulator = hasil.pesan)
                }
            }
        }
    }
}

private fun saringProduk(
    semua: List<ProdukKatalog>,
    jalur: FilterJalur,
    kategori: String?,
    kataCari: String
): List<ProdukKatalog> {
    val kueri = kataCari.trim().lowercase()
    return semua.filter { p ->
        val cocokJalur = when (jalur) {
            FilterJalur.SEMUA -> true
            FilterJalur.CETAK -> p.jalur == "CETAK"
            FilterJalur.PROYEK -> p.jalur == "PROYEK"
        }
        val cocokKategori = kategori == null || p.kategori == kategori
        val cocokCari = kueri.isEmpty() ||
            p.kode.lowercase().contains(kueri) ||
            p.nama.lowercase().contains(kueri) ||
            p.kategori.lowercase().contains(kueri)
        cocokJalur && cocokKategori && cocokCari
    }
}
