package id.desainajadulu.fitur.pesanan.layar

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import id.desainajadulu.core.data.HasilData
import id.desainajadulu.core.data.pesanan.DetailPesanan
import id.desainajadulu.core.data.pesanan.PermintaanTindakanPesanan
import id.desainajadulu.core.data.pesanan.PermintaanUbahCatatan
import id.desainajadulu.core.data.pesanan.PesananRepository
import id.desainajadulu.core.data.pesanan.TindakanPesanan
import java.util.UUID
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch

/** Hasil satu tindakan untuk snackbar; dihapus layar setelah ditampilkan. */
sealed interface PesanDetail {
    data object TindakanTersimpan : PesanDetail

    data object CatatanTersimpan : PesanDetail

    /** [pesan] dari server; `null` berarti galat di sisi aplikasi (misalnya jaringan). */
    data class Gagal(val pesan: String?) : PesanDetail
}

data class KeadaanDetailPesanan(
    val pesanan: DetailPesanan? = null,
    val memuat: Boolean = true,
    /** Kode galat saat memuat; `TIDAK_DITEMUKAN` ditampilkan sebagai layar kosong. */
    val kodeGalatMuat: String? = null,
    val pesanGalatMuat: String? = null,
    /** Tindakan yang sedang dikirim; tombolnya menampilkan indikator dan tidak bisa ditekan ulang. */
    val tindakanBerjalan: TindakanPesanan? = null,
    val pesan: PesanDetail? = null
)

/**
 * Detail pesanan: garis waktu, item per jalur, pembayaran, dan tindakan sesuai peran (TASK-040). Daftar tindakan
 * datang dari server; ViewModel tidak menambah tindakan sendiri. Setiap tindakan memakai kunci idempotensi yang
 * dipakai ulang saat dicoba lagi, agar ketukan ganda atau sambungan putus tidak menjalankannya dua kali.
 */
class DetailPesananViewModel(
    private val repositori: PesananRepository,
    private val idPesanan: String,
    private val buatKunci: () -> String = { UUID.randomUUID().toString() }
) : ViewModel() {
    private val _keadaan = MutableStateFlow(KeadaanDetailPesanan())
    val keadaan: StateFlow<KeadaanDetailPesanan> = _keadaan.asStateFlow()

    /** Kunci per tindakan (kode + pekerjaan); dihapus setelah berhasil. */
    private val kunciTindakan = mutableMapOf<String, String>()
    private var kunciCatatan: Pair<String, String>? = null

    init {
        muat()
    }

    fun muat() {
        viewModelScope.launch {
            _keadaan.update { it.copy(memuat = true, kodeGalatMuat = null, pesanGalatMuat = null) }
            when (val hasil = repositori.detail(idPesanan)) {
                is HasilData.Berhasil -> _keadaan.update { it.copy(pesanan = hasil.data.pesanan, memuat = false) }
                is HasilData.Galat -> _keadaan.update {
                    it.copy(memuat = false, kodeGalatMuat = hasil.kode, pesanGalatMuat = hasil.pesan)
                }
            }
        }
    }

    fun jalankan(t: TindakanPesanan, alasan: String? = null) {
        val p = _keadaan.value.pesanan ?: return
        if (!t.boleh || _keadaan.value.tindakanBerjalan != null) return
        val tanda = "${t.kode}:${t.pekerjaanId}"
        val kunci = kunciTindakan.getOrPut(tanda, buatKunci)
        viewModelScope.launch {
            _keadaan.update { it.copy(tindakanBerjalan = t) }
            val permintaan = PermintaanTindakanPesanan(kunci, p.versiData, t.kode, t.pekerjaanId, alasan?.trim())
            when (val hasil = repositori.tindakan(p.id, permintaan)) {
                is HasilData.Berhasil -> {
                    kunciTindakan.remove(tanda)
                    _keadaan.update {
                        it.copy(
                            pesanan = hasil.data.pesanan,
                            tindakanBerjalan = null,
                            pesan = PesanDetail.TindakanTersimpan
                        )
                    }
                }
                is HasilData.Galat -> {
                    // Galat dari server (bukan jaringan) berarti permintaan sudah diputuskan; kunci baru untuk
                    // percobaan berikutnya, dan data dimuat ulang karena statusnya mungkin sudah berubah.
                    if (hasil.status != 0) kunciTindakan.remove(tanda)
                    _keadaan.update { it.copy(tindakanBerjalan = null, pesan = PesanDetail.Gagal(hasil.pesan)) }
                    if (hasil.status == STATUS_KONFLIK) muat()
                }
            }
        }
    }

    /** Menyimpan catatan dari formulir ubah catatan; teks kosong menghapus catatan. */
    fun simpanCatatan(teks: String) {
        val p = _keadaan.value.pesanan ?: return
        val rapi = teks.trim()
        val kunci = kunciCatatan?.takeIf { it.first == rapi }?.second ?: buatKunci()
        kunciCatatan = rapi to kunci
        viewModelScope.launch {
            val hasil = repositori.ubahCatatan(p.id, PermintaanUbahCatatan(kunci, p.versiData, rapi.ifEmpty { null }))
            when (hasil) {
                is HasilData.Berhasil -> {
                    kunciCatatan = null
                    _keadaan.update { it.copy(pesanan = hasil.data.pesanan, pesan = PesanDetail.CatatanTersimpan) }
                }
                is HasilData.Galat -> _keadaan.update { it.copy(pesan = PesanDetail.Gagal(hasil.pesan)) }
            }
        }
    }

    fun pesanDitampilkan() {
        _keadaan.update { it.copy(pesan = null) }
    }

    private companion object {
        const val STATUS_KONFLIK = 409
    }
}
