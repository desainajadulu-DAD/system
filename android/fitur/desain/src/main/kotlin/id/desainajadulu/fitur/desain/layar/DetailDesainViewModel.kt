package id.desainajadulu.fitur.desain.layar

import androidx.annotation.StringRes
import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import id.desainajadulu.core.data.HasilData
import id.desainajadulu.core.data.desain.DesainRepository
import id.desainajadulu.core.data.desain.DetailDesain
import id.desainajadulu.core.data.desain.JUMLAH_BERKAS_PER_VERSI
import id.desainajadulu.core.data.desain.KodeTindakanDesain
import id.desainajadulu.core.data.desain.PermintaanSiapCetak
import id.desainajadulu.core.data.desain.PermintaanTindakanDesain
import id.desainajadulu.core.data.desain.PermintaanVersiDesain
import id.desainajadulu.core.data.desain.StatusVersi
import id.desainajadulu.fitur.desain.R
import java.util.UUID
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch

/** Satu berkas draf yang sudah dibaca dari HP dan siap dikirim. */
class BerkasTerpilih(val nama: String, val tipe: String, val isi: ByteArray)

/** Pesan satu tindakan untuk snackbar; dihapus layar setelah ditampilkan. */
sealed interface PesanDesain {
    data class Berhasil(@param:StringRes val teks: Int, val angka: Int? = null) : PesanDesain

    /** [pesan] dari server; `null` berarti galat di sisi aplikasi (misalnya jaringan). */
    data class Gagal(
        val pesan: String?,
        @param:StringRes val teks: Int = R.string.dsn_galat_umum,
        val angka: Int? = null
    ) : PesanDesain
}

data class KeadaanDetailDesain(
    val desain: DetailDesain? = null,
    val memuat: Boolean = true,
    val galat: Boolean = false,
    val pesanGalat: String? = null,
    val tidakDitemukan: Boolean = false,
    /** Kode tindakan yang sedang berjalan, untuk keadaan memuat tombolnya. */
    val proses: String? = null,
    /** Butir cek siap cetak yang dicentang di layar; dikirim sekaligus saat ditandai siap cetak. */
    val dicentang: Set<String> = emptySet(),
    val pesan: PesanDesain? = null
) {
    /** Draf terbaru yang berkasnya belum lengkap (unggah sebelumnya terputus), atau `null`. */
    val drafBelumLengkap get() = desain?.versi?.firstOrNull()
        ?.takeIf { it.status == StatusVersi.DRAF && it.berkas.size < it.jumlahBerkasDirencanakan }
}

/**
 * Rincian satu pekerjaan desain (TASK-055, DSN-02 sampai DSN-05): unggah draf berversi, kirim ke pelanggan, mulai
 * revisi, dan cek siap cetak. Tombol hanya dari daftar `tindakan` server; layar tidak menebak hak.
 *
 * Unggah draf dua langkah: versi dibuka dulu dengan kunci idempotensi, lalu berkas dikirim satu per satu. Bila
 * sambungan putus di tengah, staf melanjutkan unggah ke versi yang sama, tidak membuka versi baru.
 */
