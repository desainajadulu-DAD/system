package id.desainajadulu.fitur.pembayaran.layar

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import id.desainajadulu.core.data.HasilData
import id.desainajadulu.core.data.pembayaran.BuktiTertunda
import id.desainajadulu.core.data.pembayaran.DetailPembayaran
import id.desainajadulu.core.data.pembayaran.PembayaranRepository
import id.desainajadulu.core.data.pembayaran.PermintaanBalik
import id.desainajadulu.core.data.pembayaran.PermintaanVerifikasi
import id.desainajadulu.core.data.pembayaran.ResponsPembayaran
import id.desainajadulu.core.data.pembayaran.StatusPembayaran
import id.desainajadulu.fitur.pembayaran.R
import java.util.UUID
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch

/** Kode tindakan dari server untuk detail pembayaran. */
object TindakanBayarKode {
    const val VERIFIKASI = "VERIFIKASI"
    const val TOLAK = "TOLAK"
    const val BALIK = "BALIK"
}

data class KeadaanDetailBayar(
    val pembayaran: DetailPembayaran? = null,
    val memuat: Boolean = true,
    val kodeGalat: String? = null,
    val pesanGalat: String? = null,
    /** Kode tindakan yang sedang dikirim; tombolnya menampilkan indikator dan tidak bisa ditekan ulang. */
    val tindakanBerjalan: String? = null,
    val pesan: PesanBayar? = null,
    /** `true` sesaat setelah verifikasi diterima server: layar memutar animasi centang dan getaran konfirmasi. */
    val baruDiverifikasi: Boolean = false,
    val buktiTertunda: List<BuktiTertunda> = emptyList()
)

/**
 * Detail dan verifikasi pembayaran (TASK-041, BYR-05 sampai BYR-08). Verifikasi hanya dari mutasi rekening atau
 * tutup kasir, bukan dari foto (R06); pencatat tidak boleh memverifikasi (R07). Tindakan yang boleh datang dari
 * server; layar tidak menambah tindakan sendiri.
 */
class DetailPembayaranViewModel(
    private val repositori: PembayaranRepository,
    private val idPembayaran: String,
    private val unggah: UnggahBukti? = null,
    buatKunci: () -> String = { UUID.randomUUID().toString() }
) : ViewModel() {
    private val _keadaan = MutableStateFlow(KeadaanDetailBayar())
    val keadaan: StateFlow<KeadaanDetailBayar> = _keadaan.asStateFlow()
    private val kunci = PenjagaKunci(buatKunci)

    init {
        muat()
    }

    fun muat() {
        viewModelScope.launch {
            _keadaan.update { it.copy(memuat = true, kodeGalat = null, pesanGalat = null) }
            when (val hasil = repositori.detail(idPembayaran)) {
                is HasilData.Berhasil -> _keadaan.update { it.copy(pembayaran = hasil.data.pembayaran, memuat = false) }
                is HasilData.Galat -> _keadaan.update {
                    it.copy(memuat = false, kodeGalat = hasil.kode, pesanGalat = hasil.pesan)
                }
            }
            segarkanTertunda()
        }
    }

    fun verifikasi(sumber: String) =
        putuskan(TindakanBayarKode.VERIFIKASI, StatusPembayaran.TERVERIFIKASI, sumber, null)

    fun tolak(alasan: String) = putuskan(TindakanBayarKode.TOLAK, StatusPembayaran.DITOLAK, null, alasan.trim())

    fun balik(alasan: String) {
        val p = _keadaan.value.pembayaran ?: return
        val isi = PermintaanBalik("", p.versiData, alasan.trim())
        jalankan(TindakanBayarKode.BALIK, isi, R.string.bayar_dibalik_tersimpan) { k ->
            repositori.balik(p.id, isi.copy(kunciIdempotensi = k))
        }
    }

    fun buangTertunda(idLokal: String) {
        viewModelScope.launch {
            unggah?.buang(idLokal)
            segarkanTertunda()
        }
    }

    fun pesanDitampilkan() {
        _keadaan.update { it.copy(pesan = null) }
    }

    fun animasiSelesai() {
        _keadaan.update { it.copy(baruDiverifikasi = false) }
    }

    private fun putuskan(kode: String, hasil: String, sumber: String?, alasan: String?) {
        val p = _keadaan.value.pembayaran ?: return
        val isi = PermintaanVerifikasi("", p.versiData, hasil, sumber, alasan)
        val teks = if (hasil ==
            StatusPembayaran.TERVERIFIKASI
        ) {
            R.string.bayar_terverifikasi_tersimpan
        } else {
            R.string.bayar_ditolak_tersimpan
        }
        jalankan(kode, isi, teks) { k -> repositori.verifikasi(p.id, isi.copy(kunciIdempotensi = k)) }
    }

    private fun jalankan(
        kode: String,
        isi: Any,
        teksBerhasil: Int,
        kirim: suspend (String) -> HasilData<ResponsPembayaran>
    ) {
        val p = _keadaan.value.pembayaran ?: return
        val t = p.tindakan.firstOrNull { it.kode == kode }
        if (t?.boleh != true || _keadaan.value.tindakanBerjalan != null) return
        val k = kunci.ambil(kode, isi)
        viewModelScope.launch {
            _keadaan.update { it.copy(tindakanBerjalan = kode) }
            when (val hasil = kirim(k)) {
                is HasilData.Berhasil -> {
                    kunci.lepas(kode)
                    _keadaan.update {
                        it.copy(
                            pembayaran = hasil.data.pembayaran,
                            tindakanBerjalan = null,
                            pesan = PesanBayar.Berhasil(teksBerhasil),
                            baruDiverifikasi = kode == TindakanBayarKode.VERIFIKASI
                        )
                    }
                }
                is HasilData.Galat -> {
                    kunci.setelahGalat(kode, hasil.status)
                    _keadaan.update { it.copy(tindakanBerjalan = null, pesan = PesanBayar.Gagal(hasil.pesan)) }
                    if (hasil.status == STATUS_KONFLIK) muat()
                }
            }
        }
    }

    private suspend fun segarkanTertunda() {
        val tertunda = unggah?.tertunda(listOf(idPembayaran)).orEmpty()
        _keadaan.update { it.copy(buktiTertunda = tertunda) }
    }
}
