package id.desainajadulu.fitur.pascaproduksi.qc

import androidx.annotation.StringRes
import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import id.desainajadulu.core.data.HasilData
import id.desainajadulu.core.data.qc.ButirHasilQc
import id.desainajadulu.core.data.qc.DetailQc
import id.desainajadulu.core.data.qc.HasilQc
import id.desainajadulu.core.data.qc.KodeTindakanQc
import id.desainajadulu.core.data.qc.PANJANG_MAKS_ALASAN_QC
import id.desainajadulu.core.data.qc.PANJANG_MAKS_CATATAN_BUTIR
import id.desainajadulu.core.data.qc.PANJANG_MIN_ALASAN_QC
import id.desainajadulu.core.data.qc.PermintaanHasilQc
import id.desainajadulu.core.data.qc.QcRepository
import id.desainajadulu.core.data.qc.ResponsQc
import id.desainajadulu.fitur.pascaproduksi.R
import id.desainajadulu.fitur.pascaproduksi.umum.KODE_TIDAK_DITEMUKAN
import id.desainajadulu.fitur.pascaproduksi.umum.PenjagaKunci
import id.desainajadulu.fitur.pascaproduksi.umum.PesanPasca
import id.desainajadulu.fitur.pascaproduksi.umum.STATUS_KONFLIK
import id.desainajadulu.fitur.pascaproduksi.umum.TIPE_FOTO_JPEG
import java.util.UUID
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch

/** Penilaian satu butir di HP sebelum disimpan; `sesuai` `null` berarti belum dinilai. */
data class PenilaianButir(val sesuai: Boolean? = null, val catatan: String = "")

/** Isian QC yang belum disimpan. */
data class IsianQc(
    val butir: Map<String, PenilaianButir> = emptyMap(),
    val hasil: String? = null,
    val alasan: String = "",
    val penanggungJawabId: String? = null
)

data class KeadaanDetailQc(
    val qc: DetailQc? = null,
    val memuat: Boolean = true,
    val galat: Boolean = false,
    val pesanGalat: String? = null,
    val tidakDitemukan: Boolean = false,
    val isian: IsianQc = IsianQc(),
    /** Kode tindakan yang sedang berjalan, untuk keadaan memuat tombolnya. */
    val proses: String? = null,
    val pesan: PesanPasca? = null
)

/**
 * Alasan isian belum bisa disimpan, urut dari langkah pertama; `null` bila lengkap. Aturannya sama dengan kontrak
 * `PermintaanHasilQc`, agar tombol tidak aktif untuk isian yang pasti ditolak server.
 */
@StringRes
@Suppress("CyclomaticComplexMethod", "ReturnCount") // satu aturan per baris, sama urutannya dengan kontrak
fun alasanIsianQc(qc: DetailQc, isian: IsianQc): Int? {
    val nilai = qc.butir.map { isian.butir[it.id] ?: PenilaianButir() }
    if (nilai.any { it.sesuai == null }) return R.string.qc_isian_butir
    val tidakSesuai = nilai.filter { it.sesuai == false }
    if (tidakSesuai.any { it.catatan.isBlank() }) return R.string.qc_isian_catatan
    if (nilai.any { it.catatan.trim().length > PANJANG_MAKS_CATATAN_BUTIR }) return R.string.qc_isian_catatan_panjang
    val alasan = isian.alasan.trim().length
    return when {
        isian.hasil == null -> R.string.qc_isian_hasil
        isian.hasil == HasilQc.LULUS && tidakSesuai.isNotEmpty() -> R.string.qc_isian_lulus
        isian.hasil == HasilQc.LULUS -> null
        tidakSesuai.isEmpty() -> R.string.qc_isian_tidak_sesuai
        alasan !in PANJANG_MIN_ALASAN_QC..PANJANG_MAKS_ALASAN_QC -> R.string.qc_isian_alasan
        isian.hasil == HasilQc.PERBAIKAN && qc.pilihanPenanggungJawab.none { it.id == isian.penanggungJawabId } ->
            R.string.qc_isian_pj
        else -> null
    }
}

/**
 * Rincian QC (TASK-057, QC-01 sampai QC-04): checklist per kelompok, foto bukti dikirim langsung, lalu hasil Lulus,
 * Perbaikan (alasan dan penanggung jawab), atau Tolak (alasan, menunggu keputusan Manager). Tombol dari `tindakan`.
 */