class DetailDesainViewModel(
    private val repositori: DesainRepository,
    private val id: String,
    buatKunci: () -> String = { UUID.randomUUID().toString() }
) : ViewModel() {
    private val _keadaan = MutableStateFlow(KeadaanDetailDesain())
    val keadaan: StateFlow<KeadaanDetailDesain> = _keadaan.asStateFlow()
    private val kunci = PenjagaKunci(buatKunci)

    init {
        muat()
    }

    fun muat() {
        viewModelScope.launch {
            _keadaan.update { it.copy(memuat = it.desain == null, galat = false, tidakDitemukan = false) }
            when (val hasil = repositori.detail(id)) {
                is HasilData.Berhasil -> terima(hasil.data.desain)
                is HasilData.Galat -> _keadaan.update {
                    it.copy(
                        memuat = false,
                        galat = it.desain == null,
                        pesanGalat = hasil.pesan,
                        tidakDitemukan = hasil.kode == KODE_TIDAK_DITEMUKAN
                    )
                }
            }
        }
    }

    fun centang(kode: String, dicentang: Boolean) {
        _keadaan.update { k -> k.copy(dicentang = if (dicentang) k.dicentang + kode else k.dicentang - kode) }
    }

    fun pesanTerbaca() {
        _keadaan.update { it.copy(pesan = null) }
    }

    /** Membuka versi baru lalu mengunggah [berkas]; bila draf terakhir belum lengkap, hanya melanjutkan unggahnya. */
    fun unggahDraf(catatan: String, berkas: List<BerkasTerpilih>) {
        val d = _keadaan.value.desain
        if (d == null || _keadaan.value.proses != null || berkas.isEmpty()) return
        if (berkas.size > JUMLAH_BERKAS_PER_VERSI) {
            pesan(PesanDesain.Gagal(null, R.string.dsn_unggah_terlalu_banyak, JUMLAH_BERKAS_PER_VERSI))
        } else {
            jalankanUnggah(d, catatan, berkas)
        }
    }

    private fun jalankanUnggah(d: DetailDesain, catatan: String, berkas: List<BerkasTerpilih>) {
        viewModelScope.launch {
            _keadaan.update { it.copy(proses = KodeTindakanDesain.UNGGAH_DRAF) }
            val draf = _keadaan.value.drafBelumLengkap ?: bukaVersi(d, catatan.trim(), berkas.size)
            if (draf == null) {
                _keadaan.update { it.copy(proses = null) }
                return@launch
            }
            val sisa = berkas.take(draf.jumlahBerkasDirencanakan - draf.berkas.size)
            var gagal = 0
            var pesanServer: String? = null
            sisa.forEach { b ->
                when (val hasil = repositori.unggahBerkas(id, draf.nomor, b.nama, b.isi, b.tipe)) {
                    is HasilData.Berhasil -> terima(hasil.data.desain)
                    is HasilData.Galat -> {
                        gagal++
                        pesanServer = hasil.pesan
                    }
                }
            }
            _keadaan.update { it.copy(proses = null) }
            pesan(
                when {
                    gagal == 0 -> PesanDesain.Berhasil(R.string.dsn_unggah_berhasil, draf.nomor)
                    gagal == sisa.size -> PesanDesain.Gagal(pesanServer)
                    else -> PesanDesain.Gagal(null, R.string.dsn_unggah_sebagian, gagal)
                }
            )
        }
    }

    private suspend fun bukaVersi(d: DetailDesain, catatan: String, jumlah: Int) = PermintaanVersiDesain(
        kunciIdempotensi = "",
        versiData = d.versiData,
        catatan = catatan.ifEmpty { null },
        jumlahBerkasDirencanakan = jumlah
    ).let { isi ->
        val tanda = "versi"
        val permintaan = isi.copy(kunciIdempotensi = kunci.ambil(tanda, isi))
        when (val hasil = repositori.buatVersi(id, permintaan)) {
            is HasilData.Berhasil -> {
                kunci.lepas(tanda)
                terima(hasil.data.desain)
                hasil.data.desain.versi.first()
            }
            is HasilData.Galat -> {
                kunci.setelahGalat(tanda, hasil.status)
                gagal(hasil)
                null
            }
        }
    }

    /** Menjalankan tindakan sederhana dari daftar server: kirim ke pelanggan atau mulai revisi. */
    fun jalankan(kode: String) {
        val d = _keadaan.value.desain ?: return
        if (_keadaan.value.proses != null || d.tindakan(kode)?.boleh != true) return
        viewModelScope.launch {
            _keadaan.update { it.copy(proses = kode) }
            val isi = PermintaanTindakanDesain("", d.versiData, kode)
            val permintaan = isi.copy(kunciIdempotensi = kunci.ambil(kode, isi))
            when (val hasil = repositori.tindakan(id, permintaan)) {
                is HasilData.Berhasil -> {
                    kunci.lepas(kode)
                    terima(hasil.data.desain)
                    pesan(
                        PesanDesain.Berhasil(
                            if (kode == KodeTindakanDesain.MULAI_REVISI) {
                                R.string.dsn_revisi_berhasil
                            } else {
                                R.string.dsn_kirim_berhasil
                            }
                        )
                    )
                }
                is HasilData.Galat -> {
                    kunci.setelahGalat(kode, hasil.status)
                    gagal(hasil)
                }
            }
            _keadaan.update { it.copy(proses = null) }
        }
    }

    /** Menandai file final siap cetak; hanya bila semua butir cek sudah dicentang di layar. */
    fun tandaiSiapCetak(onSelesai: () -> Unit = {}) {
        val k = _keadaan.value
        val d = k.desain
        val butir = d?.cekSiapCetak?.butir.orEmpty()
        val lengkap = butir.isNotEmpty() && butir.all { it.kode in k.dicentang }
        if (d == null || !lengkap || k.proses != null) return
        val kode = KodeTindakanDesain.TANDAI_SIAP_CETAK
        viewModelScope.launch {
            _keadaan.update { it.copy(proses = kode) }
            val isi = PermintaanSiapCetak("", d.versiData, butir.map { it.kode })
            val permintaan = isi.copy(kunciIdempotensi = kunci.ambil(kode, isi))
            when (val hasil = repositori.siapCetak(id, permintaan)) {
                is HasilData.Berhasil -> {
                    kunci.lepas(kode)
                    terima(hasil.data.desain)
                    pesan(PesanDesain.Berhasil(R.string.dsn_siap_cetak_berhasil))
                    onSelesai()
                }
                is HasilData.Galat -> {
                    kunci.setelahGalat(kode, hasil.status)
                    gagal(hasil)
                }
            }
            _keadaan.update { it.copy(proses = null) }
        }
    }

    private fun terima(desain: DetailDesain) {
        _keadaan.update { k ->
            val butirServer = desain.cekSiapCetak?.butir.orEmpty()
            k.copy(
                desain = desain,
                memuat = false,
                galat = false,
                tidakDitemukan = false,
                // Centang di layar dipertahankan; butir yang sudah dicentang server ikut tercentang.
                dicentang = (k.dicentang + butirServer.filter { it.dicentang }.map { it.kode })
                    .intersect(butirServer.map { it.kode }.toSet())
            )
        }
    }

    private fun gagal(hasil: HasilData.Galat) {
        pesan(PesanDesain.Gagal(hasil.pesan))
        // Data berubah di tempat lain: muat ulang agar tombol dan versiData segar.
        if (hasil.status == STATUS_KONFLIK) muat()
    }

    private fun pesan(p: PesanDesain) {
        _keadaan.update { it.copy(pesan = p) }
    }
}

/**
 * Kunci idempotensi per tindakan. Kunci dipakai ulang selama isi permintaannya sama, agar ketukan ganda atau sambungan
 * putus tidak mencatat dua kali. Setelah server memutuskan (berhasil atau ditolak), kunci dilepas.
 */
internal class PenjagaKunci(private val buat: () -> String) {
    private val peta = mutableMapOf<String, Pair<Any, String>>()

    fun ambil(tanda: String, isi: Any): String {
        val ada = peta[tanda]
        if (ada != null && ada.first == isi) return ada.second
        return buat().also { peta[tanda] = isi to it }
    }

    fun lepas(tanda: String) {
        peta.remove(tanda)
    }

    /** Galat jaringan (status 0) menyimpan kunci untuk dicoba lagi; galat dari server berarti sudah diputuskan. */
    fun setelahGalat(tanda: String, status: Int) {
        if (status != 0) lepas(tanda)
    }
}

internal const val STATUS_KONFLIK = 409
internal const val KODE_TIDAK_DITEMUKAN = "TIDAK_DITEMUKAN"
