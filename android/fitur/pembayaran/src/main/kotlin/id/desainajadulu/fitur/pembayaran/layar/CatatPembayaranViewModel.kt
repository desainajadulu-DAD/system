package id.desainajadulu.fitur.pembayaran.layar

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import id.desainajadulu.core.data.HasilData
import id.desainajadulu.core.data.pembayaran.JenisBukti
import id.desainajadulu.core.data.pembayaran.KeuanganPesanan
import id.desainajadulu.core.data.pembayaran.MetodeBayar
import id.desainajadulu.core.data.pembayaran.PembayaranRepository
import id.desainajadulu.core.data.pembayaran.PermintaanCatatPembayaran
import id.desainajadulu.fitur.pembayaran.model.AturanPembayaran
import id.desainajadulu.fitur.pembayaran.model.FormulirCatat
import id.desainajadulu.fitur.pembayaran.model.FotoBukti
import id.desainajadulu.fitur.pembayaran.model.GalatCatat
import java.time.LocalDate
import java.util.UUID
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch

/** Hasil catat: id pembayaran baru dan jumlah foto yang gagal dibaca dari HP. */
data class HasilCatat(val pembayaranId: String, val fotoGagal: Int)

data class KeadaanCatat(
    val hariIni: LocalDate,
    val formulir: FormulirCatat = FormulirCatat(tanggalBayar = hariIni),
    val keuangan: KeuanganPesanan? = null,
    val memuat: Boolean = true,
    val gagalMuat: Boolean = false,
    /** Galat formulir baru ditampilkan setelah staf menekan Simpan sekali, agar formulir kosong tidak penuh merah. */
    val tampilkanGalat: Boolean = false,
    val mengirim: Boolean = false,
    val selesai: HasilCatat? = null,
    val gagal: PesanBayar.Gagal? = null
) {
    val galat: GalatCatat? get() = keuangan?.let { AturanPembayaran.periksaCatat(formulir, it, hariIni) }
}

/**
 * Formulir catat pembayaran (TASK-041, BYR-03). Pembayaran tercatat berstatus Menunggu verifikasi; foto bukti
 * dititipkan ke antrean unggah setelah server menerima catatan, sehingga sinyal buruk tidak menggagalkan pencatatan.
 */
class CatatPembayaranViewModel(
    private val repositori: PembayaranRepository,
    private val idPesanan: String,
    private val unggah: UnggahBukti? = null,
    hariIni: () -> LocalDate = LocalDate::now,
    buatKunci: () -> String = { UUID.randomUUID().toString() }
) : ViewModel() {
    private val _keadaan = MutableStateFlow(KeadaanCatat(hariIni()))
    val keadaan: StateFlow<KeadaanCatat> = _keadaan.asStateFlow()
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

    fun pilihMetode(kode: String) = ubah {
        copy(metode = kode, rekeningTujuanId = if (kode == MetodeBayar.TUNAI) null else rekeningTujuanId)
    }

    fun ubahNominal(nilai: Long?) = ubah { copy(nominalRp = nilai) }

    fun ubahTanggal(tanggal: LocalDate) = ubah { copy(tanggalBayar = tanggal) }

    fun pilihRekening(id: String) = ubah { copy(rekeningTujuanId = id) }

    /** Kolom teks bebas formulir (nama pengirim dan catatan) dikirim bersama dari layar. */
    fun ubahTeks(namaPengirim: String, catatan: String) = ubah { copy(namaPengirim = namaPengirim, catatan = catatan) }

    /** Foto di atas batas [AturanPembayaran.FOTO_MAKSIMAL] diabaikan. */
    fun tambahFoto(foto: List<FotoBukti>) = ubah {
        copy(foto = (this.foto + foto).distinctBy { it.uri }.take(AturanPembayaran.FOTO_MAKSIMAL))
    }

    fun hapusFoto(uri: String) = ubah { copy(foto = foto.filterNot { it.uri == uri }) }

    fun kirim() {
        val k = _keadaan.value
        if (k.mengirim || k.keuangan == null || k.selesai != null) return
        if (k.galat != null) {
            _keadaan.update { it.copy(tampilkanGalat = true) }
            return
        }
        val f = k.formulir
        val isi = PermintaanCatatPembayaran(
            kunciIdempotensi = "",
            metode = requireNotNull(f.metode),
            nominalRp = requireNotNull(f.nominalRp),
            tanggalBayar = f.tanggalBayar.toString(),
            rekeningTujuanId = f.rekeningTujuanId.takeIf { f.metode != MetodeBayar.TUNAI },
            namaPengirim = f.namaPengirim.trim().ifEmpty { null },
            catatan = f.catatan.trim().ifEmpty { null },
            jumlahBuktiDirencanakan = f.foto.size
        )
        val permintaan = isi.copy(kunciIdempotensi = kunci.ambil(TANDA, isi))
        viewModelScope.launch {
            _keadaan.update { it.copy(mengirim = true, gagal = null) }
            when (val hasil = repositori.catat(idPesanan, permintaan)) {
                is HasilData.Berhasil -> {
                    kunci.lepas(TANDA)
                    val id = hasil.data.pembayaran.id
                    val gagal = if (f.foto.isEmpty()) {
                        0
                    } else {
                        unggah?.titipkan(JenisBukti.PEMBAYARAN, id, f.foto)
                            ?: f.foto.size
                    }
                    _keadaan.update { it.copy(mengirim = false, selesai = HasilCatat(id, gagal)) }
                }
                is HasilData.Galat -> {
                    kunci.setelahGalat(TANDA, hasil.status)
                    _keadaan.update { it.copy(mengirim = false, gagal = PesanBayar.Gagal(hasil.pesan)) }
                    if (hasil.status == STATUS_KONFLIK) muat()
                }
            }
        }
    }

    fun pesanDitampilkan() {
        _keadaan.update { it.copy(gagal = null) }
    }

    private fun ubah(perubahan: FormulirCatat.() -> FormulirCatat) {
        if (_keadaan.value.mengirim || _keadaan.value.selesai != null) return
        _keadaan.update { it.copy(formulir = it.formulir.perubahan()) }
    }

    private companion object {
        const val TANDA = "catat"
    }
}
