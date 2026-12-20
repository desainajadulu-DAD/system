package id.desainajadulu.fitur.kasir.layar

import id.desainajadulu.core.data.HasilData
import id.desainajadulu.core.data.pelanggan.IsianIzin
import id.desainajadulu.core.data.pelanggan.PelangganRepository
import id.desainajadulu.core.data.pelanggan.PermintaanBuatPelanggan
import id.desainajadulu.core.data.pelanggan.RingkasanPelanggan
import id.desainajadulu.fitur.kasir.model.PelangganKasir
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Job
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch

/** Keadaan lembar pilih pelanggan. [galatMuat] dan [galatTambah] `""` berarti layar memakai teks bawaan. */
data class KeadaanPilihPelanggan(
    val kataCari: String = "",
    val hasil: List<PelangganKasir> = emptyList(),
    val memuat: Boolean = false,
    val galatMuat: String? = null,
    val menyimpan: Boolean = false,
    val galatTambah: String? = null
)

/**
 * Pilih pelanggan di kasir (TASK-114, keputusan N40): cari nama atau nomor WhatsApp, tambah pelanggan baru, atau
 * "Pelanggan umum" tanpa data. Pelanggan terpilih disimpan di [keadaanKasir] dan ikut terkirim bersama transaksi.
 * Pelanggan baru dari kasir dicatat perorangan, sumber "Datang langsung", tanpa alamat dan tanpa izin promosi;
 * kelengkapan data diisi kemudian dari menu Pelanggan.
 */
class PengendaliPelangganKasir internal constructor(
    private val scope: CoroutineScope,
    private val keadaanKasir: MutableStateFlow<KeadaanKasir>,
    private val repositori: PelangganRepository,
    private val buatId: () -> String
) {
    private val keadaanInternal = MutableStateFlow(KeadaanPilihPelanggan())
    val keadaan: StateFlow<KeadaanPilihPelanggan> = keadaanInternal.asStateFlow()

    private var pencarian: Job? = null

    /** Isian tambah terakhir beserta kuncinya, agar kirim ulang isian yang sama tidak membuat pelanggan ganda. */
    private var tambahanTertunda: Pair<Pair<String, String>, String>? = null

    /** Cari setelah kasir berhenti mengetik sebentar; kata kosong menampilkan pelanggan terbaru. */
    fun cari(kata: String) {
        keadaanInternal.update { it.copy(kataCari = kata) }
        pencarian?.cancel()
        pencarian = scope.launch {
            delay(JEDA_CARI_MS)
            muat(kata)
        }
    }

    /** Dipanggil saat lembar dibuka atau tombol Coba lagi. */
    fun muatUlang() {
        pencarian?.cancel()
        pencarian = scope.launch { muat(keadaanInternal.value.kataCari) }
    }

    /** `null` = "Pelanggan umum". */
    fun pilih(pelanggan: PelangganKasir?) = keadaanKasir.update { it.copy(pelanggan = pelanggan).hitungSegmen() }

    /** Tambah pelanggan baru lalu langsung memilihnya; [onBerhasil] menutup lembar. */
    fun tambah(nama: String, whatsapp: String, onBerhasil: () -> Unit) {
        if (keadaanInternal.value.menyimpan) return
        val isian = nama.trim() to whatsapp.trim()
        val kunci = tambahanTertunda?.takeIf { it.first == isian }?.second ?: buatId()
        tambahanTertunda = isian to kunci
        keadaanInternal.update { it.copy(menyimpan = true, galatTambah = null) }
        scope.launch {
            val permintaan =
                PermintaanBuatPelanggan(
                    kunciIdempotensi = kunci,
                    nama = isian.first,
                    namaUsaha = null,
                    whatsapp = isian.second,
                    jenis = JENIS_PERORANGAN,
                    sumber = SUMBER_DATANG_LANGSUNG,
                    alamat = emptyList(),
                    izin = IsianIzin(promosiWhatsapp = false, portofolio = false)
                )
            when (val hasil = repositori.buat(permintaan)) {
                is HasilData.Berhasil -> {
                    tambahanTertunda = null
                    val p = hasil.data.pelanggan
                    pilih(PelangganKasir(p.id, p.nama, p.whatsapp.ifBlank { null }))
                    keadaanInternal.update { it.copy(menyimpan = false) }
                    onBerhasil()
                }
                is HasilData.Galat -> keadaanInternal.update {
                    it.copy(
                        menyimpan = false,
                        galatTambah =
                        hasil.pesan ?: ""
                    )
                }
            }
        }
    }

    /** Hapus pesan galat tambah saat kasir mengubah isian. */
    fun bersihkanGalatTambah() = keadaanInternal.update { it.copy(galatTambah = null) }

    private suspend fun muat(kata: String) {
        keadaanInternal.update { it.copy(memuat = true, galatMuat = null) }
        when (val hasil = repositori.daftar(kata.trim().ifBlank { null }, null)) {
            is HasilData.Berhasil -> keadaanInternal.update {
                it.copy(memuat = false, hasil = hasil.data.pelanggan.map { p -> p.keKasir() })
            }
            is HasilData.Galat -> keadaanInternal.update { it.copy(memuat = false, galatMuat = hasil.pesan ?: "") }
        }
    }

    private fun RingkasanPelanggan.keKasir() = PelangganKasir(id, nama, whatsapp.ifBlank { null }, segmenPos, tarifPos)

    private companion object {
        const val JEDA_CARI_MS = 300L
        const val JENIS_PERORANGAN = "PERORANGAN"
        const val SUMBER_DATANG_LANGSUNG = "DATANG_LANGSUNG"
    }
}
