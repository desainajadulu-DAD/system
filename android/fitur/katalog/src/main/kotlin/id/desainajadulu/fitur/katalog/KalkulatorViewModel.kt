package id.desainajadulu.fitur.katalog

import androidx.annotation.StringRes
import androidx.lifecycle.SavedStateHandle
import androidx.lifecycle.ViewModel
import androidx.lifecycle.ViewModelProvider
import androidx.lifecycle.createSavedStateHandle
import androidx.lifecycle.viewModelScope
import androidx.lifecycle.viewmodel.initializer
import androidx.lifecycle.viewmodel.viewModelFactory
import id.desainajadulu.core.data.HasilData
import id.desainajadulu.core.data.katalog.KatalogRepository
import id.desainajadulu.core.data.katalog.MetodeHarga
import id.desainajadulu.core.data.katalog.PermintaanHitungHarga
import id.desainajadulu.core.data.katalog.Produk
import id.desainajadulu.core.data.katalog.Ukuran
import id.desainajadulu.core.data.katalog.Varian
import kotlinx.coroutines.Job
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.launch

/** Batas isian sama dengan skema permintaan kontrak `katalog/hitungHarga` (bukan angka bisnis). */
internal const val UKURAN_MAKSIMAL_CM = 10_000
internal const val JUMLAH_MAKSIMAL = 1_000_000
private const val DIGIT_UKURAN = 5
private const val DIGIT_JUMLAH = 7

/**
 * Kalkulator harga satu produk (F-020, MST-07). Harga selalu dihitung repositori (server, atau kalkulator contoh
 * di tahap frontend), jadi angka di HP sama dengan angka server. HP hanya memeriksa isian kosong dan batas kontrak
 * agar pengguna tidak menunggu jawaban server untuk kesalahan yang jelas.
 *
 * Varian dan isian disimpan di [SavedStateHandle] agar pulih setelah layar diputar atau aplikasi dimatikan sistem.
 */
