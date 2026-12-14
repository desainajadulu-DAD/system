package id.desainajadulu.fitur.pelanggan.layar

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import id.desainajadulu.core.data.HasilData
import id.desainajadulu.core.data.pelanggan.DetailPelanggan
import id.desainajadulu.core.data.pelanggan.IsianAlamat
import id.desainajadulu.core.data.pelanggan.IsianIzin
import id.desainajadulu.core.data.pelanggan.MAKS_ALAMAT_PELANGGAN
import id.desainajadulu.core.data.pelanggan.PelangganRepository
import id.desainajadulu.core.data.pelanggan.PelangganTerdaftar
import id.desainajadulu.core.data.pelanggan.PermintaanBuatPelanggan
import id.desainajadulu.core.data.pelanggan.PermintaanUbahPelanggan
import id.desainajadulu.core.umum.bersihkanNomor
import id.desainajadulu.core.umum.nomorWhatsappSah
import id.desainajadulu.core.umum.tautanMapsBolehDisimpan
import java.util.UUID
import kotlinx.coroutines.Job
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch

/** Jeda sebelum nomor yang sedang diketik dicek ke server (PLG-02). */
const val JEDA_CEK_NOMOR_MS = 400L

private const val PANJANG_NAMA_MAKS = 100
private const val PANJANG_ALAMAT_MAKS = 300
private const val KODE_NOMOR_TERDAFTAR = "NOMOR_WA_SUDAH_TERDAFTAR"

/** Satu baris alamat di formulir. [kunci] hanya penanda baris di layar, bukan id alamat di server. */
data class BarisAlamat(
    val kunci: Int,
    val label: String = "KIRIM",
    val alamat: String = "",
    val tautanMaps: String = ""
)

data class IsianFormulir(
    val nama: String = "",
    val namaUsaha: String = "",
    val whatsapp: String = "",
    /** `null` sampai staf memilih; tidak ada pilihan bawaan agar data asal pelanggan tidak bias. */
    val jenis: String? = null,
    val sumber: String? = null,
    val alamat: List<BarisAlamat> = emptyList(),
    val promosiWhatsapp: Boolean = false,
    val portofolio: Boolean = false
)

enum class GalatKolom {
    NAMA_KOSONG,
    TERLALU_PANJANG,
    NOMOR_TIDAK_SAH,
    NOMOR_TERDAFTAR,
    JENIS_KOSONG,
    SUMBER_KOSONG,
    ALAMAT_KOSONG,
    TAUTAN_BUKAN_MAPS
}

data class GalatFormulir(
    val nama: GalatKolom? = null,
    val namaUsaha: GalatKolom? = null,
    val whatsapp: GalatKolom? = null,
    val jenis: GalatKolom? = null,
    val sumber: GalatKolom? = null,
    /** Per [BarisAlamat.kunci]: galat kolom alamat dan kolom tautan Maps. */
    val alamat: Map<Int, Pair<GalatKolom?, GalatKolom?>> = emptyMap()
) {
    val ada: Boolean
        get() = listOf(nama, namaUsaha, whatsapp, jenis, sumber).any { it != null } ||
            alamat.values.any { it.first != null || it.second != null }
}

data class KeadaanFormulirPelanggan(
    /** Hanya untuk mode ubah: data lama sedang diambil. */
    val memuatAwal: Boolean = false,
    val galatAwal: HasilData.Galat? = null,
    val isian: IsianFormulir = IsianFormulir(),
    val awal: IsianFormulir = IsianFormulir(),
    /** Galat kolom baru ditampilkan setelah staf pertama kali menekan Simpan. */
    val sudahDicoba: Boolean = false,
    val pemilikNomor: PelangganTerdaftar? = null,
    val menyimpan: Boolean = false,
    val galatSimpan: HasilData.Galat? = null,
    /** Id pelanggan setelah tersimpan; layar lalu menutup formulir. */
    val tersimpan: String? = null
) {
    val adaPerubahan: Boolean get() = isian != awal
    val galat: GalatFormulir get() = periksa(isian, pemilikNomor)
    val bolehTambahAlamat: Boolean get() = isian.alamat.size < MAKS_ALAMAT_PELANGGAN
}

