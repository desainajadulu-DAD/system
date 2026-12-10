package id.desainajadulu.fitur.kasir.layar

import androidx.lifecycle.ViewModel
import id.desainajadulu.fitur.kasir.model.DataContohKasir
import id.desainajadulu.fitur.kasir.model.HitungBayar
import id.desainajadulu.fitur.kasir.model.Keranjang
import id.desainajadulu.fitur.kasir.model.MetodeBayar
import id.desainajadulu.fitur.kasir.model.ProdukKasir
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update

/** Langkah transaksi. Di HP tiap langkah satu layar; di tablet keranjang dan bayar ada di panel kanan. */
enum class LangkahKasir { BELANJA, KERANJANG, BAYAR, SELESAI }

/** Ringkasan transaksi yang baru dicatat, untuk layar berhasil dan struk. */
data class TransaksiSelesai(
    val nomor: String,
    val keranjang: Keranjang,
    val metode: MetodeBayar,
    val diterimaRp: Long,
    val kembalianRp: Long
)

data class KeadaanKasir(
    /** `null` berarti kasir belum dibuka (KSR-01). */
    val saldoAwalRp: Long? = null,
    val langkah: LangkahKasir = LangkahKasir.BELANJA,
    val kategori: String = DataContohKasir.KATEGORI_SEMUA,
    val keranjang: Keranjang = Keranjang(),
    val metode: MetodeBayar = MetodeBayar.TUNAI,
    val diterimaRp: Long? = null,
    val transaksiTerakhir: TransaksiSelesai? = null,
    val urutanTransaksi: Int = 0
) {
    val kasirBuka: Boolean get() = saldoAwalRp != null
    val kembalianRp: Long? get() = HitungBayar.kembalian(keranjang.totalRp, diterimaRp)

    /** Tunai wajib cukup; non-tunai cukup keranjang siap (dicatat menunggu verifikasi). */
    val bisaSelesaikan: Boolean
        get() = keranjang.siapDibayar && (metode != MetodeBayar.TUNAI || kembalianRp != null)
}

/**
 * Status layar kasir (TASK-071a). Masih memakai [DataContohKasir]; penyimpanan draf keranjang di Room,
 * tutup kasir, dan sambungan API dikerjakan di TASK-071b dan TASK-070.
 */
class KasirViewModel : ViewModel() {
    private val keadaanInternal = MutableStateFlow(KeadaanKasir())
    val keadaan: StateFlow<KeadaanKasir> = keadaanInternal.asStateFlow()

    fun bukaKasir(saldoAwalRp: Long) {
        require(saldoAwalRp >= 0) { "Saldo awal tidak boleh negatif" }
        keadaanInternal.update { it.copy(saldoAwalRp = saldoAwalRp) }
    }

    fun pilihKategori(kategori: String) = keadaanInternal.update { it.copy(kategori = kategori) }

    fun tambah(produk: ProdukKasir) = keadaanInternal.update { it.copy(keranjang = it.keranjang.tambah(produk)) }

    fun ubahJumlah(kode: String, jumlah: Int) = keadaanInternal.update {
        val keranjang = it.keranjang.ubahJumlah(kode, jumlah)
        // Keranjang kosong di HP kembali ke daftar produk agar kasir tidak terjebak di layar kosong.
        val langkah = if (keranjang.kosong && it.langkah == LangkahKasir.KERANJANG) LangkahKasir.BELANJA else it.langkah
        it.copy(keranjang = keranjang, langkah = langkah)
    }

    fun lihatKeranjang() = keadaanInternal.update { it.copy(langkah = LangkahKasir.KERANJANG) }

    fun keBayar() = keadaanInternal.update {
        if (it.keranjang.siapDibayar) it.copy(langkah = LangkahKasir.BAYAR, diterimaRp = null) else it
    }

    fun pilihMetode(metode: MetodeBayar) = keadaanInternal.update { it.copy(metode = metode) }

    fun ubahDiterima(nilai: Long?) = keadaanInternal.update { it.copy(diterimaRp = nilai) }

    /** Mencatat transaksi. Nomor di sini nomor contoh; nomor resmi dibuat server (TASK-035). */
    fun selesaikan() = keadaanInternal.update {
        if (!it.bisaSelesaikan) return@update it
        val urutan = it.urutanTransaksi + 1
        val tunai = it.metode == MetodeBayar.TUNAI
        val transaksi =
            TransaksiSelesai(
                nomor = "KSR-CONTOH-" + urutan.toString().padStart(PANJANG_NOMOR, '0'),
                keranjang = it.keranjang,
                metode = it.metode,
                diterimaRp = if (tunai) it.diterimaRp ?: 0 else it.keranjang.totalRp,
                kembalianRp = if (tunai) it.kembalianRp ?: 0 else 0
            )
        it.copy(langkah = LangkahKasir.SELESAI, transaksiTerakhir = transaksi, urutanTransaksi = urutan)
    }

    fun transaksiBaru() = keadaanInternal.update {
        it.copy(
            langkah = LangkahKasir.BELANJA,
            keranjang = Keranjang(),
            metode = MetodeBayar.TUNAI,
            diterimaRp = null
        )
    }

    /**
     * Tombol kembali. Mengembalikan `true` bila ditangani di dalam layar kasir (mundur satu langkah).
     * Dari daftar produk dengan keranjang terisi, layar menampilkan dialog konfirmasi lebih dulu.
     */
    fun mundur(): Boolean {
        val sekarang = keadaanInternal.value
        val sebelumnya =
            when (sekarang.langkah) {
                LangkahKasir.KERANJANG -> LangkahKasir.BELANJA
                LangkahKasir.BAYAR -> if (sekarang.keranjang.kosong) LangkahKasir.BELANJA else LangkahKasir.KERANJANG
                LangkahKasir.SELESAI, LangkahKasir.BELANJA -> null
            }
        if (sebelumnya != null) keadaanInternal.update { it.copy(langkah = sebelumnya) }
        return sebelumnya != null
    }

    /** Mengosongkan keranjang setelah kasir mengonfirmasi meninggalkan transaksi. */
    fun batalkanTransaksi() = transaksiBaru()

    private companion object {
        const val PANJANG_NOMOR = 4
    }
}