@Suppress("TooManyFunctions") // satu fungsi per isian checklist dan hasil, dipanggil langsung dari layar
class DetailQcViewModel(
    private val repositori: QcRepository,
    private val id: String,
    buatKunci: () -> String = { UUID.randomUUID().toString() }
) : ViewModel() {
    private val _keadaan = MutableStateFlow(KeadaanDetailQc())
    val keadaan: StateFlow<KeadaanDetailQc> = _keadaan.asStateFlow()
    private val kunci = PenjagaKunci(buatKunci)

    init {
        muat()
    }

    fun muat() {
        viewModelScope.launch {
            _keadaan.update { it.copy(memuat = it.qc == null, galat = false, tidakDitemukan = false) }
            when (val hasil = repositori.detail(id)) {
                is HasilData.Berhasil -> terima(hasil.data.qc)
                is HasilData.Galat -> _keadaan.update {
                    it.copy(
                        memuat = false,
                        galat = it.qc == null,
                        pesanGalat = hasil.pesan,
                        tidakDitemukan = hasil.kode == KODE_TIDAK_DITEMUKAN
                    )
                }
            }
        }
    }

    fun pesanTerbaca() {
        _keadaan.update { it.copy(pesan = null) }
    }

    fun nilaiButir(butirId: String, sesuai: Boolean) = ubahButir(butirId) { it.copy(sesuai = sesuai) }

    fun catatanButir(butirId: String, catatan: String) = ubahButir(butirId) { it.copy(catatan = catatan) }

    fun pilihHasil(hasil: String) = ubahIsian { it.copy(hasil = hasil) }

    fun ubahAlasan(alasan: String) = ubahIsian { it.copy(alasan = alasan) }

    fun pilihPenanggungJawab(idOrang: String) = ubahIsian { it.copy(penanggungJawabId = idOrang) }

    /** Foto bukti dikirim langsung, bukan antrean: hasil baru bisa disimpan setelah foto diterima server (QC-04). */
    fun unggahFoto(isi: ByteArray) {
        jalankan(KodeTindakanQc.UNGGAH_FOTO, R.string.qc_foto_terkirim) {
            repositori.unggahFoto(id, isi, TIPE_FOTO_JPEG)
        }
    }

    fun simpan() {
        val k = _keadaan.value
        val q = k.qc
        val hasil = k.isian.hasil
        if (q == null || hasil == null || alasanIsianQc(q, k.isian) != null) return
        val lulus = hasil == HasilQc.LULUS
        val isi = PermintaanHasilQc(
            kunciIdempotensi = "",
            versiData = q.versiData,
            butir = q.butir.map { b ->
                val n = k.isian.butir[b.id] ?: PenilaianButir()
                ButirHasilQc(b.id, n.sesuai == true, n.catatan.trim().takeIf { it.isNotEmpty() })
            },
            hasil = hasil,
            alasan = k.isian.alasan.trim().takeUnless { lulus },
            penanggungJawabId = k.isian.penanggungJawabId.takeIf { hasil == HasilQc.PERBAIKAN }
        )
        val kode = KodeTindakanQc.SIMPAN_HASIL
        jalankan(kode, pesanSimpan(hasil)) {
            repositori.simpanHasil(id, isi.copy(kunciIdempotensi = kunci.ambil(kode, isi)))
        }
    }

    private fun pesanSimpan(hasil: String) = when (hasil) {
        HasilQc.LULUS -> R.string.qc_tersimpan_lulus
        HasilQc.PERBAIKAN -> R.string.qc_tersimpan_perbaikan
        else -> R.string.qc_tersimpan_tolak
    }

    private fun jalankan(kode: String, @StringRes berhasil: Int, kirim: suspend () -> HasilData<ResponsQc>) {
        if (_keadaan.value.proses != null) return
        viewModelScope.launch {
            _keadaan.update { it.copy(proses = kode) }
            when (val hasil = kirim()) {
                is HasilData.Berhasil -> {
                    kunci.lepas(kode)
                    terima(hasil.data.qc)
                    pesan(PesanPasca.Berhasil(berhasil))
                }
                is HasilData.Galat -> {
                    kunci.setelahGalat(kode, hasil.status)
                    pesan(PesanPasca.Gagal(hasil.pesan))
                    // Data berubah di tempat lain: muat ulang agar tombol dan versiData segar.
                    if (hasil.status == STATUS_KONFLIK) muat()
                }
            }
            _keadaan.update { it.copy(proses = null) }
        }
    }

    private fun ubahButir(butirId: String, ubah: (PenilaianButir) -> PenilaianButir) = ubahIsian {
        it.copy(butir = it.butir + (butirId to ubah(it.butir[butirId] ?: PenilaianButir())))
    }

    private fun ubahIsian(ubah: (IsianQc) -> IsianQc) {
        _keadaan.update { it.copy(isian = ubah(it.isian)) }
    }

    /** Putaran baru (setelah perbaikan) mengosongkan isian; dalam putaran yang sama isian dipertahankan. */
    private fun terima(qc: DetailQc) {
        _keadaan.update {
            val putaranBaru = it.qc?.putaran != qc.putaran || it.qc.status != qc.status
            it.copy(
                qc = qc,
                memuat = false,
                galat = false,
                tidakDitemukan = false,
                isian = if (putaranBaru) IsianQc() else it.isian
            )
        }
    }

    private fun pesan(p: PesanPasca) {
        _keadaan.update { it.copy(pesan = p) }
    }
}
