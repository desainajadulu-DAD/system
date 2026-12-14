package id.desainajadulu.fitur.pesanan.layar

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import id.desainajadulu.core.data.HasilData
import id.desainajadulu.core.data.pesanan.DetailPesanan
import id.desainajadulu.core.data.pesanan.PermintaanUbahCatatanPesanan
import id.desainajadulu.core.data.pesanan.PermintaanUbahStatusPesanan
import id.desainajadulu.core.data.pesanan.PesananRepository
import id.desainajadulu.core.data.pesanan.ResponsPesanan
import java.util.UUID
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch

/** Hasil tindakan yang ditampilkan sekali sebagai snackbar, lalu dihapus layar. */
sealed interface KabarPesanan {
    data class StatusDipindah(val status: String) : KabarPesanan

    data object CatatanDisimpan : KabarPesanan

    data class Gagal(val galat: HasilData.Galat) : KabarPesanan
}

data class KeadaanDetailPesanan(
    val memuat: Boolean = true,
    val pesanan: DetailPesanan? = null,
    val galat: HasilData.Galat? = null,
    /** Status tujuan yang sedang dikirim; tombol tindakan menampilkan indikator dan tidak bisa ditekan ulang. */
    val mengirim: String? = null,
    val kabar: KabarPesanan? = null
)

/**
 * Detail pesanan: garis waktu, pekerjaan per jalur, pembayaran, dan tindakan dari server. Layar hanya menampilkan
 * tindakan yang dikirim server untuk peran pemanggil; server tetap menolak tindakan lain (PRD 5.2, PSN-02).
 */
class DetailPesananViewModel(
    private val id: String,
    private val repositori: PesananRepository,
    private val kunciBaru: () -> String = { UUID.randomUUID().toString() }
) : ViewModel() {
    private val _keadaan = MutableStateFlow(KeadaanDetailPesanan())
    val keadaan: StateFlow<KeadaanDetailPesanan> = _keadaan.asStateFlow()

    // Satu kunci idempotensi per percobaan perpindahan; dipakai ulang bila staf menekan ulang setelah galat jaringan.
    private var kunciTertunda: Pair<String, String>? = null

    fun muat() {
        viewModelScope.launch {
            _keadaan.update { it.copy(memuat = true, galat = null) }
            when (val hasil = repositori.detail(id)) {
                is HasilData.Berhasil -> _keadaan.update { it.copy(memuat = false, pesanan = hasil.data.pesanan) }
                is HasilData.Galat -> _keadaan.update { it.copy(memuat = false, galat = hasil) }
            }
        }
    }

    fun ubahStatus(statusTujuan: String) {
        val p = _keadaan.value.pesanan ?: return
        if (_keadaan.value.mengirim != null) return
        val kunci = kunciTertunda?.takeIf { it.first == statusTujuan }?.second ?: kunciBaru()
        kunciTertunda = statusTujuan to kunci
        _keadaan.update { it.copy(mengirim = statusTujuan) }
        viewModelScope.launch {
            val hasil = repositori.ubahStatus(p.id, PermintaanUbahStatusPesanan(kunci, statusTujuan, p.versi))
            if (hasil is HasilData.Berhasil) kunciTertunda = null
            terima(hasil, KabarPesanan.StatusDipindah(statusTujuan))
        }
    }

    fun simpanCatatan(catatan: String) {
        val p = _keadaan.value.pesanan ?: return
        viewModelScope.launch {
            terima(
                repositori.ubahCatatan(p.id, PermintaanUbahCatatanPesanan(catatan, p.versi)),
                KabarPesanan.CatatanDisimpan
            )
        }
    }

    fun kabarDitampilkan() = _keadaan.update { it.copy(kabar = null) }

    private fun terima(hasil: HasilData<ResponsPesanan>, berhasil: KabarPesanan) {
        when (hasil) {
            is HasilData.Berhasil -> _keadaan.update {
                it.copy(mengirim = null, pesanan = hasil.data.pesanan, kabar = berhasil)
            }
            is HasilData.Galat -> {
                _keadaan.update { it.copy(mengirim = null, kabar = KabarPesanan.Gagal(hasil)) }
                // Data di server sudah berubah: muat ulang agar tindakan dan versi sesuai keadaan terbaru.
                if (hasil.kode == "PESANAN_SUDAH_BERUBAH" || hasil.kode == "TRANSISI_STATUS_DITOLAK") muat()
            }
        }
    }
}
