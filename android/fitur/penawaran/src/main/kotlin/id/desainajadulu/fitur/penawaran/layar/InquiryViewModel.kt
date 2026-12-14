package id.desainajadulu.fitur.penawaran.layar

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import id.desainajadulu.core.data.HasilData
import id.desainajadulu.core.data.katalog.DetailProduk
import id.desainajadulu.core.data.katalog.KatalogRepository
import id.desainajadulu.core.data.katalog.RingkasanProduk
import id.desainajadulu.core.data.pelanggan.PelangganRepository
import id.desainajadulu.core.data.pelanggan.RingkasanPelanggan
import id.desainajadulu.core.data.penawaran.DrafInquiry
import id.desainajadulu.core.data.penawaran.DrafItemInquiry
import id.desainajadulu.core.data.penawaran.IsianItemInquiry
import id.desainajadulu.core.data.penawaran.JalurPenawaran
import id.desainajadulu.core.data.penawaran.PenawaranRepository
import id.desainajadulu.core.data.penawaran.PenyimpanDrafInquiry
import id.desainajadulu.core.data.penawaran.PermintaanBuatInquiry
import id.desainajadulu.core.data.penawaran.RingkasPelangganPenawaran
import id.desainajadulu.core.data.penawaran.SurveiLokasi
import id.desainajadulu.core.data.penawaran.UkuranCm
import id.desainajadulu.core.umum.tautanMapsBolehDisimpan
import java.util.UUID
import kotlinx.coroutines.Job
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch

const val LANGKAH_PELANGGAN = 1
const val LANGKAH_KEBUTUHAN = 2
const val LANGKAH_ITEM = 3

/** Jeda sebelum kata cari pelanggan dikirim ke server. */
const val JEDA_CARI_MS = 300L

private const val KEBUTUHAN_MIN = 10
private const val KEBUTUHAN_MAKS = 2000
private const val ALAMAT_MIN = 5
private const val ALAMAT_MAKS = 300
private const val DESKRIPSI_MIN = 2
private const val DESKRIPSI_MAKS = 300
private val POLA_JAM = Regex("""^([01]\d|2[0-3])[.:]([0-5]\d)$""")

enum class GalatIsian { WAJIB, PENDEK, TERLALU_PANJANG, TAUTAN_BUKAN_MAPS, JAM_SALAH, ANGKA_SALAH }

data class GalatInquiry(
    val pelanggan: GalatIsian? = null,
    val kanal: GalatIsian? = null,
    val jalur: GalatIsian? = null,
    val kebutuhan: GalatIsian? = null,
    val alamatSurvei: GalatIsian? = null,
    val tautanMaps: GalatIsian? = null,
    val tanggalSurvei: GalatIsian? = null,
    val jamSurvei: GalatIsian? = null,
    val item: GalatIsian? = null
) {
    fun adaDiLangkah(langkah: Int): Boolean = when (langkah) {
        LANGKAH_PELANGGAN -> pelanggan != null
        LANGKAH_KEBUTUHAN ->
            listOf(kanal, jalur, kebutuhan, alamatSurvei, tautanMaps, tanggalSurvei, jamSurvei).any { it != null }
        else -> item != null
    }
}

data class KeadaanInquiry(
    val draf: DrafInquiry = DrafInquiry(),
    /** Draf lama dipulihkan saat layar dibuka; layar memberi tahu sekali lewat snackbar. */
    val dipulihkan: Boolean = false,
    val kataCari: String = "",
    val hasilPelanggan: List<RingkasanPelanggan> = emptyList(),
    val memuatPelanggan: Boolean = false,
    val galatPelanggan: HasilData.Galat? = null,
    val katalog: List<RingkasanProduk> = emptyList(),
    val memuatKatalog: Boolean = false,
    /** Produk yang sedang dibuka di kalkulator. */
    val produk: DetailProduk? = null,
    val memuatProduk: Boolean = false,
    /** Langkah yang sudah dicoba dilewati; galatnya baru ditampilkan sesudah itu. */
    val sudahDicoba: Set<Int> = emptySet(),
    val mengirim: Boolean = false,
    val galatKirim: HasilData.Galat? = null,
    /** Id inquiry yang tersimpan di server; layar lalu membuka penyusun penawaran. */
    val selesai: String? = null
) {
    val galat: GalatInquiry get() = periksaInquiry(draf)
    fun galatTampil(langkah: Int): GalatInquiry? = galat.takeIf { langkah in sudahDicoba }
}

/**
 * Formulir inquiry tiga langkah (F-030; PSN-10). Setiap perubahan disimpan ke [penyimpan] di HP, sehingga
 * kembali atau aplikasi tertutup tidak menghilangkan isian. Draf dihapus setelah inquiry tersimpan di server.
 */
