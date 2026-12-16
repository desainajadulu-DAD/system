package id.desainajadulu.fitur.kasir.layar

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import id.desainajadulu.core.data.HasilData
import id.desainajadulu.core.data.kasir.FakeKasirRepository
import id.desainajadulu.core.data.kasir.IndikatorKasir
import id.desainajadulu.core.data.kasir.KasirRepository
import id.desainajadulu.core.data.pelanggan.FakePelangganRepository
import id.desainajadulu.core.data.pelanggan.PelangganRepository
import id.desainajadulu.fitur.kasir.data.GudangKasir
import id.desainajadulu.fitur.kasir.data.GudangKasirMemori
import id.desainajadulu.fitur.kasir.data.ServerKasir
import id.desainajadulu.fitur.kasir.data.SesiServer
import id.desainajadulu.fitur.kasir.model.DataContohKasir
import id.desainajadulu.fitur.kasir.model.DrafKasir
import id.desainajadulu.fitur.kasir.model.HitungBayar
import id.desainajadulu.fitur.kasir.model.HitungKas
import id.desainajadulu.fitur.kasir.model.Keranjang
import id.desainajadulu.fitur.kasir.model.LangkahKasir
import id.desainajadulu.fitur.kasir.model.MetodeBayar
import id.desainajadulu.fitur.kasir.model.MuatanKasir
import id.desainajadulu.fitur.kasir.model.PelangganKasir
import id.desainajadulu.fitur.kasir.model.ProdukKasir
import id.desainajadulu.fitur.kasir.model.RingkasanSesi
import id.desainajadulu.fitur.kasir.model.SesiLokal
import id.desainajadulu.fitur.kasir.model.TransaksiLokal
import java.util.UUID
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.distinctUntilChanged
import kotlinx.coroutines.flow.drop
import kotlinx.coroutines.flow.map
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch

/** Ringkasan transaksi yang baru dicatat, untuk layar berhasil dan struk. */
data class TransaksiSelesai(
    val nomor: String,
    val keranjang: Keranjang,
    val metode: MetodeBayar,
    val diterimaRp: Long,
    val kembalianRp: Long,
    /** Waktu transaksi dicatat (milidetik epoch), dicetak di struk. */
    val dibuatPada: Long = 0,
    /** `null` = "Pelanggan umum" (TASK-114). */
    val pelanggan: PelangganKasir? = null,
    /** Nomor ambil (TASK-116); `null` bila barang langsung diserahkan. */
    val nomorAmbil: String? = null,
    /** Pesanan masuk antrean dikerjakan → diperiksa sebelum diserahkan (TASK-116). */
    val perluDikerjakan: Boolean = false
)

/** Galat dari server untuk ditampilkan sekali; [pesan] `null` berarti layar memakai teks bawaan. */
data class GalatKasir(val kode: String, val pesan: String?)

data class KeadaanKasir(
    /** `false` selama penyimpanan di HP belum selesai dibaca; layar menunggu agar draf tidak tertimpa. */
    val dimuat: Boolean = false,
    /** `true` bila layar tersambung server: produk dan harga resmi, buka, transaksi, dan tutup dicatat server. */
    val tersambungServer: Boolean = false,
    val produk: List<ProdukKasir> = DataContohKasir.produk,
    val memuatProduk: Boolean = false,
    /** Sesi dan ringkasan uang menurut server; `null` berarti ringkasan dihitung dari transaksi di HP. */
    val sesiServer: SesiServer? = null,
    /** Permintaan ke server sedang berjalan: tombol buka, selesaikan, dan tutup tidak bisa ditekan ulang. */
    val memproses: Boolean = false,
    val galat: GalatKasir? = null,
    /** Pelanggan transaksi yang sedang dibuat; `null` = "Pelanggan umum" (TASK-114). */
    val pelanggan: PelangganKasir? = null,
    /** Sesi yang sedang dibuka; `null` berarti kasir belum dibuka (KSR-01). */
    val sesi: SesiLokal? = null,
    val transaksiSesi: List<TransaksiLokal> = emptyList(),
    val langkah: LangkahKasir = LangkahKasir.BELANJA,
    val keranjang: Keranjang = Keranjang(),
    val metode: MetodeBayar = MetodeBayar.TUNAI,
    val diterimaRp: Long? = null,
    val transaksiTerakhir: TransaksiSelesai? = null,
    /** Jumlah barang dari draf yang dipulihkan saat layar dibuka; `0` bila tidak ada. */
    val barangDipulihkan: Int = 0,
    val indikator: IndikatorKasir? = null,
    /** Terisi selama kasir berada di layar tutup kasir (KSR-06). */
    val tutup: KeadaanTutup? = null,
    /** Sesi yang baru ditutup, untuk layar hasil tutup kasir. */
    val hasilTutup: SesiLokal? = null
) {
    val kasirBuka: Boolean get() = sesi?.dibuka == true
    val saldoAwalRp: Long? get() = sesi?.saldoAwalRp
    val ringkasan: RingkasanSesi get() = sesiServer?.ringkasan ?: RingkasanSesi.dari(transaksiSesi)
    val seharusnyaDiLaciRp: Long
        get() = sesiServer?.seharusnyaDiLaciRp ?: HitungKas.seharusnya(saldoAwalRp ?: 0, ringkasan)
    val kembalianRp: Long? get() = HitungBayar.kembalian(keranjang.totalRp, diterimaRp)

    /** Tunai wajib cukup; non-tunai cukup keranjang siap (dicatat menunggu verifikasi). */
    val bisaSelesaikan: Boolean
        get() = kasirBuka && !memproses && keranjang.siapDibayar && (metode != MetodeBayar.TUNAI || kembalianRp != null)

    /** Draf yang perlu disimpan; `null` bila tidak ada transaksi yang sedang berjalan. */
    internal fun keDraf(): DrafKasir? = if (!kasirBuka || keranjang.kosong || langkah == LangkahKasir.SELESAI) {
        null
    } else {
        copy(pelanggan = null).hitungSegmen().let { DrafKasir(langkah, it.keranjang, metode, it.diterimaRp) }
    }
}

