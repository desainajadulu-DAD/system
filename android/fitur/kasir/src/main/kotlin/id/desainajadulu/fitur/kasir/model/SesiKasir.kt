package id.desainajadulu.fitur.kasir.model

/** Langkah transaksi. Di HP tiap langkah satu layar; di tablet keranjang dan bayar ada di panel kanan. */
enum class LangkahKasir { BELANJA, KERANJANG, BAYAR, SELESAI }

/**
 * Sesi kasir di HP (KSR-01, KSR-06). Status mengikuti PRD 5.3: [penutupan] `null` berarti `DIBUKA`.
 * Verifikasi tutup kasir (`TERVERIFIKASI`) dilakukan Manager di server, bukan di HP pencatat.
 *
 * @property dibukaPada waktu buka dalam milidetik sejak epoch.
 */
data class SesiLokal(
    val id: String,
    val saldoAwalRp: Long,
    val dibukaPada: Long,
    val penutupan: PenutupanLokal? = null
) {
    val dibuka: Boolean get() = penutupan == null
}

/** Hasil tutup kasir. Tidak bisa diubah setelah dicatat; selisih tidak nol selalu punya alasan. */
data class PenutupanLokal(
    val rincian: Map<Long, Int>,
    val uangFisikRp: Long,
    val seharusnyaRp: Long,
    val alasanSelisih: String?,
    val ditutupPada: Long
) {
    val selisihRp: Long get() = uangFisikRp - seharusnyaRp

    init {
        require(selisihRp == 0L || !alasanSelisih.isNullOrBlank()) { "Selisih tidak nol wajib beralasan" }
    }
}

/**
 * Transaksi kasir yang tersimpan di HP sebagai antrean kirim (outbox). Pengiriman ke server dan nomor resmi
 * dibuat di TASK-070; [kunciIdempotensi] dipakai ulang saat kirim ulang agar server hanya mencatat sekali.
 * Transaksi tidak pernah dihapus atau diubah; koreksi lewat void di TASK-117.
 */
data class TransaksiLokal(
    val nomor: String,
    val kunciIdempotensi: String,
    val sesiId: String,
    val keranjang: Keranjang,
    val metode: MetodeBayar,
    val diterimaRp: Long?,
    val kembalianRp: Long?,
    val dibuatPada: Long,
    /** Pelanggan transaksi; `null` = "Pelanggan umum". Tidak disimpan di basis data HP (keputusan N40). */
    val pelanggan: PelangganKasir? = null,
    /** Nomor ambil di struk (TASK-116); `null` bila barang langsung diserahkan. */
    val nomorAmbil: String? = null
) {
    val totalRp: Long get() = keranjang.totalRp
}

/** Pelanggan yang dipilih di kasir (TASK-114); [whatsapp] `628…`, `null` bila tidak ada. */
data class PelangganKasir(
    val id: String,
    val nama: String,
    val whatsapp: String?,
    val segmenPos: String? = null,
    val tarifPos: List<id.desainajadulu.core.data.pelanggan.TarifPos> = emptyList()
)

/** Isi transaksi yang dikirim ke server; sama isinya = kirim ulang dengan kunci idempotensi yang sama. */
data class KirimanTransaksi(
    val keranjang: Keranjang,
    val metode: MetodeBayar,
    val diterimaRp: Long?,
    val pelanggan: PelangganKasir?
)

/** Transaksi yang belum selesai, disimpan otomatis agar selamat bila aplikasi ditutup (KSR-03). */
data class DrafKasir(
    val langkah: LangkahKasir = LangkahKasir.BELANJA,
    val keranjang: Keranjang = Keranjang(),
    val metode: MetodeBayar = MetodeBayar.TUNAI,
    val diterimaRp: Long? = null
)

/** Isi penyimpanan saat layar kasir dibuka. */
data class MuatanKasir(val sesi: SesiLokal?, val draf: DrafKasir?, val transaksi: List<TransaksiLokal>)

/** Ringkasan uang satu sesi, sama dengan `ringkasan` di kontrak `kasir`. */
data class RingkasanSesi(
    val jumlahTransaksi: Int,
    val tunaiMasukRp: Long,
    val nonTunaiMenungguRp: Long,
    /** Void yang disetujui dan tunai yang dikembalikan dari laci (TASK-117); hanya dari server. */
    val jumlahVoid: Int = 0,
    val tunaiDikembalikanRp: Long = 0,
    /** Pengajuan void yang belum diputuskan; kedaluwarsa saat kasir ditutup. */
    val voidMenunggu: Int = 0
) {
    companion object {
        fun dari(transaksi: List<TransaksiLokal>): RingkasanSesi = RingkasanSesi(
            jumlahTransaksi = transaksi.size,
            tunaiMasukRp = transaksi.filter { it.metode == MetodeBayar.TUNAI }.sumOf { it.totalRp },
            nonTunaiMenungguRp = transaksi.filter { it.metode != MetodeBayar.TUNAI }.sumOf { it.totalRp }
        )
    }
}
