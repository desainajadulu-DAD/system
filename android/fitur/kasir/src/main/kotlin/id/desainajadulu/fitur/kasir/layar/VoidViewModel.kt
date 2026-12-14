package id.desainajadulu.fitur.kasir.layar

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import id.desainajadulu.core.data.HasilData
import id.desainajadulu.core.data.kasir.OrangKasir
import id.desainajadulu.core.data.kasir.PengajuanVoid
import id.desainajadulu.core.data.kasir.PermintaanAjukanVoid
import id.desainajadulu.core.data.kasir.PermintaanKeputusanVoid
import id.desainajadulu.core.data.kasir.TransaksiSesi
import id.desainajadulu.core.data.kasir.VoidKasirRepository
import id.desainajadulu.core.umum.ZonaWib
import id.desainajadulu.fitur.kasir.model.AturanVoid
import id.desainajadulu.fitur.kasir.model.StatusVoid
import id.desainajadulu.fitur.kasir.model.TabVoid
import java.time.Instant
import java.time.OffsetDateTime
import java.util.UUID
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch

/** Hasil tindakan untuk snackbar. [kode]: `DIAJUKAN`, `DISETUJUI`, `DITOLAK`, atau kode galat server. */
data class PesanVoid(val kode: String, val pesan: String?)

/** Daftar yang dimuat dari server: isi, sedang memuat, atau galat. */
data class DaftarMuat<T>(val isi: List<T> = emptyList(), val memuat: Boolean = true, val galat: HasilData.Galat? = null)

data class KeadaanVoid(
    /** `null` bila pengguna tidak sedang membuka kasir (misalnya Manager): hanya tab persetujuan. */
    val sesiId: String?,
    val tab: TabVoid = if (sesiId == null) TabVoid.PERSETUJUAN else TabVoid.TRANSAKSI,
    val transaksi: DaftarMuat<TransaksiSesi> = DaftarMuat(),
    val menunggu: DaftarMuat<PengajuanVoid> = DaftarMuat(),
    val tersambungServer: Boolean = false,
    /** Transaksi yang sedang diisi alasan void-nya (lembar terbuka). */
    val ajukan: TransaksiSesi? = null,
    /** Pengajuan yang menunggu konfirmasi setuju (dialog terbuka). */
    val setujui: PengajuanVoid? = null,
    /** Pengajuan yang sedang diisi alasan penolakannya (lembar terbuka). */
    val tolak: PengajuanVoid? = null,
    /** Id transaksi atau pengajuan yang sedang dikirim; tombol lain menunggu. */
    val memproses: String? = null,
    val pesan: PesanVoid? = null
) {
    val adaSesi: Boolean get() = sesiId != null
}

/**
 * Void transaksi kasir (TASK-117; keputusan Owner N21). Kasir mengajukan void beralasan dari daftar transaksi sesi;
 * Manager atau Owner memutuskannya di tab persetujuan. Hak dan aturan resmi diperiksa server; data dan pengiriman
 * lewat [SumberVoid].
 */
