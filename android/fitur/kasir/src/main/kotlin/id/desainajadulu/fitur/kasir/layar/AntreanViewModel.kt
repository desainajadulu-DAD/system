package id.desainajadulu.fitur.kasir.layar

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import id.desainajadulu.core.data.HasilData
import id.desainajadulu.core.data.kasir.KasirRepository
import id.desainajadulu.core.data.kasir.OrangKasir
import id.desainajadulu.core.data.kasir.PermintaanTahapAntrean
import id.desainajadulu.core.data.kasir.PesananAntrean
import id.desainajadulu.core.umum.ZonaWib
import id.desainajadulu.fitur.kasir.model.AksiAntrean
import id.desainajadulu.fitur.kasir.model.AturanAntrean
import id.desainajadulu.fitur.kasir.model.SaringanAntrean
import id.desainajadulu.fitur.kasir.model.TahapAntrean
import java.time.Instant
import java.time.OffsetDateTime
import java.util.UUID
import kotlinx.coroutines.Job
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch

/** Jeda setelah berhenti mengetik sebelum pencarian dikirim ke server. */
const val JEDA_CARI_ANTREAN_MS = 300L

/** Kode galat server yang ditangani khusus layar antrean. */
const val KODE_PESANAN_BERUBAH = "PESANAN_SUDAH_BERUBAH"

/** Pesan untuk ditampilkan sekali (snackbar). [pesan] `null` berarti layar memakai teks bawaan untuk [kode]. */
data class PesanAntrean(val kode: String, val pesan: String?)

data class KeadaanAntrean(
    val memuat: Boolean = true,
    val pesanan: List<PesananAntrean> = emptyList(),
    val galat: HasilData.Galat? = null,
    val kataCari: String = "",
    val saringan: SaringanAntrean = SaringanAntrean.SEMUA,
    /** `true` bila data dari server sungguhan; `false` untuk data contoh yang diubah di HP saja. */
    val tersambungServer: Boolean = false,
    /** Nomor pesanan yang tombolnya sedang diproses; tombol lain pada kartu itu tidak bisa ditekan. */
    val memproses: String? = null,
    /** Pesanan yang sedang diisi alasan perbaikannya (lembar bawah terbuka). */
    val perbaikan: PesananAntrean? = null,
    /** Pesanan yang menunggu konfirmasi serah terima. */
    val serahkan: PesananAntrean? = null,
    val pesan: PesanAntrean? = null
) {
    /** Pesanan yang tampil setelah saringan tahap. Pencarian dikerjakan server (atau contoh) saat memuat. */
    val tampil: List<PesananAntrean>
        get() = pesanan.filter { p -> TahapAntrean.dariKode(p.tahap)?.let { it in saringan.tahap } ?: false }

    fun jumlah(saringan: SaringanAntrean): Int =
        pesanan.count { p -> TahapAntrean.dariKode(p.tahap)?.let { it in saringan.tahap } ?: false }
}

/**
 * Antrean pesanan kasir (TASK-116). Semua staf toko boleh menandai tahap mana pun (keputusan N42 b); hak akses tetap
 * diperiksa server. Data dan pengiriman aksi lewat [SumberAntrean].
 */
class AntreanViewModel(
    repositori: KasirRepository,
    pelaku: OrangKasir,
    private val jedaCariMs: Long = JEDA_CARI_ANTREAN_MS,
    jam: () -> Long = System::currentTimeMillis,
    buatId: () -> String = { UUID.randomUUID().toString() }
) : ViewModel() {
    private val sumber = SumberAntrean(repositori, pelaku, jam, buatId)
    private val _keadaan = MutableStateFlow(KeadaanAntrean(tersambungServer = sumber.resmi))
    val keadaan: StateFlow<KeadaanAntrean> = _keadaan.asStateFlow()
    private var pekerjaan: Job? = null

    fun muat() {
        pekerjaan?.cancel()
        pekerjaan = viewModelScope.launch { ambil() }
    }

    fun ubahKataCari(kata: String) {
        if (kata == _keadaan.value.kataCari) return
        _keadaan.update { it.copy(kataCari = kata) }
        pekerjaan?.cancel()
        pekerjaan = viewModelScope.launch {
            delay(jedaCariMs)
            ambil()
        }
    }

    fun pilihSaringan(saringan: SaringanAntrean) = _keadaan.update { it.copy(saringan = saringan) }

    /** Tombol aksi di kartu. Perbaikan membuka lembar alasan; serah terima meminta konfirmasi lebih dulu. */
    fun tekan(pesanan: PesananAntrean, aksi: AksiAntrean) {
        when (aksi) {
            AksiAntrean.PERLU_PERBAIKAN -> _keadaan.update { it.copy(perbaikan = pesanan) }
            AksiAntrean.SERAHKAN -> _keadaan.update { it.copy(serahkan = pesanan) }
            else -> kirim(pesanan, aksi, null)
        }
    }

    fun simpanPerbaikan(alasan: String) {
        val pesanan = _keadaan.value.perbaikan ?: return
        kirim(pesanan, AksiAntrean.PERLU_PERBAIKAN, alasan.trim())
    }

    fun konfirmasiSerahkan() {
        val pesanan = _keadaan.value.serahkan ?: return
        kirim(pesanan, AksiAntrean.SERAHKAN, null)
    }

    fun tutupLembar() = _keadaan.update { if (it.memproses == null) it.copy(perbaikan = null, serahkan = null) else it }

    fun pesanDitampilkan() = _keadaan.update { it.copy(pesan = null) }

    private fun kirim(pesanan: PesananAntrean, aksi: AksiAntrean, alasan: String?) {
        if (_keadaan.value.memproses != null) return
        _keadaan.update { it.copy(memproses = pesanan.nomor) }
        viewModelScope.launch {
            when (val hasil = sumber.ubah(pesanan, aksi, alasan)) {
                is HasilData.Berhasil -> selesai(hasil.data, aksi)
                is HasilData.Galat -> {
                    _keadaan.update {
                        it.copy(
                            memproses = null,
                            perbaikan = null,
                            serahkan = null,
                            pesan = PesanAntrean(hasil.kode, hasil.pesan)
                        )
                    }
                    // Pesanan diubah orang lain: muat ulang agar staf melihat tahap terbaru sebelum mencoba lagi.
                    if (hasil.kode == KODE_PESANAN_BERUBAH) muat()
                }
            }
        }
    }

    private fun selesai(baru: PesananAntrean, aksi: AksiAntrean) {
        _keadaan.update {
            it.copy(
                pesanan = gantiDiDaftar(it.pesanan, baru),
                memproses = null,
                perbaikan = null,
                serahkan = null,
                pesan = PesanAntrean(aksi.name, null)
            )
        }
    }

    private suspend fun ambil() {
        _keadaan.update { it.copy(memuat = true, galat = null) }
        when (val hasil = sumber.daftar(_keadaan.value.kataCari.trim())) {
            is HasilData.Berhasil -> _keadaan.update {
                it.copy(memuat = false, pesanan = AturanAntrean.urutkan(hasil.data))
            }
            is HasilData.Galat -> _keadaan.update { it.copy(memuat = false, pesanan = emptyList(), galat = hasil) }
        }
    }
}

