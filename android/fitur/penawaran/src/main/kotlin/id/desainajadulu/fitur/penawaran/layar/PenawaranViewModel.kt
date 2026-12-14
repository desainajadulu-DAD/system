package id.desainajadulu.fitur.penawaran.layar

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import id.desainajadulu.core.data.HasilData
import id.desainajadulu.core.data.penawaran.BiayaTambahan
import id.desainajadulu.core.data.penawaran.Inquiry
import id.desainajadulu.core.data.penawaran.IsiPenawaran
import id.desainajadulu.core.data.penawaran.IsianBarisPenawaran
import id.desainajadulu.core.data.penawaran.IsianDiskon
import id.desainajadulu.core.data.penawaran.IsianTermin
import id.desainajadulu.core.data.penawaran.JenisDiskon
import id.desainajadulu.core.data.penawaran.KetentuanPenawaran
import id.desainajadulu.core.data.penawaran.Penawaran
import id.desainajadulu.core.data.penawaran.PenawaranRepository
import id.desainajadulu.core.data.penawaran.PermintaanBuatPenawaran
import id.desainajadulu.core.data.penawaran.PermintaanTanpaIsi
import id.desainajadulu.core.data.penawaran.PermintaanUbahPenawaran
import id.desainajadulu.core.data.penawaran.ResponsPenawaran
import id.desainajadulu.core.data.penawaran.RingkasanHitung
import id.desainajadulu.core.data.penawaran.SERATUS_PERSEN_BP
import id.desainajadulu.core.data.penawaran.SumberHarga
import id.desainajadulu.core.data.penawaran.UkuranCm
import id.desainajadulu.core.data.penawaran.hitungPenawaran
import id.desainajadulu.core.data.penawaran.isiDariPenawaran
import java.util.UUID
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch

private const val TEKS_MIN = 2
private const val ALASAN_MIN = 3
private const val REVISI_MAKS = 20

/** Satu baris penawaran yang sedang disunting. Harga kosong berarti belum diisi, bukan nol. */
data class BarisForm(
    val itemInquiryId: String?,
    val jalur: String,
    val kodeProduk: String?,
    val idVarian: String?,
    val deskripsi: String,
    val spesifikasi: String,
    val ukuran: UkuranCm?,
    val jumlah: Int,
    val satuan: String,
    val hargaSatuanRp: Long?
)

/** [kunci] hanya penanda baris di layar agar kolom tidak tertukar saat baris dihapus. */
data class BiayaForm(val kunci: Int, val deskripsi: String = "", val nominalRp: Long? = null)

/** [jenis] kosong berarti tanpa diskon. [persen] berupa teks agar `7,5` bisa diketik. */
data class DiskonForm(
    val jenis: String? = null,
    val nominalRp: Long? = null,
    val persen: String = "",
    val alasan: String = ""
)

data class TerminForm(
    val kunci: Int,
    val nama: String = "",
    val persen: String = "",
    val syarat: String = "",
    val wajibFotoBukti: Boolean = false
)

data class FormPenawaran(
    val baris: List<BarisForm>,
    val biaya: List<BiayaForm> = emptyList(),
    val diskon: DiskonForm = DiskonForm(),
    /** Tanpa persen bawaan: pembagian termin ditulis staf sesuai kesepakatan (aturan DP ada di N4/E1). */
    val termin: List<TerminForm> = listOf(TerminForm(kunci = 1)),
    val berlakuSampai: String? = null,
    val estimasi: String = "",
    val jatahRevisi: String = "",
    val pengecualian: String = "",
    val garansi: String = "",
    val pembatalan: String = "",
    val catatan: String = ""
)

enum class GalatDiskon { NILAI, PERSEN, ALASAN }

data class GalatPenawaran(
    /** Indeks baris yang harganya belum diisi. */
    val harga: Set<Int> = emptySet(),
    val biaya: Set<Int> = emptySet(),
    val diskon: GalatDiskon? = null,
    val termin: Set<Int> = emptySet(),
    val totalTermin: Boolean = false,
    val jatahRevisi: Boolean = false
) {
    val ada: Boolean get() = this != GalatPenawaran()
}

data class KeadaanPenawaran(
    val memuat: Boolean = true,
    val galatMuat: HasilData.Galat? = null,
    val inquiry: Inquiry? = null,
    /** Kosong selama penawaran baru belum disimpan pertama kali. */
    val penawaran: Penawaran? = null,
    val form: FormPenawaran? = null,
    /** Isi formulir sesuai data server terakhir; beda berarti ada perubahan belum disimpan. */
    val formTersimpan: FormPenawaran? = null,
    val sudahDicoba: Boolean = false,
    val menyimpan: Boolean = false,
    val mengirim: Boolean = false,
    val galatAksi: HasilData.Galat? = null,
    val pesan: PesanPenawaran? = null
) {
    val galat: GalatPenawaran get() = form?.let(::periksaPenawaran) ?: GalatPenawaran()
    val galatTampil: GalatPenawaran? get() = galat.takeIf { sudahDicoba }
    val adaPerubahan: Boolean get() = form != null && form != formTersimpan
    val bisaDiubah: Boolean get() = penawaran?.bisaDiubah ?: true
    val ringkasan: RingkasanHitung? get() = form?.let { hitungPenawaran(isiPratinjau(it)) }
}

