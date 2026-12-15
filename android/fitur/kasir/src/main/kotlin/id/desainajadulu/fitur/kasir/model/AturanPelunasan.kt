package id.desainajadulu.fitur.kasir.model

/** Masalah isian pelunasan yang menahan tombol Terima. Server tetap pemeriksa akhir. */
enum class MasalahPelunasan {
    /** Kasir belum dibuka di HP ini; pembayaran harus masuk sesi kasir yang dibuka. */
    KASIR_BELUM_DIBUKA,

    /** Server menolak pembayaran untuk pesanan ini (lunas, dibatalkan, atau belum ada invoice). */
    TIDAK_MENERIMA,
    NOMINAL_KOSONG,

    /** Nominal di atas sisa tagihan untuk pesanan tanpa pelanggan terdaftar. */
    KELEBIHAN_TANPA_PELANGGAN,
    DITERIMA_KOSONG,
    DITERIMA_KURANG
}

/**
 * Aturan isian pelunasan di kasir (TASK-118; keputusan N60). Hanya penjaga di layar agar kasir tidak mengirim isian
 * yang pasti ditolak; hitungan resmi dan pemeriksaan akhir ada di server.
 */
object AturanPelunasan {
    /** Panjang minimal kata cari, sama dengan kontrak `skemaKueriCariPelunasan`. */
    const val PANJANG_MIN_CARI = 2

    fun bolehCari(kata: String): Boolean = kata.trim().length >= PANJANG_MIN_CARI

    /** Bagian nominal di atas sisa tagihan; menjadi saldo pelanggan setelah terverifikasi. */
    fun kelebihan(nominalRp: Long?, sisaRp: Long): Long = ((nominalRp ?: 0) - sisaRp).coerceAtLeast(0)

    /** Kembalian tunai; `null` bila uang diterima belum diisi atau kurang. */
    fun kembalian(nominalRp: Long?, diterimaRp: Long?): Long? =
        if (nominalRp == null || nominalRp <= 0) null else HitungBayar.kembalian(nominalRp, diterimaRp)

    /** Masalah pertama yang menahan pengiriman, atau `null` bila isian siap dikirim. */
    fun masalah(isian: IsianPelunasan): MasalahPelunasan? {
        val nominal = isian.nominalRp ?: 0
        val diterima = isian.diterimaRp
        return when {
            !isian.adaSesi -> MasalahPelunasan.KASIR_BELUM_DIBUKA
            !isian.bolehBayar -> MasalahPelunasan.TIDAK_MENERIMA
            nominal <= 0 -> MasalahPelunasan.NOMINAL_KOSONG
            nominal > isian.sisaRp && !isian.bolehKelebihan -> MasalahPelunasan.KELEBIHAN_TANPA_PELANGGAN
            isian.metode != MetodeBayar.TUNAI -> null
            diterima == null -> MasalahPelunasan.DITERIMA_KOSONG
            diterima < nominal -> MasalahPelunasan.DITERIMA_KURANG
            else -> null
        }
    }
}

/** Isian pelunasan yang diperiksa [AturanPelunasan.masalah]. */
data class IsianPelunasan(
    val adaSesi: Boolean,
    val bolehBayar: Boolean,
    val bolehKelebihan: Boolean,
    val sisaRp: Long,
    val metode: MetodeBayar,
    val nominalRp: Long?,
    val diterimaRp: Long?
)