class VoidViewModel(
    repositori: VoidKasirRepository,
    sesiId: String?,
    pelaku: OrangKasir,
    peran: String?,
    jam: () -> Long = System::currentTimeMillis,
    buatId: () -> String = { UUID.randomUUID().toString() }
) : ViewModel() {
    private val sumber = SumberVoid(repositori, sesiId, pelaku, peran, jam, buatId)
    private val _keadaan = MutableStateFlow(KeadaanVoid(sesiId = sesiId, tersambungServer = sumber.resmi))
    val keadaan: StateFlow<KeadaanVoid> = _keadaan.asStateFlow()

    fun muat() {
        viewModelScope.launch {
            if (_keadaan.value.adaSesi) {
                _keadaan.update { it.copy(transaksi = it.transaksi.copy(memuat = true, galat = null)) }
                val hasil = sumber.transaksi()
                _keadaan.update { it.copy(transaksi = hasil.keDaftar()) }
            }
            _keadaan.update { it.copy(menunggu = it.menunggu.copy(memuat = true, galat = null)) }
            val hasil = sumber.menunggu()
            _keadaan.update { it.copy(menunggu = hasil.keDaftar()) }
        }
    }

    fun pilihTab(tab: TabVoid) = _keadaan.update {
        if (tab == TabVoid.TRANSAKSI &&
            !it.adaSesi
        ) {
            it
        } else {
            it.copy(tab = tab)
        }
    }

    /** Lembar alasan void untuk transaksi ini; hanya bila server mengizinkan pengguna ini mengajukan. */
    fun mulaiAjukan(transaksi: TransaksiSesi) = _keadaan.update {
        if (transaksi.bolehDiajukanVoid && it.memproses == null) it.copy(ajukan = transaksi) else it
    }

    fun kirimAjukan(alasan: String) {
        val transaksi = _keadaan.value.ajukan ?: return
        if (!AturanVoid.alasanSah(alasan)) return
        jalankan(transaksi.id, "DIAJUKAN") { sumber.ajukan(transaksi, alasan.trim()) }
    }

    fun mulaiSetujui(pengajuan: PengajuanVoid) = _keadaan.update {
        if (pengajuan.bolehDiputuskan && it.memproses == null) it.copy(setujui = pengajuan) else it
    }

    fun konfirmasiSetujui() {
        val pengajuan = _keadaan.value.setujui ?: return
        jalankan(pengajuan.id, StatusVoid.DISETUJUI.kode) { sumber.putuskan(pengajuan, setuju = true, catatan = null) }
    }

    fun mulaiTolak(pengajuan: PengajuanVoid) = _keadaan.update {
        if (pengajuan.bolehDiputuskan && it.memproses == null) it.copy(tolak = pengajuan) else it
    }

    fun kirimTolak(alasan: String) {
        val pengajuan = _keadaan.value.tolak ?: return
        if (!AturanVoid.alasanSah(alasan)) return
        jalankan(pengajuan.id, StatusVoid.DITOLAK.kode) {
            sumber.putuskan(pengajuan, setuju = false, catatan = alasan.trim())
        }
    }

    fun tutupLembar() = _keadaan.update {
        if (it.memproses ==
            null
        ) {
            it.copy(ajukan = null, setujui = null, tolak = null)
        } else {
            it
        }
    }

    fun pesanDitampilkan() = _keadaan.update { it.copy(pesan = null) }

    /**
     * Kirim satu tindakan. Berhasil: terapkan hasilnya ke kedua daftar, lalu (server) muat ulang agar hak tombol
     * dan ringkasan mengikuti server. Gagal: tampilkan pesan server; lembar ditutup agar staf membaca keadaan terbaru.
     */
    private fun jalankan(id: String, kodeBerhasil: String, kirim: suspend () -> HasilData<PengajuanVoid>) {
        if (_keadaan.value.memproses != null) return
        _keadaan.update { it.copy(memproses = id) }
        viewModelScope.launch {
            val hasil = kirim()
            _keadaan.update { k ->
                val dasar = k.copy(memproses = null, ajukan = null, setujui = null, tolak = null)
                when (hasil) {
                    is HasilData.Berhasil -> dasar.copy(
                        transaksi = dasar.transaksi.copy(isi = AturanVoid.terapkan(dasar.transaksi.isi, hasil.data)),
                        menunggu = dasar.menunggu.copy(isi = AturanVoid.gantiMenunggu(dasar.menunggu.isi, hasil.data)),
                        pesan = PesanVoid(kodeBerhasil, null)
                    )
                    is HasilData.Galat -> dasar.copy(pesan = PesanVoid(hasil.kode, hasil.pesan))
                }
            }
            if (sumber.resmi) muat()
        }
    }
}

private fun <T> HasilData<List<T>>.keDaftar(): DaftarMuat<T> = when (this) {
    is HasilData.Berhasil -> DaftarMuat(isi = data, memuat = false)
    is HasilData.Galat -> DaftarMuat(memuat = false, galat = this)
}

