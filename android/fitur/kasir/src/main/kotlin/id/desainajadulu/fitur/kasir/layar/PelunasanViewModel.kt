package id.desainajadulu.fitur.kasir.layar

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import id.desainajadulu.core.data.HasilData
import id.desainajadulu.core.data.kasir.HasilBayarPelunasan
import id.desainajadulu.core.data.kasir.PelunasanKasirRepository
import id.desainajadulu.core.data.kasir.PermintaanBayarPelunasan
import id.desainajadulu.core.data.kasir.PesananPelunasan
import id.desainajadulu.core.data.kasir.TagihanPelunasan
import id.desainajadulu.fitur.kasir.model.AturanPelunasan
import id.desainajadulu.fitur.kasir.model.IsianPelunasan
import id.desainajadulu.fitur.kasir.model.MasalahPelunasan
import id.desainajadulu.fitur.kasir.model.MetodeBayar
import java.util.UUID
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch

data class KeadaanPelunasan(
    /** Sesi kasir yang dibuka pengguna ini; `null` bila kasir belum dibuka (hanya bisa melihat tagihan). */
    val sesiId: String?,
    val tersambungServer: Boolean = false,
    val kataCari: String = "",
    /** `null` sebelum mencari. */
    val hasil: DaftarMuat<PesananPelunasan>? = null,
    /** Pesanan yang sedang dibuka tagihannya. */
    val dipilih: PesananPelunasan? = null,
    val tagihan: TagihanPelunasan? = null,
    val memuatTagihan: Boolean = false,
    val galatTagihan: HasilData.Galat? = null,
    val metode: MetodeBayar = MetodeBayar.TUNAI,
    val nominalRp: Long? = null,
    val diterimaRp: Long? = null,
    val memproses: Boolean = false,
    /** Pembayaran yang baru tercatat; layar menampilkan ringkasannya sampai kasir menekan Selesai. */
    val hasilBayar: HasilBayarPelunasan? = null,
    /** Galat pengiriman, ditampilkan sekali lewat snackbar. */
    val galatKirim: HasilData.Galat? = null
) {
    val isian: IsianPelunasan?
        get() = tagihan?.let {
            IsianPelunasan(
                adaSesi = sesiId != null,
                bolehBayar = it.bolehBayar,
                bolehKelebihan = it.bolehKelebihan,
                sisaRp = it.ringkasan.sisaRp,
                metode = metode,
                nominalRp = nominalRp,
                diterimaRp = diterimaRp
            )
        }

    val masalah: MasalahPelunasan? get() = isian?.let(AturanPelunasan::masalah)

    val bisaKirim: Boolean get() = tagihan != null && masalah == null && !memproses

    val kelebihanRp: Long get() = AturanPelunasan.kelebihan(nominalRp, tagihan?.ringkasan?.sisaRp ?: 0)

    val kembalianRp: Long? get() = if (metode ==
        MetodeBayar.TUNAI
    ) {
        AturanPelunasan.kembalian(nominalRp, diterimaRp)
    } else {
        null
    }

    /** Isian yang berbeda dari bawaan (nominal = sisa, uang diterima kosong); dikonfirmasi sebelum ditinggalkan. */
    val adaPerubahan: Boolean
        get() = hasilBayar == null && tagihan != null && (diterimaRp != null || nominalRp != bawaanNominal(tagihan))
}

private fun bawaanNominal(tagihan: TagihanPelunasan): Long? = tagihan.ringkasan.sisaRp.takeIf {
    it > 0 &&
        tagihan.bolehBayar
}

/**
 * Pelunasan pesanan proyek di kasir (TASK-118; keputusan N39 dan N60): cari pesanan, lihat invoice terbuka dan sisa,
 * lalu terima tunai, QRIS, atau transfer ke sesi kasir yang dibuka. Hitungan resmi dan pemeriksaan akhir di server.
 * Setiap pengiriman membawa kunci idempotensi yang dipakai ulang bila isian yang sama dikirim lagi (sinyal putus).
 */