/**
 * Formulir tambah dan ubah pelanggan (PLG-01, PLG-02). [idPelanggan] `null` berarti pelanggan baru.
 * Kunci idempotensi dibuat sekali per formulir, sehingga menekan Simpan lagi setelah jaringan putus
 * tidak membuat pelanggan ganda.
 */
class FormulirPelangganViewModel(
    private val repositori: PelangganRepository,
    private val idPelanggan: String?,
    private val jedaCekMs: Long = JEDA_CEK_NOMOR_MS,
    buatKunci: () -> String = { UUID.randomUUID().toString() }
) : ViewModel() {
    private val _keadaan = MutableStateFlow(KeadaanFormulirPelanggan(memuatAwal = idPelanggan != null))
    val keadaan: StateFlow<KeadaanFormulirPelanggan> = _keadaan.asStateFlow()
    private val kunciIdempotensi = buatKunci()
    private var nomorBaris = 0
    private var cekNomor: Job? = null

    init {
        if (idPelanggan != null) muatAwal(idPelanggan)
    }

    fun muatAwal(id: String) {
        viewModelScope.launch {
            _keadaan.update { it.copy(memuatAwal = true, galatAwal = null) }
            when (val hasil = repositori.detail(id)) {
                is HasilData.Berhasil -> {
                    val isian = isianDari(hasil.data.pelanggan)
                    _keadaan.update { it.copy(memuatAwal = false, isian = isian, awal = isian) }
                }
                is HasilData.Galat -> _keadaan.update { it.copy(memuatAwal = false, galatAwal = hasil) }
            }
        }
    }

    fun ubah(perubahan: (IsianFormulir) -> IsianFormulir) {
        val lama = _keadaan.value.isian
        val baru = perubahan(lama)
        _keadaan.update { it.copy(isian = baru, galatSimpan = null) }
        if (bersihkanNomor(baru.whatsapp) != bersihkanNomor(lama.whatsapp)) jadwalkanCekNomor(baru.whatsapp)
    }

    fun ubahAlamat(kunci: Int, perubahan: (BarisAlamat) -> BarisAlamat) = ubah { isian ->
        isian.copy(alamat = isian.alamat.map { if (it.kunci == kunci) perubahan(it) else it })
    }

    fun tambahAlamat() {
        if (!_keadaan.value.bolehTambahAlamat) return
        ubah { it.copy(alamat = it.alamat + BarisAlamat(kunci = barisBaru())) }
    }

    fun hapusAlamat(kunci: Int) = ubah { isian -> isian.copy(alamat = isian.alamat.filterNot { it.kunci == kunci }) }

    fun simpan() {
        val sekarang = _keadaan.value
        if (sekarang.menyimpan) return
        _keadaan.update { it.copy(sudahDicoba = true) }
        if (sekarang.galat.ada) return
        val isian = sekarang.isian
        viewModelScope.launch {
            _keadaan.update { it.copy(menyimpan = true, galatSimpan = null) }
            val hasil = if (idPelanggan == null) {
                repositori.buat(permintaanBuat(kunciIdempotensi, isian))
            } else {
                repositori.ubah(idPelanggan, permintaanUbah(isian))
            }
            when (hasil) {
                is HasilData.Berhasil -> _keadaan.update {
                    it.copy(menyimpan = false, awal = it.isian, tersimpan = hasil.data.pelanggan.id)
                }
                is HasilData.Galat -> {
                    _keadaan.update { it.copy(menyimpan = false, galatSimpan = hasil) }
                    // Nomor didaftarkan orang lain di antara cek dan simpan: tampilkan pemiliknya.
                    if (hasil.kode == KODE_NOMOR_TERDAFTAR) cek(isian.whatsapp)
                }
            }
        }
    }

    private fun jadwalkanCekNomor(nomor: String) {
        cekNomor?.cancel()
        _keadaan.update { it.copy(pemilikNomor = null) }
        if (!nomorWhatsappSah(bersihkanNomor(nomor))) return
        cekNomor = viewModelScope.launch {
            delay(jedaCekMs)
            cek(nomor)
        }
    }

    private suspend fun cek(nomor: String) {
        val bersih = bersihkanNomor(nomor)
        val hasil = repositori.cekWhatsapp(bersih) as? HasilData.Berhasil ?: return
        val pemilik = hasil.data.terdaftar?.takeIf { it.id != idPelanggan }
        // Abaikan jawaban lama bila staf sudah mengetik nomor lain.
        if (bersihkanNomor(_keadaan.value.isian.whatsapp) == bersih) _keadaan.update { it.copy(pemilikNomor = pemilik) }
    }

    private fun barisBaru(): Int {
        nomorBaris += 1
        return nomorBaris
    }

    private fun isianDari(p: DetailPelanggan) = IsianFormulir(
        nama = p.nama,
        namaUsaha = p.namaUsaha.orEmpty(),
        whatsapp = if (p.whatsapp.startsWith("62")) "0${p.whatsapp.substring(2)}" else p.whatsapp,
        jenis = p.jenis,
        sumber = p.sumber,
        alamat = p.alamat.map { BarisAlamat(barisBaru(), it.label, it.alamat, it.tautanMaps.orEmpty()) },
        promosiWhatsapp = p.izin.promosiWhatsapp.aktif,
        portofolio = p.izin.portofolio.aktif
    )
}