// Satu fungsi publik per aksi layar; memecahnya ke kelas lain hanya memindahkan keadaan bersama.
@Suppress("TooManyFunctions")
class InquiryViewModel(
    private val repositori: PenawaranRepository,
    private val pelanggan: PelangganRepository,
    private val katalog: KatalogRepository,
    private val penyimpan: PenyimpanDrafInquiry,
    private val jedaCariMs: Long = JEDA_CARI_MS,
    private val buatKunci: () -> String = { UUID.randomUUID().toString() }
) : ViewModel() {
    private val _keadaan = MutableStateFlow(
        penyimpan.baca()?.takeUnless { it.kosong }?.let { KeadaanInquiry(draf = it, dipulihkan = true) }
            ?: KeadaanInquiry()
    )
    val keadaan: StateFlow<KeadaanInquiry> = _keadaan.asStateFlow()
    private var cari: Job? = null
    private var nomorItem = _keadaan.value.draf.item.maxOfOrNull { it.kunci } ?: 0

    init {
        cariPelanggan("")
        muatKatalog()
    }

    fun sudahMemberiTahuPemulihan() = _keadaan.update { it.copy(dipulihkan = false) }

    fun ubah(perubahan: (DrafInquiry) -> DrafInquiry) {
        val ubahan = perubahan(_keadaan.value.draf)
        val baru = if (ubahan.kunciIdempotensi == null) ubahan.copy(kunciIdempotensi = buatKunci()) else ubahan
        _keadaan.update { it.copy(draf = baru, galatKirim = null) }
        if (baru.kosong) penyimpan.hapus() else penyimpan.simpan(baru)
    }

    fun cariPelanggan(kata: String) {
        _keadaan.update { it.copy(kataCari = kata) }
        cari?.cancel()
        cari = viewModelScope.launch {
            if (kata.isNotBlank()) delay(jedaCariMs)
            _keadaan.update { it.copy(memuatPelanggan = true, galatPelanggan = null) }
            when (val hasil = pelanggan.daftar(kata.trim().ifEmpty { null }, null)) {
                is HasilData.Berhasil -> _keadaan.update {
                    it.copy(memuatPelanggan = false, hasilPelanggan = hasil.data.pelanggan)
                }
                is HasilData.Galat -> _keadaan.update { it.copy(memuatPelanggan = false, galatPelanggan = hasil) }
            }
        }
    }

    fun pilihPelanggan(p: RingkasanPelanggan?) = ubah {
        it.copy(pelanggan = p?.let { r -> RingkasPelangganPenawaran(r.id, r.nama, r.namaUsaha) })
    }

    /** Jalur dipilih atau dilepas; survei dan item yang jalurnya dilepas ikut dibersihkan. */
    fun alihJalur(jalur: String) = ubah { d ->
        val baru = if (jalur in
            d.jalur
        ) {
            d.jalur - jalur
        } else {
            JalurPenawaran.SEMUA.filter { it in d.jalur || it == jalur }
        }
        d.copy(
            jalur = baru,
            perluSurvei = d.perluSurvei && JalurPenawaran.PROYEK in baru,
            item = d.item.filter { it.jalur in baru }
        )
    }

    /** Pindah ke langkah berikutnya bila isian langkah ini benar. */
    fun lanjut() {
        val k = _keadaan.value
        val langkah = k.draf.langkah
        _keadaan.update { it.copy(sudahDicoba = it.sudahDicoba + langkah) }
        if (k.galat.adaDiLangkah(langkah)) return
        if (langkah < LANGKAH_ITEM) ubah { it.copy(langkah = langkah + 1) } else kirim()
    }

    /** Mundur satu langkah; `false` bila sudah di langkah pertama sehingga layar ditutup (draf tetap tersimpan). */
    fun mundur(): Boolean {
        val langkah = _keadaan.value.draf.langkah
        if (langkah <= LANGKAH_PELANGGAN) return false
        ubah { it.copy(langkah = langkah - 1) }
        return true
    }

    fun bukaProduk(kode: String?) {
        if (kode == null) {
            _keadaan.update { it.copy(produk = null, memuatProduk = false) }
            return
        }
        viewModelScope.launch {
            _keadaan.update { it.copy(memuatProduk = true) }
            val detail = (katalog.detail(kode) as? HasilData.Berhasil)?.data
            _keadaan.update { it.copy(memuatProduk = false, produk = detail) }
        }
    }

    fun tambahItem(item: DrafItemInquiry) {
        nomorItem += 1
        ubah { it.copy(item = it.item + item.copy(kunci = nomorItem)) }
    }

    fun hapusItem(kunci: Int) = ubah { d -> d.copy(item = d.item.filterNot { it.kunci == kunci }) }

    fun buangDraf() {
        penyimpan.hapus()
        _keadaan.update { KeadaanInquiry(hasilPelanggan = it.hasilPelanggan, katalog = it.katalog) }
    }

    private fun muatKatalog() {
        viewModelScope.launch {
            _keadaan.update { it.copy(memuatKatalog = true) }
            val hasil = (katalog.daftar() as? HasilData.Berhasil)?.data?.produk.orEmpty()
            _keadaan.update { it.copy(memuatKatalog = false, katalog = hasil) }
        }
    }

    private fun kirim() {
        val k = _keadaan.value
        if (k.mengirim) return
        val permintaan = permintaanDari(k.draf) ?: return
        viewModelScope.launch {
            _keadaan.update { it.copy(mengirim = true, galatKirim = null) }
            when (val hasil = repositori.buatInquiry(permintaan)) {
                is HasilData.Berhasil -> {
                    penyimpan.hapus()
                    _keadaan.update { it.copy(mengirim = false, selesai = hasil.data.inquiry.id) }
                }
                is HasilData.Galat -> _keadaan.update { it.copy(mengirim = false, galatKirim = hasil) }
            }
        }
    }
}

