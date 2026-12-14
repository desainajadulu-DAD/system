package id.desainajadulu.fitur.pembayaran.layar

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import id.desainajadulu.core.data.HasilData
import id.desainajadulu.core.data.pembayaran.BuktiTertunda
import id.desainajadulu.core.data.pembayaran.DetailRefund
import id.desainajadulu.core.data.pembayaran.JenisBukti
import id.desainajadulu.core.data.pembayaran.KeuanganPesanan
import id.desainajadulu.core.data.pembayaran.PembayaranRepository
import id.desainajadulu.core.data.pembayaran.PermintaanAjukanRefund
import id.desainajadulu.core.data.pembayaran.PermintaanCatatTransferRefund
import id.desainajadulu.fitur.pembayaran.R
import id.desainajadulu.fitur.pembayaran.model.AturanPembayaran
import id.desainajadulu.fitur.pembayaran.model.FotoBukti
import id.desainajadulu.fitur.pembayaran.model.GalatCatat
import id.desainajadulu.fitur.pembayaran.model.GalatRefund
import java.time.LocalDate
import java.util.UUID
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch

data class KeadaanAjukanRefund(
    val keuangan: KeuanganPesanan? = null,
    val memuat: Boolean = true,
    val gagalMuat: Boolean = false,
    val nominalRp: Long? = null,
    val alasan: String = "",
    val tampilkanGalat: Boolean = false,
    val mengirim: Boolean = false,
    val selesaiId: String? = null,
    val gagal: PesanBayar.Gagal? = null
) {
    val galat: GalatRefund? get() = keuangan?.let {
        AturanPembayaran.periksaRefund(nominalRp, alasan, it.batasRefundRp)
    }
    val adaIsian: Boolean get() = nominalRp != null || alasan.isNotBlank()
}

/**
 * Pengajuan refund (TASK-041, BYR-10). Refund tidak langsung mengurangi dana: pengajuan masuk persetujuan
 * Pembatalan dan refund, lalu transfer dicatat terpisah dengan bukti.
 */
class AjukanRefundViewModel(
    private val repositori: PembayaranRepository,
    private val idPesanan: String,
    buatKunci: () -> String = { UUID.randomUUID().toString() }
) : ViewModel() {
    private val _keadaan = MutableStateFlow(KeadaanAjukanRefund())
    val keadaan: StateFlow<KeadaanAjukanRefund> = _keadaan.asStateFlow()
    private val kunci = PenjagaKunci(buatKunci)

    init {
        muat()
    }

    fun muat() {
        viewModelScope.launch {
            _keadaan.update { it.copy(memuat = true, gagalMuat = false) }
            when (val hasil = repositori.keuangan(idPesanan)) {
                is HasilData.Berhasil -> _keadaan.update { it.copy(keuangan = hasil.data.keuangan, memuat = false) }
                is HasilData.Galat -> _keadaan.update { it.copy(memuat = false, gagalMuat = true) }
            }
        }
    }

    fun ubahNominal(nilai: Long?) {
        if (!terkunci()) _keadaan.update { it.copy(nominalRp = nilai) }
    }

    fun ubahAlasan(teks: String) {
        if (!terkunci()) _keadaan.update { it.copy(alasan = teks) }
    }

    fun kirim() {
        val k = _keadaan.value
        if (terkunci() || k.keuangan == null) return
        if (k.galat != null) {
            _keadaan.update { it.copy(tampilkanGalat = true) }
            return
        }
        val isi = PermintaanAjukanRefund("", requireNotNull(k.nominalRp), k.alasan.trim())
        val permintaan = isi.copy(kunciIdempotensi = kunci.ambil(TANDA, isi))
        viewModelScope.launch {
            _keadaan.update { it.copy(mengirim = true, gagal = null) }
            when (val hasil = repositori.ajukanRefund(idPesanan, permintaan)) {
                is HasilData.Berhasil -> {
                    kunci.lepas(TANDA)
                    _keadaan.update { it.copy(mengirim = false, selesaiId = hasil.data.refund.refund.id) }
                }
                is HasilData.Galat -> {
                    kunci.setelahGalat(TANDA, hasil.status)
                    _keadaan.update { it.copy(mengirim = false, gagal = PesanBayar.Gagal(hasil.pesan)) }
                }
            }
        }
    }

    fun pesanDitampilkan() {
        _keadaan.update { it.copy(gagal = null) }
    }

    private fun terkunci() = _keadaan.value.mengirim || _keadaan.value.selesaiId != null

    private companion object {
        const val TANDA = "refund"
    }
}