sealed interface PesanPenawaran {
    data object Tersimpan : PesanPenawaran

    /** Penawaran terkirim; layar menyalin [url] ke papan klip. */
    data class TautanSiap(val url: String) : PesanPenawaran

    data class VersiBaru(val versi: Int) : PesanPenawaran
}

/**
 * Penyusun penawaran (F-031; PNW-01 sampai PNW-05). Dibuka dari inquiry yang baru disimpan ([idInquiry]) atau
 * dari penawaran yang sudah ada ([idPenawaran]). Angka di layar adalah pratinjau; angka resmi dari server.
 */
// Satu fungsi publik per aksi layar; memecahnya ke kelas lain hanya memindahkan keadaan bersama.
@Suppress("TooManyFunctions")
class PenawaranViewModel(
    private val repositori: PenawaranRepository,
    private val idPenawaran: String?,
    private val idInquiry: String?,
    private val buatKunci: () -> String = { UUID.randomUUID().toString() }
) : ViewModel() {
    private val _keadaan = MutableStateFlow(KeadaanPenawaran())
    val keadaan: StateFlow<KeadaanPenawaran> = _keadaan.asStateFlow()

    /** Kunci idempotensi per aksi; dipakai ulang saat aksi yang sama dicoba lagi setelah gagal. */
    private var kunciBuat: String? = null
    private var kunciKirim: String? = null
    private var kunciVersi: String? = null
    private var nomorBaris = 0

    init {
        muat()
    }

    fun muat() {
        viewModelScope.launch {
            _keadaan.update { it.copy(memuat = true, galatMuat = null) }
            val id = _keadaan.value.penawaran?.id ?: idPenawaran
            if (id != null) {
                when (val hasil = repositori.detail(id)) {
                    is HasilData.Berhasil -> terima(hasil.data.penawaran)
                    is HasilData.Galat -> _keadaan.update { it.copy(memuat = false, galatMuat = hasil) }
                }
            } else {
                muatInquiry(checkNotNull(idInquiry) { "Penawaran baru butuh inquiry." })
            }
        }
    }

    private suspend fun muatInquiry(id: String) {
        when (val hasil = repositori.detailInquiry(id)) {
            is HasilData.Berhasil -> {
                val inquiry = hasil.data.inquiry
                val form = formDariInquiry(inquiry)
                nomorBaris = form.termin.size
                _keadaan.update { it.copy(memuat = false, inquiry = inquiry, form = form, formTersimpan = null) }
            }
            is HasilData.Galat -> _keadaan.update { it.copy(memuat = false, galatMuat = hasil) }
        }
    }

    fun ubah(perubahan: (FormPenawaran) -> FormPenawaran) {
        if (!_keadaan.value.bisaDiubah) return
        _keadaan.update { k -> k.copy(form = k.form?.let(perubahan), galatAksi = null) }
    }

    fun tambahBiaya() = ubah { it.copy(biaya = it.biaya + BiayaForm(kunci = ++nomorBaris)) }

    fun hapusBiaya(kunci: Int) = ubah { f -> f.copy(biaya = f.biaya.filterNot { it.kunci == kunci }) }

    fun tambahTermin() = ubah { it.copy(termin = it.termin + TerminForm(kunci = ++nomorBaris)) }

    fun hapusTermin(kunci: Int) = ubah { f -> f.copy(termin = f.termin.filterNot { it.kunci == kunci }) }

    fun sudahMenampilkanPesan() = _keadaan.update { it.copy(pesan = null) }

    fun simpan() {
        val k = _keadaan.value
        if (k.menyimpan || !k.bisaDiubah) return
        _keadaan.update { it.copy(sudahDicoba = true) }
        val isi = k.form?.let(::isiDari) ?: return
        viewModelScope.launch {
            _keadaan.update { it.copy(menyimpan = true, galatAksi = null) }
            val penawaran = k.penawaran
            val hasil = if (penawaran == null) {
                val kunci = kunciBuat ?: buatKunci().also { kunciBuat = it }
                repositori.buatPenawaran(PermintaanBuatPenawaran(kunci, checkNotNull(k.inquiry).id, isi))
            } else {
                repositori.ubah(penawaran.id, PermintaanUbahPenawaran(penawaran.versiData, isi))
            }
            when (hasil) {
                is HasilData.Berhasil -> {
                    terima(hasil.data.penawaran)
                    _keadaan.update {
                        it.copy(menyimpan = false, sudahDicoba = false, pesan = PesanPenawaran.Tersimpan)
                    }
                }
                is HasilData.Galat -> _keadaan.update { it.copy(menyimpan = false, galatAksi = hasil) }
            }
        }
    }

    /** Kirim penawaran: server mengunci versi ini dan membuat tautan pelanggan. */
    fun kirim() {
        val k = _keadaan.value
        val penawaran = k.penawaran
        if (penawaran == null || k.mengirim || k.adaPerubahan) return
        val tautan = penawaran.tautan
        if (tautan != null) {
            _keadaan.update { it.copy(pesan = PesanPenawaran.TautanSiap(tautan.url)) }
        } else {
            val kunci = kunciKirim ?: buatKunci().also { kunciKirim = it }
            jalankan({ repositori.kirim(penawaran.id, PermintaanTanpaIsi(kunci)) }) { baru ->
                kunciKirim = null
                baru.tautan?.let { PesanPenawaran.TautanSiap(it.url) }
            }
        }
    }

    /** Versi baru dari penawaran terkunci; versi lama tetap tersimpan dan bisa dibaca. */
    fun versiBaru() {
        val penawaran = _keadaan.value.penawaran ?: return
        if (_keadaan.value.mengirim) return
        val kunci = kunciVersi ?: buatKunci().also { kunciVersi = it }
        jalankan({ repositori.versiBaru(penawaran.id, PermintaanTanpaIsi(kunci)) }) { baru ->
            kunciVersi = null
            PesanPenawaran.VersiBaru(baru.versi)
        }
    }

    private fun jalankan(aksi: suspend () -> HasilData<ResponsPenawaran>, sesudah: (Penawaran) -> PesanPenawaran?) {
        viewModelScope.launch {
            _keadaan.update { it.copy(mengirim = true, galatAksi = null) }
            when (val hasil = aksi()) {
                is HasilData.Berhasil -> {
                    val baru = hasil.data.penawaran
                    terima(baru)
                    _keadaan.update { it.copy(mengirim = false, pesan = sesudah(baru)) }
                }
                is HasilData.Galat -> _keadaan.update { it.copy(mengirim = false, galatAksi = hasil) }
            }
        }
    }

    private fun terima(p: Penawaran) {
        val form = formDari(isiDariPenawaran(p), nomorAwal = nomorBaris)
        nomorBaris += form.biaya.size + form.termin.size
        _keadaan.update { it.copy(memuat = false, penawaran = p, form = form, formTersimpan = form) }
    }
}