/** Aturan yang sama dengan `skemaPermintaanUbahPelanggan` di server, agar staf tahu salahnya sebelum mengirim. */
internal fun periksa(isian: IsianFormulir, pemilikNomor: PelangganTerdaftar?): GalatFormulir {
    val nama = isian.nama.trim()
    val nomor = bersihkanNomor(isian.whatsapp)
    return GalatFormulir(
        nama = when {
            nama.isEmpty() -> GalatKolom.NAMA_KOSONG
            nama.length > PANJANG_NAMA_MAKS -> GalatKolom.TERLALU_PANJANG
            else -> null
        },
        namaUsaha = GalatKolom.TERLALU_PANJANG.takeIf { isian.namaUsaha.trim().length > PANJANG_NAMA_MAKS },
        whatsapp = when {
            !nomorWhatsappSah(nomor) -> GalatKolom.NOMOR_TIDAK_SAH
            pemilikNomor != null -> GalatKolom.NOMOR_TERDAFTAR
            else -> null
        },
        jenis = GalatKolom.JENIS_KOSONG.takeIf { isian.jenis == null },
        sumber = GalatKolom.SUMBER_KOSONG.takeIf { isian.sumber == null },
        alamat = isian.alamat.associate { baris ->
            val teks = baris.alamat.trim()
            val tautan = baris.tautanMaps.trim()
            baris.kunci to Pair(
                when {
                    teks.isEmpty() -> GalatKolom.ALAMAT_KOSONG
                    teks.length > PANJANG_ALAMAT_MAKS -> GalatKolom.TERLALU_PANJANG
                    else -> null
                },
                GalatKolom.TAUTAN_BUKAN_MAPS.takeIf { tautan.isNotEmpty() && !tautanMapsBolehDisimpan(tautan) }
            )
        }
    )
}

private fun permintaanBuat(kunciIdempotensi: String, i: IsianFormulir) = PermintaanBuatPelanggan(
    kunciIdempotensi = kunciIdempotensi,
    nama = i.nama.trim(),
    namaUsaha = i.namaUsaha.trim().ifEmpty { null },
    whatsapp = bersihkanNomor(i.whatsapp),
    jenis = checkNotNull(i.jenis),
    sumber = checkNotNull(i.sumber),
    alamat = alamatPermintaan(i),
    izin = IsianIzin(i.promosiWhatsapp, i.portofolio)
)

private fun permintaanUbah(i: IsianFormulir) = PermintaanUbahPelanggan(
    nama = i.nama.trim(),
    namaUsaha = i.namaUsaha.trim().ifEmpty { null },
    whatsapp = bersihkanNomor(i.whatsapp),
    jenis = checkNotNull(i.jenis),
    sumber = checkNotNull(i.sumber),
    alamat = alamatPermintaan(i),
    izin = IsianIzin(i.promosiWhatsapp, i.portofolio)
)

private fun alamatPermintaan(i: IsianFormulir) = i.alamat.map {
    IsianAlamat(it.label, it.alamat.trim(), it.tautanMaps.trim().ifEmpty { null })
}