/** Menerapkan isi penyimpanan HP ke keadaan awal. Sesi yang sudah ditutup berarti kasir belum dibuka. */
private fun KeadaanKasir.terapkan(muatan: MuatanKasir): KeadaanKasir {
    val sesiBuka = muatan.sesi?.takeIf { it.dibuka }
    val draf = muatan.draf?.takeIf { sesiBuka != null }
    return copy(
        dimuat = true,
        sesi = sesiBuka,
        transaksiSesi = if (sesiBuka == null) emptyList() else muatan.transaksi,
        langkah = draf?.langkah ?: LangkahKasir.BELANJA,
        keranjang = draf?.keranjang ?: Keranjang(),
        metode = draf?.metode ?: MetodeBayar.TUNAI,
        diterimaRp = draf?.diterimaRp,
        barangDipulihkan = draf?.keranjang?.jumlahBarang ?: 0
    )
}

/**
 * Status layar kasir (TASK-071a, TASK-071b, TASK-070). Sesi, transaksi, dan draf disimpan di HP lewat [gudang];
 * setiap perubahan keranjang tersimpan otomatis (KSR-03). Indikator KSR-05 dari [repositori].
 *
 * Bila [repositori] bersumber resmi (server), produk dan harga dibaca dari server, lalu buka kasir, transaksi, dan
 * tutup kasir baru dianggap berhasil setelah server mencatatnya (keputusan N38): nomor dan harga di struk adalah
 * nomor dan harga resmi. Saat server tidak terjangkau, keranjang tetap utuh dan kasir bisa mengulang; kirim ulang
 * memakai kunci idempotensi yang sama sehingga tidak tercatat dua kali. Dengan data contoh, semua tetap di HP.
 */