class KalkulatorViewModel(
    private val repositori: KatalogRepository,
    private val produkId: String,
    private val penyimpan: SavedStateHandle
) : ViewModel() {
    private val _keadaanProduk = MutableStateFlow<KeadaanData<Produk>>(KeadaanData.Memuat)
    val keadaanProduk: StateFlow<KeadaanData<Produk>> = _keadaanProduk.asStateFlow()

    val varianId: StateFlow<String?> = penyimpan.getStateFlow(KUNCI_VARIAN, null)
    val lebar: StateFlow<String> = penyimpan.getStateFlow(KUNCI_LEBAR, "")
    val tinggi: StateFlow<String> = penyimpan.getStateFlow(KUNCI_TINGGI, "")
    val jumlah: StateFlow<String> = penyimpan.getStateFlow(KUNCI_JUMLAH, "")

    private val _hasil = MutableStateFlow<KeadaanHitung>(KeadaanHitung.Kosong)
    val hasil: StateFlow<KeadaanHitung> = _hasil.asStateFlow()

    private var tugasHitung: Job? = null

    init {
        muat()
    }

    fun muatUlang() {
        _keadaanProduk.value = KeadaanData.Memuat
        muat()
    }

    fun pilihVarian(id: String) {
        if (id == varianId.value) return
        penyimpan[KUNCI_VARIAN] = id
        bersihkanHasil()
    }

    fun ubahLebar(teks: String) = ubah(KUNCI_LEBAR, saringAngka(teks, DIGIT_UKURAN))

    fun ubahTinggi(teks: String) = ubah(KUNCI_TINGGI, saringAngka(teks, DIGIT_UKURAN))

    fun ubahJumlah(teks: String) = ubah(KUNCI_JUMLAH, saringAngka(teks, DIGIT_JUMLAH))

    /** Varian yang sedang dipilih, atau `null` selama produk belum termuat. */
    fun varianTerpilih(): Varian? {
        val produk = (keadaanProduk.value as? KeadaanData.Berhasil)?.data ?: return null
        return produk.varian.firstOrNull { it.id == varianId.value }
    }

    fun hitung() {
        val varian = varianTerpilih()
        val harga = varian?.harga ?: return
        val perM2 = harga.metode == MetodeHarga.PER_M2
        val galat = periksaIsian(perM2, lebar.value, tinggi.value, jumlah.value)
        if (galat != null) {
            _hasil.value = galat
        } else {
            // Isian sudah diperiksa: hanya digit, tidak kosong, dan di dalam batas kontrak.
            val ukuran = if (perM2) Ukuran(lebar.value.toInt(), tinggi.value.toInt()) else null
            kirim(PermintaanHitungHarga(varian.id, jumlah.value.toInt(), ukuran))
        }
    }

    private fun kirim(permintaan: PermintaanHitungHarga) {
        tugasHitung?.cancel()
        _hasil.value = KeadaanHitung.Menghitung
        tugasHitung =
            viewModelScope.launch {
                _hasil.value =
                    when (val jawaban = repositori.hitungHarga(permintaan)) {
                        is HasilData.Berhasil -> KeadaanHitung.Berhasil(jawaban.data.hitungan)
                        is HasilData.Galat -> KeadaanHitung.Galat(
                            jawaban.kode,
                            jawaban.pesan,
                            null,
                            bidangUntuk(jawaban.kode)
                        )
                    }
            }
    }

    private fun ubah(kunci: String, nilai: String) {
        if (penyimpan.get<String>(kunci) == nilai) return
        penyimpan[kunci] = nilai
        bersihkanHasil()
    }

    /** Hasil lama tidak boleh tampil untuk isian yang sudah berubah. */
    private fun bersihkanHasil() {
        tugasHitung?.cancel()
        _hasil.value = KeadaanHitung.Kosong
    }

    private fun muat() {
        viewModelScope.launch {
            val keadaan = repositori.detailProduk(produkId).keKeadaan { it.produk }
            if (keadaan is KeadaanData.Berhasil && varianId.value == null) {
                // Bawaan: varian pertama yang sudah punya harga resmi, agar kalkulator langsung bisa dipakai.
                val bawaan = keadaan.data.varian.firstOrNull { it.harga != null } ?: keadaan.data.varian.first()
                penyimpan[KUNCI_VARIAN] = bawaan.id
            }
            _keadaanProduk.value = keadaan
        }
    }

    companion object {
        private const val KUNCI_VARIAN = "varian"
        private const val KUNCI_LEBAR = "lebar"
        private const val KUNCI_TINGGI = "tinggi"
        private const val KUNCI_JUMLAH = "jumlah"

        private fun bidangUntuk(kode: String): BidangGalat = when (kode) {
            "JUMLAH_DI_BAWAH_MOQ", "JUMLAH_BUKAN_KELIPATAN" -> BidangGalat.JUMLAH
            else -> BidangGalat.UMUM
        }

        fun pabrik(repositori: KatalogRepository, produkId: String): ViewModelProvider.Factory = viewModelFactory {
            initializer { KalkulatorViewModel(repositori, produkId, createSavedStateHandle()) }
        }
    }
}

/** Galat isian yang jelas tanpa bertanya ke server, atau `null` bila isian sah. */
private fun periksaIsian(perM2: Boolean, lebar: String, tinggi: String, jumlah: String): KeadaanHitung.Galat? {
    val lebarCm = lebar.toIntOrNull() ?: 0
    val tinggiCm = tinggi.toIntOrNull() ?: 0
    val jumlahIsi = jumlah.toIntOrNull() ?: 0
    return when {
        perM2 && (lebarCm < 1 || tinggiCm < 1) ->
            galatIsian(R.string.kalkulator_galat_ukuran_kosong, BidangGalat.UKURAN)
        perM2 && (lebarCm > UKURAN_MAKSIMAL_CM || tinggiCm > UKURAN_MAKSIMAL_CM) ->
            galatIsian(R.string.kalkulator_galat_ukuran_maksimal, BidangGalat.UKURAN)
        jumlahIsi < 1 -> galatIsian(R.string.kalkulator_galat_jumlah_kosong, BidangGalat.JUMLAH)
        jumlahIsi > JUMLAH_MAKSIMAL -> galatIsian(R.string.kalkulator_galat_jumlah_maksimal, BidangGalat.JUMLAH)
        else -> null
    }
}

private fun galatIsian(@StringRes pesan: Int, bidang: BidangGalat) =
    KeadaanHitung.Galat(KODE_ISIAN_TIDAK_SAH, null, pesan, bidang)