class PelunasanViewModel(
    private val repositori: PelunasanKasirRepository,
    sesiId: String?,
    private val buatId: () -> String = { UUID.randomUUID().toString() }
) : ViewModel() {
    private val _keadaan =
        MutableStateFlow(KeadaanPelunasan(sesiId = sesiId, tersambungServer = repositori.sumberResmi))
    val keadaan: StateFlow<KeadaanPelunasan> = _keadaan.asStateFlow()
    private val kunci = mutableMapOf<String, String>()

    fun ubahKataCari(kata: String) = _keadaan.update { it.copy(kataCari = kata) }

    fun cari() {
        val kata = _keadaan.value.kataCari.trim()
        if (!AturanPelunasan.bolehCari(kata)) return
        _keadaan.update { it.copy(hasil = DaftarMuat(isi = it.hasil?.isi.orEmpty(), memuat = true)) }
        viewModelScope.launch {
            val hasil = repositori.cari(kata)
            _keadaan.update {
                if (it.kataCari.trim() != kata) {
                    it
                } else {
                    when (hasil) {
                        is HasilData.Berhasil -> it.copy(hasil = DaftarMuat(isi = hasil.data.pesanan, memuat = false))
                        is HasilData.Galat -> it.copy(hasil = DaftarMuat(memuat = false, galat = hasil))
                    }
                }
            }
        }
    }

    fun pilih(pesanan: PesananPelunasan) {
        _keadaan.update {
            it.copy(
                dipilih = pesanan,
                tagihan = null,
                galatTagihan = null,
                metode = MetodeBayar.TUNAI,
                nominalRp = null,
                diterimaRp = null
            )
        }
        muatTagihan(isiUlangNominal = true)
    }

    fun muatTagihan(isiUlangNominal: Boolean = false) {
        val pesanan = _keadaan.value.dipilih ?: return
        _keadaan.update { it.copy(memuatTagihan = true, galatTagihan = null) }
        viewModelScope.launch {
            val hasil = repositori.tagihan(pesanan.id)
            _keadaan.update {
                when {
                    it.dipilih?.id != pesanan.id -> it
                    hasil is HasilData.Berhasil -> {
                        val tagihan = hasil.data.tagihan
                        it.copy(
                            tagihan = tagihan,
                            memuatTagihan = false,
                            nominalRp = if (isiUlangNominal) bawaanNominal(tagihan) else it.nominalRp
                        )
                    }
                    hasil is HasilData.Galat -> it.copy(memuatTagihan = false, galatTagihan = hasil)
                    else -> it
                }
            }
        }
    }

    fun pilihMetode(metode: MetodeBayar) = _keadaan.update {
        if (it.memproses) {
            it
        } else {
            it.copy(
                metode = metode,
                diterimaRp = if (metode ==
                    MetodeBayar.TUNAI
                ) {
                    it.diterimaRp
                } else {
                    null
                }
            )
        }
    }

    fun ubahNominal(nilai: Long?) = _keadaan.update { if (it.memproses) it else it.copy(nominalRp = nilai) }

    fun ubahDiterima(nilai: Long?) = _keadaan.update { if (it.memproses) it else it.copy(diterimaRp = nilai) }

    fun kirim() {
        val k = _keadaan.value
        val sesiId = k.sesiId
        val pesanan = k.dipilih
        // bisaKirim menjamin nominal terisi dan lebih dari nol.
        val nominal = k.nominalRp ?: 0
        if (!k.bisaKirim || sesiId == null || pesanan == null) return
        val diterima = if (k.metode == MetodeBayar.TUNAI) k.diterimaRp else null
        val kunciKirim = kunci.getOrPut("${pesanan.id}:${k.metode}:$nominal:$diterima", buatId)
        _keadaan.update { it.copy(memproses = true) }
        viewModelScope.launch {
            val hasil = repositori.bayar(
                pesanan.id,
                PermintaanBayarPelunasan(kunciKirim, sesiId, k.metode.name, nominal, diterima)
            )
            _keadaan.update {
                when (hasil) {
                    is HasilData.Berhasil -> it.copy(
                        memproses = false,
                        tagihan = hasil.data.tagihan,
                        dipilih = it.dipilih?.copy(status = hasil.data.tagihan.pesanan.status),
                        hasilBayar = hasil.data.pembayaran
                    )
                    is HasilData.Galat -> it.copy(memproses = false, galatKirim = hasil)
                }
            }
            // Setelah galat, tagihan diambil ulang agar kasir melihat keadaan terbaru (misalnya sudah dibayar).
            if (hasil is HasilData.Galat && repositori.sumberResmi) muatTagihan()
        }
    }

    fun galatDitampilkan() = _keadaan.update { it.copy(galatKirim = null) }

    /** Tutup ringkasan pembayaran dan kembali ke hasil cari yang dimuat ulang. */
    fun selesai() {
        _keadaan.update {
            it.copy(hasilBayar = null, dipilih = null, tagihan = null, nominalRp = null, diterimaRp = null)
        }
        if (_keadaan.value.hasil != null) cari()
    }

    /** Langkah mundur di dalam layar. `false` bila sudah di halaman cari (layar boleh ditutup). */
    fun kembali(): Boolean {
        val k = _keadaan.value
        return when {
            k.memproses -> true
            k.hasilBayar != null -> {
                selesai()
                true
            }
            k.dipilih != null -> {
                _keadaan.update {
                    it.copy(dipilih = null, tagihan = null, galatTagihan = null, nominalRp = null, diterimaRp = null)
                }
                true
            }
            else -> false
        }
    }
}
