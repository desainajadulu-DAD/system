package id.desainajadulu.fitur.pembayaran.model

import androidx.annotation.StringRes
import id.desainajadulu.core.data.pembayaran.KeuanganPesanan
import id.desainajadulu.core.data.pembayaran.MetodeBayar
import id.desainajadulu.core.data.pembayaran.StatusPembayaran
import id.desainajadulu.core.data.pembayaran.StatusRefund
import id.desainajadulu.core.desain.WarnaStatus
import id.desainajadulu.core.desain.WarnaStatusDad
import id.desainajadulu.fitur.pembayaran.R
import java.time.LocalDate

/** Satu foto bukti yang dipilih di formulir, belum dikirim. [uri] dari pemilih foto atau kamera. */
data class FotoBukti(val uri: String, val tipe: String)

/** Isi formulir catat pembayaran. Nominal `null` berarti kolom kosong. */
data class FormulirCatat(
    val metode: String? = null,
    val nominalRp: Long? = null,
    val tanggalBayar: LocalDate,
    val rekeningTujuanId: String? = null,
    val namaPengirim: String = "",
    val catatan: String = "",
    val foto: List<FotoBukti> = emptyList()
) {
    val adaIsian: Boolean
        get() = metode != null ||
            nominalRp != null ||
            namaPengirim.isNotBlank() ||
            catatan.isNotBlank() ||
            foto.isNotEmpty()
}

enum class GalatCatat(@param:StringRes val pesan: Int) {
    METODE_KOSONG(R.string.bayar_galat_metode),
    METODE_TIDAK_TERSEDIA(R.string.bayar_galat_metode_tidak_tersedia),
    NOMINAL_KOSONG(R.string.bayar_galat_nominal),
    TANGGAL_MASA_DEPAN(R.string.bayar_galat_tanggal),
    REKENING_KOSONG(R.string.bayar_galat_rekening),
    FOTO_KOSONG(R.string.bayar_galat_foto_kosong),
    FOTO_TERLALU_BANYAK(R.string.bayar_galat_foto_banyak)
}

enum class GalatRefund(@param:StringRes val pesan: Int) {
    NOMINAL_KOSONG(R.string.bayar_galat_nominal),
    MELEBIHI_BATAS(R.string.refund_galat_melebihi),
    ALASAN_PENDEK(R.string.bayar_galat_alasan)
}

/**
 * Aturan formulir pembayaran di sisi aplikasi. Hanya membantu staf mengisi dengan benar; server tetap pemeriksa akhir
 * (BYR-03 sampai BYR-10).
 */
object AturanPembayaran {
    const val FOTO_MAKSIMAL = 5
    const val PANJANG_ALASAN = 5

    /** Galat pertama formulir catat, atau `null` bila siap dikirim. */
    fun periksaCatat(f: FormulirCatat, k: KeuanganPesanan, hariIni: LocalDate): GalatCatat? {
        val metode = k.metode.firstOrNull { it.kode == f.metode }
        val bukanTunai = f.metode != MetodeBayar.TUNAI
        return when {
            f.metode == null -> GalatCatat.METODE_KOSONG
            metode == null || !metode.tersedia -> GalatCatat.METODE_TIDAK_TERSEDIA
            (f.nominalRp ?: 0) <= 0 -> GalatCatat.NOMINAL_KOSONG
            f.tanggalBayar.isAfter(hariIni) -> GalatCatat.TANGGAL_MASA_DEPAN
            bukanTunai && k.rekeningTujuan.none { it.id == f.rekeningTujuanId } -> GalatCatat.REKENING_KOSONG
            bukanTunai && f.foto.isEmpty() -> GalatCatat.FOTO_KOSONG
            f.foto.size > FOTO_MAKSIMAL -> GalatCatat.FOTO_TERLALU_BANYAK
            else -> null
        }
    }