/**
 * Sumber data void. Tersambung server: setiap tindakan membawa kunci idempotensi yang dipakai ulang bila tindakan yang
 * sama dikirim lagi (sinyal putus), sehingga satu void tidak tercatat dua kali. Data contoh: tindakan diterapkan di HP
 * dengan aturan yang sama agar tampilan bisa ditinjau tanpa server.
 */
internal class SumberVoid(
    private val repositori: VoidKasirRepository,
    private val sesiId: String?,
    private val pelaku: OrangKasir,
    private val peran: String?,
    private val jam: () -> Long,
    private val buatId: () -> String
) {
    val resmi: Boolean get() = repositori.sumberResmi
    private val kunci = mutableMapOf<String, String>()

    /** Data contoh yang diubah di HP; dimuat sekali dari repositori palsu agar tidak hilang saat layar kembali. */
    private var contohTransaksi: List<TransaksiSesi>? = null
    private var contohMenunggu: List<PengajuanVoid>? = null

    suspend fun transaksi(): HasilData<List<TransaksiSesi>> {
        val tersimpan = contohTransaksi
        return when {
            sesiId == null -> HasilData.Berhasil(emptyList())
            tersimpan != null -> HasilData.Berhasil(tersimpan)
            else -> when (val hasil = repositori.transaksiSesi(sesiId)) {
                is HasilData.Berhasil -> {
                    if (!resmi) contohTransaksi = hasil.data.transaksi
                    HasilData.Berhasil(hasil.data.transaksi)
                }
                is HasilData.Galat -> hasil
            }
        }
    }

    suspend fun menunggu(): HasilData<List<PengajuanVoid>> {
        contohMenunggu?.let { return HasilData.Berhasil(it) }
        return when (val hasil = repositori.daftar(StatusVoid.MENUNGGU.kode)) {
            is HasilData.Berhasil -> {
                val isi = hasil.data.pengajuan.filter { it.status == StatusVoid.MENUNGGU.kode }
                if (!resmi) contohMenunggu = isi
                HasilData.Berhasil(isi)
            }
            is HasilData.Galat -> hasil
        }
    }

    suspend fun ajukan(transaksi: TransaksiSesi, alasan: String): HasilData<PengajuanVoid> {
        if (!resmi) return terapkanContoh(AturanVoid.pengajuanContoh(transaksi, alasan, pelaku, peran, sekarang()))
        val k = kunci.getOrPut("ajukan:${transaksi.id}:$alasan", buatId)
        return when (val hasil = repositori.ajukan(transaksi.id, PermintaanAjukanVoid(k, alasan))) {
            is HasilData.Berhasil -> HasilData.Berhasil(hasil.data.pengajuan)
            is HasilData.Galat -> hasil
        }
    }

    suspend fun putuskan(pengajuan: PengajuanVoid, setuju: Boolean, catatan: String?): HasilData<PengajuanVoid> {
        if (!resmi) return terapkanContoh(AturanVoid.putuskanContoh(pengajuan, setuju, catatan, pelaku, sekarang()))
        val keputusan = if (setuju) "SETUJUI" else "TOLAK"
        val k = kunci.getOrPut("putuskan:${pengajuan.id}:$keputusan:${catatan.orEmpty()}", buatId)
        return when (val hasil = repositori.putuskan(pengajuan.id, PermintaanKeputusanVoid(k, keputusan, catatan))) {
            is HasilData.Berhasil -> HasilData.Berhasil(hasil.data.pengajuan)
            is HasilData.Galat -> hasil
        }
    }

    private fun terapkanContoh(pengajuan: PengajuanVoid): HasilData<PengajuanVoid> {
        contohTransaksi = contohTransaksi?.let { AturanVoid.terapkan(it, pengajuan) }
        contohMenunggu = AturanVoid.gantiMenunggu(contohMenunggu.orEmpty(), pengajuan)
        return HasilData.Berhasil(pengajuan)
    }

    private fun sekarang(): String = OffsetDateTime.ofInstant(Instant.ofEpochMilli(jam()), ZonaWib).toString()
}