class KasirViewModel(
    private val gudang: GudangKasir = GudangKasirMemori(),
    private val repositori: KasirRepository = FakeKasirRepository(),
    private val jam: () -> Long = System::currentTimeMillis,
    private val buatId: () -> String = { UUID.randomUUID().toString() },
    repositoriPelanggan: PelangganRepository = FakePelangganRepository()
) : ViewModel() {
    private val keadaanInternal = MutableStateFlow(KeadaanKasir())
    val keadaan: StateFlow<KeadaanKasir> = keadaanInternal.asStateFlow()

    private val server: ServerKasir? = repositori.takeIf { it.sumberResmi }?.let(::ServerKasir)

    /** Sambungan ke server (produk, sesi, transaksi resmi), dipisah agar setiap kelas tetap kecil. */
    val sambungan = PengendaliServerKasir(viewModelScope, keadaanInternal, gudang, server, buatId)

    /** Pilih pelanggan transaksi (TASK-114), dipisah agar setiap kelas tetap kecil. */
    val pelanggan = PengendaliPelangganKasir(viewModelScope, keadaanInternal, repositoriPelanggan, buatId)

    /** Alur tutup kasir (KSR-06), dipisah agar setiap kelas tetap kecil. */
    val tutup = PengendaliTutupKasir(viewModelScope, keadaanInternal, gudang, jam, server, buatId)

    init {
        sambungan.mulai()
        viewModelScope.launch {
            val muatan = gudang.muat()
            keadaanInternal.update { it.terapkan(muatan) }
            // Simpan otomatis setiap kali draf berubah; nilai pertama sama dengan yang baru dimuat.
            keadaanInternal.map { it.keDraf() }.distinctUntilChanged().drop(1).collect { gudang.simpanDraf(it) }
        }
        viewModelScope.launch {
            val hasil = repositori.indikator()
            if (hasil is HasilData.Berhasil) keadaanInternal.update { it.copy(indikator = hasil.data.indikator) }
        }
    }

    fun bukaKasir(saldoAwalRp: Long) {
        require(saldoAwalRp >= 0) { "Saldo awal tidak boleh negatif" }
        val sekarang = keadaanInternal.value
        if (sekarang.kasirBuka || sekarang.memproses) return
        if (sambungan.aktif) {
            sambungan.buka(saldoAwalRp)
            return
        }
        val sesi = SesiLokal(id = buatId(), saldoAwalRp = saldoAwalRp, dibukaPada = jam())
        keadaanInternal.update {
            it.copy(sesi = sesi, transaksiSesi = emptyList(), hasilTutup = null, transaksiTerakhir = null)
        }
        viewModelScope.launch { gudang.bukaSesi(sesi) }
    }

    fun tambah(produk: ProdukKasir) = keadaanInternal.update {
        it.copy(keranjang = it.keranjang.tambah(produk)).hitungSegmen()
    }

    fun ubahJumlah(kode: String, jumlah: Int) = keadaanInternal.update {
        val keranjang = it.keranjang.ubahJumlah(kode, jumlah)
        // Keranjang kosong di HP kembali ke daftar produk agar kasir tidak terjebak di layar kosong.
        val langkah = if (keranjang.kosong && it.langkah == LangkahKasir.KERANJANG) LangkahKasir.BELANJA else it.langkah
        it.copy(keranjang = keranjang, langkah = langkah).hitungSegmen()
    }

    /** Catatan baris keranjang (TASK-115); teks kosong menghapus catatan. */
    fun ubahCatatan(kode: String, catatan: String?) =
        keadaanInternal.update { it.copy(keranjang = it.keranjang.ubahCatatan(kode, catatan)) }

    fun lihatKeranjang() = keadaanInternal.update { it.copy(langkah = LangkahKasir.KERANJANG) }

    fun keBayar() = keadaanInternal.update {
        if (it.keranjang.siapDibayar) it.copy(langkah = LangkahKasir.BAYAR, diterimaRp = null) else it
    }

    fun pilihMetode(metode: MetodeBayar) = keadaanInternal.update { it.copy(metode = metode) }

    fun ubahDiterima(nilai: Long?) = keadaanInternal.update { it.copy(diterimaRp = nilai) }

    /**
     * Mencatat transaksi. Tersambung server: dicatat server dulu dan nomor serta harga resmi dipakai. Data contoh:
     * dicatat di HP dengan nomor contoh.
     */
    fun selesaikan() {
        val sekarang = keadaanInternal.value
        val sesi = sekarang.sesi
        if (!sekarang.bisaSelesaikan || sesi == null) return
        if (sambungan.aktif) {
            sambungan.catat(sesi.id, sekarang)
            return
        }
        val tunai = sekarang.metode == MetodeBayar.TUNAI
        val urutan = sekarang.transaksiSesi.size + 1
        val transaksi =
            TransaksiLokal(
                nomor = "KSR-CONTOH-" + urutan.toString().padStart(PANJANG_NOMOR, '0'),
                kunciIdempotensi = buatId(),
                sesiId = sesi.id,
                keranjang = sekarang.keranjang,
                metode = sekarang.metode,
                diterimaRp = if (tunai) sekarang.diterimaRp else null,
                kembalianRp = if (tunai) sekarang.kembalianRp else null,
                dibuatPada = jam(),
                pelanggan = sekarang.pelanggan,
                // Data contoh: nomor ambil = urutan transaksi, sama aturannya dengan server (TASK-116).
                nomorAmbil = urutan.toString().takeIf { sekarang.keranjang.perluDikerjakan || !tunai }
            )
        keadaanInternal.tandaiSelesai(transaksi)
        viewModelScope.launch { gudang.catatTransaksi(transaksi) }
    }

    /** Mulai transaksi baru; juga dipakai saat kasir mengonfirmasi meninggalkan transaksi belum selesai. */
    fun transaksiBaru() = keadaanInternal.update {
        it.copy(
            langkah = LangkahKasir.BELANJA,
            keranjang = Keranjang(),
            metode = MetodeBayar.TUNAI,
            diterimaRp = null,
            barangDipulihkan = 0,
            pelanggan = null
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

    private companion object {
        const val PANJANG_NOMOR = 4
    }
}

/** Ambil kembali harga katalog bila pelanggan dilepas atau jumlah turun di bawah ambang tarif. */
internal fun KeadaanKasir.hitungSegmen(): KeadaanKasir {
    val baru = keranjang.baris.map { baris ->
        val kode = baris.produk.kode
        val dasar = produk.firstOrNull { it.kode == kode } ?: return@map baris
        val tarif = pelanggan?.tarifPos
            ?.filter { it.varian == kode && it.minimum <= baris.jumlah }
            ?.maxByOrNull { it.minimum }
        baris.copy(produk = baris.produk.copy(hargaRp = tarif?.harga ?: dasar.hargaRp))
    }
    return if (baru == keranjang.baris) this else copy(keranjang = Keranjang(baru), diterimaRp = null)
}