    /** Catat transfer refund: tanggal tidak di masa depan dan 1 sampai [FOTO_MAKSIMAL] foto bukti transfer. */
    fun periksaTransfer(tanggal: LocalDate, foto: List<FotoBukti>, hariIni: LocalDate): GalatCatat? = when {
        tanggal.isAfter(hariIni) -> GalatCatat.TANGGAL_MASA_DEPAN
        foto.isEmpty() -> GalatCatat.FOTO_KOSONG
        foto.size > FOTO_MAKSIMAL -> GalatCatat.FOTO_TERLALU_BANYAK
        else -> null
    }

    fun periksaRefund(nominalRp: Long?, alasan: String, batasRp: Long): GalatRefund? = when {
        (nominalRp ?: 0) <= 0 -> GalatRefund.NOMINAL_KOSONG
        nominalRp!! > batasRp -> GalatRefund.MELEBIHI_BATAS
        alasan.trim().length < PANJANG_ALASAN -> GalatRefund.ALASAN_PENDEK
        else -> null
    }

    /** Nominal cepat: sisa tagihan, dan kekurangan DP bila DP belum terpenuhi. Nol tidak ditawarkan. */
    fun nominalCepat(k: KeuanganPesanan): List<Pair<Int, Long>> = buildList {
        if (k.sisaRp > 0) add(R.string.bayar_cepat_sisa to k.sisaRp)
        val kurangDp = k.dpSyaratRp - (k.terverifikasiRp - k.direfundRp) - k.menungguVerifikasiRp
        if (!k.dpTerverifikasi && kurangDp > 0) add(R.string.bayar_cepat_dp to kurangDp)
    }

    /** Rekening tujuan hanya ditawarkan untuk transfer dan QRIS; tunai tidak memakai rekening. */
    fun rekeningUntuk(k: KeuanganPesanan, metode: String?) = when (metode) {
        MetodeBayar.TUNAI, null -> emptyList()
        else -> k.rekeningTujuan
    }
}

@StringRes
fun namaMetode(kode: String): Int = when (kode) {
    MetodeBayar.TRANSFER -> R.string.bayar_metode_transfer
    MetodeBayar.QRIS -> R.string.bayar_metode_qris
    MetodeBayar.TUNAI -> R.string.bayar_metode_tunai
    else -> R.string.bayar_tidak_dikenal
}

@StringRes
fun namaJenis(kode: String): Int = when (kode) {
    "DP" -> R.string.bayar_jenis_dp
    "TERMIN" -> R.string.bayar_jenis_termin
    "PELUNASAN" -> R.string.bayar_jenis_pelunasan
    else -> R.string.bayar_tidak_dikenal
}

@StringRes
fun namaStatusBayar(kode: String, dibalik: Boolean = false): Int = when {
    dibalik -> R.string.bayar_status_dibalik
    kode == StatusPembayaran.MENUNGGU -> R.string.bayar_status_menunggu
    kode == StatusPembayaran.TERVERIFIKASI -> R.string.bayar_status_terverifikasi
    kode == StatusPembayaran.DITOLAK -> R.string.bayar_status_ditolak
    else -> R.string.bayar_tidak_dikenal
}

fun warnaStatusBayar(kode: String, dibalik: Boolean = false): WarnaStatus = when {
    dibalik -> WarnaStatusDad.draf
    kode == StatusPembayaran.MENUNGGU -> WarnaStatusDad.menunggu
    kode == StatusPembayaran.TERVERIFIKASI -> WarnaStatusDad.selesai
    else -> WarnaStatusDad.bermasalah
}

@StringRes
fun namaStatusRefund(kode: String): Int = when (kode) {
    StatusRefund.MENUNGGU -> R.string.refund_status_menunggu
    StatusRefund.DISETUJUI -> R.string.refund_status_disetujui
    StatusRefund.DITOLAK -> R.string.refund_status_ditolak
    StatusRefund.DITRANSFER -> R.string.refund_status_ditransfer
    else -> R.string.bayar_tidak_dikenal
}

fun warnaStatusRefund(kode: String): WarnaStatus = when (kode) {
    StatusRefund.MENUNGGU, StatusRefund.DISETUJUI -> WarnaStatusDad.menunggu
    StatusRefund.DITRANSFER -> WarnaStatusDad.selesai
    else -> WarnaStatusDad.draf
}