// ---------------------------------------------------------------------------------------------
// Konversi dan pemeriksaan (tanpa Android, diuji langsung)
// ---------------------------------------------------------------------------------------------

/** Formulir awal dari inquiry: setiap item jadi satu baris dengan harga kosong. */
internal fun formDariInquiry(inquiry: Inquiry) = FormPenawaran(
    baris = inquiry.item.map {
        BarisForm(
            itemInquiryId = it.id,
            jalur = it.jalur,
            kodeProduk = it.kodeProduk,
            idVarian = it.idVarian,
            deskripsi = it.deskripsi,
            spesifikasi = it.catatan.orEmpty(),
            ukuran = it.ukuran,
            jumlah = it.jumlah,
            satuan = it.satuan,
            hargaSatuanRp = null
        )
    }
)

internal fun formDari(isi: IsiPenawaran, nomorAwal: Int = 0): FormPenawaran {
    val biaya = isi.biayaTambahan.mapIndexed { i, b -> BiayaForm(nomorAwal + i + 1, b.deskripsi, b.nominalRp) }
    val awalTermin = nomorAwal + biaya.size
    val diskon = isi.diskon
    return FormPenawaran(
        baris = isi.baris.map {
            BarisForm(
                it.itemInquiryId, it.jalur, it.kodeProduk, it.idVarian, it.deskripsi, it.spesifikasi.orEmpty(),
                it.ukuran, it.jumlah, it.satuan, it.hargaSatuanRp
            )
        },
        biaya = biaya,
        diskon = if (diskon == null) {
            DiskonForm()
        } else {
            DiskonForm(diskon.jenis, diskon.nominalRp, diskon.nilaiBp?.let(::persenAngka).orEmpty(), diskon.alasan)
        },
        termin = isi.termin.mapIndexed { i, t ->
            TerminForm(awalTermin + i + 1, t.nama, persenAngka(t.persenBp), t.syarat.orEmpty(), t.wajibFotoBukti)
        },
        berlakuSampai = isi.berlakuSampai,
        estimasi = isi.ketentuan.estimasiPengerjaan.orEmpty(),
        jatahRevisi = isi.ketentuan.jatahRevisi?.toString().orEmpty(),
        pengecualian = isi.ketentuan.pengecualian.orEmpty(),
        garansi = isi.ketentuan.garansi.orEmpty(),
        pembatalan = isi.ketentuan.ketentuanPembatalan.orEmpty(),
        catatan = isi.catatan.orEmpty()
    )
}