/** Aturan yang sama dengan `skemaPermintaanBuatInquiry` di server, agar staf tahu salahnya sebelum mengirim. */
internal fun periksaInquiry(d: DrafInquiry): GalatInquiry {
    val kebutuhan = d.kebutuhan.trim()
    val survei = d.perluSurvei && JalurPenawaran.PROYEK in d.jalur
    val alamat = d.alamatSurvei.trim()
    val tautan = d.tautanMapsSurvei.trim()
    return GalatInquiry(
        pelanggan = GalatIsian.WAJIB.takeIf { d.pelanggan == null },
        kanal = GalatIsian.WAJIB.takeIf { d.kanal == null },
        jalur = GalatIsian.WAJIB.takeIf { d.jalur.isEmpty() },
        kebutuhan = when {
            kebutuhan.length < KEBUTUHAN_MIN -> GalatIsian.PENDEK
            kebutuhan.length > KEBUTUHAN_MAKS -> GalatIsian.TERLALU_PANJANG
            else -> null
        },
        alamatSurvei = when {
            !survei -> null
            alamat.length < ALAMAT_MIN -> GalatIsian.PENDEK
            alamat.length > ALAMAT_MAKS -> GalatIsian.TERLALU_PANJANG
            else -> null
        },
        tautanMaps = GalatIsian.TAUTAN_BUKAN_MAPS.takeIf {
            survei && tautan.isNotEmpty() && !tautanMapsBolehDisimpan(tautan)
        },
        tanggalSurvei = GalatIsian.WAJIB.takeIf { survei && d.tanggalSurvei == null },
        jamSurvei = GalatIsian.JAM_SALAH.takeIf { survei && !POLA_JAM.matches(d.jamSurvei.trim()) },
        item = GalatIsian.WAJIB.takeIf { d.item.isEmpty() }
    )
}

/** Galat isian satu item di lembar kalkulator atau item custom. */
internal fun periksaItem(
    deskripsi: String,
    jumlah: Int?,
    satuan: String,
    perluUkuran: Boolean,
    lebar: Int?,
    tinggi: Int?
): GalatIsian? = when {
    deskripsi.trim().length !in DESKRIPSI_MIN..DESKRIPSI_MAKS -> GalatIsian.PENDEK
    jumlah == null || jumlah < 1 -> GalatIsian.ANGKA_SALAH
    satuan.isBlank() -> GalatIsian.WAJIB
    perluUkuran && !ukuranSah(lebar, tinggi) -> GalatIsian.ANGKA_SALAH
    else -> null
}

private fun ukuranSah(lebar: Int?, tinggi: Int?): Boolean = (lebar ?: 0) >= 1 && (tinggi ?: 0) >= 1

/** Jadwal survei `YYYY-MM-DDTHH:MM:00+07:00` dari tanggal dan jam WIB. */
internal fun jadwalSurvei(tanggal: String, jam: String): String = "${tanggal}T${jam.trim().replace('.', ':')}:00+07:00"

internal fun permintaanDari(d: DrafInquiry): PermintaanBuatInquiry? {
    val p = d.pelanggan
    val kanal = d.kanal
    val survei = d.perluSurvei && JalurPenawaran.PROYEK in d.jalur
    val tanggal = d.tanggalSurvei
    // Survei tanpa tanggal belum boleh dikirim; diperlakukan sama dengan kunci yang belum ada.
    val kunci = d.kunciIdempotensi?.takeIf { !survei || tanggal != null }
    if (p == null || kanal == null || kunci == null) return null
    return PermintaanBuatInquiry(
        kunciIdempotensi = kunci,
        pelangganId = p.id,
        kanal = kanal,
        jalur = d.jalur,
        kebutuhan = d.kebutuhan.trim(),
        survei = if (survei) {
            SurveiLokasi(
                alamat = d.alamatSurvei.trim(),
                tautanMaps = d.tautanMapsSurvei.trim().ifEmpty { null },
                jadwal = jadwalSurvei(checkNotNull(tanggal), d.jamSurvei),
                catatan = null
            )
        } else {
            null
        },
        tenggat = d.tenggat,
        item = d.item.map {
            IsianItemInquiry(
                jalur = it.jalur,
                kodeProduk = it.kodeProduk,
                idVarian = it.idVarian,
                deskripsi = it.deskripsi.trim(),
                ukuran = it.lebarCm?.let { l -> it.tinggiCm?.let { t -> UkuranCm(l, t) } },
                jumlah = it.jumlah,
                satuan = it.satuan.trim(),
                catatan = it.catatan.trim().ifEmpty { null }
            )
        }
    )
}