/** Mengganti pesanan di daftar dengan versi barunya; pesanan yang sudah diserahkan keluar dari antrean. */
internal fun gantiDiDaftar(daftar: List<PesananAntrean>, baru: PesananAntrean): List<PesananAntrean> {
    val tanpa = daftar.filterNot { it.nomor == baru.nomor }
    return if (baru.tahap == TahapAntrean.DISERAHKAN.name) tanpa else AturanAntrean.urutkan(tanpa + baru)
}

/**
 * Sumber data antrean. Tersambung server: setiap aksi dikirim dengan versi yang dilihat staf (penguncian optimis) dan
 * kunci idempotensi yang dipakai ulang saat dikirim ulang, sehingga ketukan ganda tidak mencatat dua kali. Data contoh:
 * aksi diterapkan di HP dengan aturan yang sama agar tampilan bisa ditinjau tanpa server.
 */
internal class SumberAntrean(
    private val repositori: KasirRepository,
    private val pelaku: OrangKasir,
    private val jam: () -> Long,
    private val buatId: () -> String
) {
    val resmi: Boolean get() = repositori.sumberResmi

    /** Kunci idempotensi per percobaan (nomor, versi, aksi); dipakai ulang bila percobaan yang sama dikirim lagi. */
    private val kunci = mutableMapOf<String, String>()

    /** Data contoh yang sudah diubah di HP; dimuat sekali dari repositori palsu. */
    private var contoh: List<PesananAntrean>? = null

    suspend fun daftar(kata: String): HasilData<List<PesananAntrean>> {
        val cari = if (resmi) kata.ifEmpty { null } else null
        val dasar = contoh?.let { HasilData.Berhasil(it) } ?: when (val hasil = repositori.antrean(cari)) {
            is HasilData.Berhasil -> HasilData.Berhasil(hasil.data.pesanan)
            is HasilData.Galat -> hasil
        }
        if (resmi || dasar !is HasilData.Berhasil) return dasar
        contoh = dasar.data
        return HasilData.Berhasil(dasar.data.filter { AturanAntrean.cocok(it, kata) })
    }

    suspend fun ubah(pesanan: PesananAntrean, aksi: AksiAntrean, alasan: String?): HasilData<PesananAntrean> =
        if (resmi) kirimKeServer(pesanan, aksi, alasan) else terapkanContoh(pesanan, aksi, alasan)

    private suspend fun kirimKeServer(
        pesanan: PesananAntrean,
        aksi: AksiAntrean,
        alasan: String?
    ): HasilData<PesananAntrean> {
        val kunciIdempotensi = kunci.getOrPut("${pesanan.nomor}:${pesanan.versi}:${aksi.name}", buatId)
        val permintaan = PermintaanTahapAntrean(kunciIdempotensi, pesanan.versi, aksi.name, alasan)
        return when (val hasil = repositori.ubahTahap(pesanan.nomor, permintaan)) {
            is HasilData.Berhasil -> HasilData.Berhasil(hasil.data.pesanan)
            is HasilData.Galat -> hasil
        }
    }

    private fun terapkanContoh(pesanan: PesananAntrean, aksi: AksiAntrean, alasan: String?): HasilData<PesananAntrean> {
        val pada = OffsetDateTime.ofInstant(Instant.ofEpochMilli(jam()), ZonaWib).toString()
        val baru = AturanAntrean.terapkan(pesanan, aksi, alasan, pelaku, pada)
            ?: return HasilData.Galat(STATUS_KONFLIK, KODE_PESANAN_BERUBAH, null)
        contoh = contoh?.let { gantiDiDaftar(it, baru) }
        return HasilData.Berhasil(baru)
    }

    private companion object {
        const val STATUS_KONFLIK = 409
    }
}