/** Persen tanpa tanda `%` untuk kolom isian: 5000 → `50`, 750 → `7,5`. */
internal fun persenAngka(bp: Int): String = persenTeks(bp).removeSuffix("%")

internal fun periksaPenawaran(f: FormPenawaran): GalatPenawaran {
    val persen = f.termin.map { bacaPersen(it.persen) }
    return GalatPenawaran(
        harga = f.baris.indices.filter { (f.baris[it].hargaSatuanRp ?: 0) < 1 }.toSet(),
        biaya = f.biaya.filter {
            it.deskripsi.trim().length < TEKS_MIN || (it.nominalRp ?: 0) < 1
        }.map { it.kunci }.toSet(),
        diskon = periksaDiskon(f.diskon),
        termin = f.termin.filterIndexed { i, t ->
            t.nama.trim().length < TEKS_MIN || persen[i]?.let { it !in 1..SERATUS_PERSEN_BP } ?: true
        }.map { it.kunci }.toSet(),
        totalTermin = persen.sumOf { it ?: 0 } != SERATUS_PERSEN_BP,
        jatahRevisi =
        f.jatahRevisi.isNotBlank() && f.jatahRevisi.trim().toIntOrNull()?.let { it in 0..REVISI_MAKS } != true
    )
}

private fun periksaDiskon(d: DiskonForm): GalatDiskon? = when {
    d.jenis == null -> null
    d.jenis == JenisDiskon.NOMINAL && (d.nominalRp ?: 0) < 1 -> GalatDiskon.NILAI
    d.jenis == JenisDiskon.PERSEN &&
        bacaPersen(d.persen)?.let {
            it in 1..SERATUS_PERSEN_BP
        } != true -> GalatDiskon.PERSEN
    d.alasan.trim().length < ALASAN_MIN -> GalatDiskon.ALASAN
    else -> null
}

/** Isi untuk dikirim ke server; `null` bila masih ada galat. */
internal fun isiDari(f: FormPenawaran): IsiPenawaran? = if (periksaPenawaran(f).ada) null else isiPratinjau(f)

/** Isi untuk hitungan pratinjau: angka yang belum sah dianggap nol, agar total tetap tampil saat mengetik. */
internal fun isiPratinjau(f: FormPenawaran) = IsiPenawaran(
    baris = f.baris.map {
        IsianBarisPenawaran(
            itemInquiryId = it.itemInquiryId,
            jalur = it.jalur,
            kodeProduk = it.kodeProduk,
            idVarian = it.idVarian,
            deskripsi = it.deskripsi.trim(),
            spesifikasi = it.spesifikasi.trim().ifEmpty { null },
            ukuran = it.ukuran,
            jumlah = it.jumlah,
            satuan = it.satuan,
            hargaSatuanRp = it.hargaSatuanRp ?: 0,
            // Harga selalu MANUAL sampai katalog punya harga disetujui yang bisa dicocokkan (keputusan N47).
            sumberHarga = SumberHarga.MANUAL
        )
    },
    biayaTambahan = f.biaya.map { BiayaTambahan(it.deskripsi.trim(), it.nominalRp ?: 0) },
    diskon = f.diskon.jenis?.let { jenis ->
        val persen = jenis == JenisDiskon.PERSEN
        IsianDiskon(
            jenis = jenis,
            nilaiBp = if (persen) bacaPersen(f.diskon.persen) ?: 0 else null,
            nominalRp = if (persen) null else f.diskon.nominalRp ?: 0,
            alasan = f.diskon.alasan.trim()
        )
    },
    termin = f.termin.map {
        IsianTermin(it.nama.trim(), bacaPersen(it.persen) ?: 0, it.syarat.trim().ifEmpty { null }, it.wajibFotoBukti)
    },
    berlakuSampai = f.berlakuSampai,
    ketentuan = KetentuanPenawaran(
        estimasiPengerjaan = f.estimasi.trim().ifEmpty { null },
        jatahRevisi = f.jatahRevisi.trim().toIntOrNull(),
        pengecualian = f.pengecualian.trim().ifEmpty { null },
        garansi = f.garansi.trim().ifEmpty { null },
        ketentuanPembatalan = f.pembatalan.trim().ifEmpty { null }
    ),
    catatan = f.catatan.trim().ifEmpty { null }
)