data class KeadaanDetailRefund(
    val hariIni: LocalDate,
    val refund: DetailRefund? = null,
    val memuat: Boolean = true,
    val kodeGalat: String? = null,
    val pesanGalat: String? = null,
    val tanggalTransfer: LocalDate = hariIni,
    val catatan: String = "",
    val foto: List<FotoBukti> = emptyList(),
    val tampilkanGalat: Boolean = false,
    val mengirim: Boolean = false,
    val pesan: PesanBayar? = null,
    val buktiTertunda: List<BuktiTertunda> = emptyList()
) {
    val galat: GalatCatat? get() = AturanPembayaran.periksaTransfer(tanggalTransfer, foto, hariIni)
}

/** Detail refund dan pencatatan transfer refund beserta buktinya (TASK-041, BYR-10). */
class DetailRefundViewModel(
    private val repositori: PembayaranRepository,
    private val idRefund: String,
    private val unggah: UnggahBukti? = null,
    hariIni: () -> LocalDate = LocalDate::now,
    buatKunci: () -> String = { UUID.randomUUID().toString() }
) : ViewModel() {
    private val _keadaan = MutableStateFlow(KeadaanDetailRefund(hariIni()))
    val keadaan: StateFlow<KeadaanDetailRefund> = _keadaan.asStateFlow()
    private val kunci = PenjagaKunci(buatKunci)

    init {
        muat()
    }

    fun muat() {
        viewModelScope.launch {
            _keadaan.update { it.copy(memuat = true, kodeGalat = null, pesanGalat = null) }
            when (val hasil = repositori.detailRefund(idRefund)) {
                is HasilData.Berhasil -> _keadaan.update { it.copy(refund = hasil.data.refund, memuat = false) }
                is HasilData.Galat -> _keadaan.update {
                    it.copy(memuat = false, kodeGalat = hasil.kode, pesanGalat = hasil.pesan)
                }
            }
            segarkanTertunda()
        }
    }

    fun ubahTanggal(tanggal: LocalDate) = ubah { copy(tanggalTransfer = tanggal) }

    fun ubahCatatan(teks: String) = ubah { copy(catatan = teks) }

    fun tambahFoto(foto: List<FotoBukti>) = ubah {
        copy(foto = (this.foto + foto).distinctBy { it.uri }.take(AturanPembayaran.FOTO_MAKSIMAL))
    }

    fun hapusFoto(uri: String) = ubah { copy(foto = foto.filterNot { it.uri == uri }) }

    fun catatTransfer() {
        val k = _keadaan.value
        val r = k.refund
        if (r == null || k.mengirim) return
        if (k.galat != null) {
            _keadaan.update { it.copy(tampilkanGalat = true) }
            return
        }
        val isi = PermintaanCatatTransferRefund(
            kunciIdempotensi = "",
            versiData = r.versiData,
            tanggalTransfer = k.tanggalTransfer.toString(),
            catatan = k.catatan.trim().ifEmpty { null },
            jumlahBuktiDirencanakan = k.foto.size
        )
        val permintaan = isi.copy(kunciIdempotensi = kunci.ambil(TANDA, isi))
        val foto = k.foto
        viewModelScope.launch {
            _keadaan.update { it.copy(mengirim = true) }
            when (val hasil = repositori.catatTransferRefund(r.refund.id, permintaan)) {
                is HasilData.Berhasil -> {
                    kunci.lepas(TANDA)
                    val gagal = unggah?.titipkan(JenisBukti.REFUND, r.refund.id, foto) ?: foto.size
                    _keadaan.update {
                        it.copy(
                            refund = hasil.data.refund,
                            mengirim = false,
                            foto = emptyList(),
                            catatan = "",
                            tampilkanGalat = false,
                            pesan = PesanBayar.Berhasil(
                                if (gagal == 0) R.string.refund_transfer_tersimpan else R.string.bayar_foto_gagal_dibaca
                            )
                        )
                    }
                    segarkanTertunda()
                }
                is HasilData.Galat -> {
                    kunci.setelahGalat(TANDA, hasil.status)
                    _keadaan.update { it.copy(mengirim = false, pesan = PesanBayar.Gagal(hasil.pesan)) }
                    if (hasil.status == STATUS_KONFLIK) muat()
                }
            }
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

    private fun ubah(perubahan: KeadaanDetailRefund.() -> KeadaanDetailRefund) {
        if (!_keadaan.value.mengirim) _keadaan.update { it.perubahan() }
    }

    private suspend fun segarkanTertunda() {
        val tertunda = unggah?.tertunda(listOf(idRefund)).orEmpty()
        _keadaan.update { it.copy(buktiTertunda = tertunda) }
    }

    private companion object {
        const val TANDA = "transfer"
    }
}
