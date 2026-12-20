package id.desainajadulu.internal.navigasi

import android.net.Uri

/**
 * Nama rute layar aplikasi internal. Setiap menu utama punya graf sendiri agar riwayatnya tersimpan
 * terpisah saat pengguna pindah menu (`docs/desain/komponen-dan-navigasi.md` bagian 3.2).
 */
object Rute {
    const val GRAF_BERANDA = "graf_beranda"
    const val BERANDA = "beranda"

    const val GRAF_PESANAN = "graf_pesanan"
    const val DAFTAR_PESANAN = "pesanan"

    /** Id pesanan dari server (bukan nomor tampilan), sama dengan `GET /api/v1/pesanan/{id}`. */
    const val ARG_ID_PESANAN = "idPesanan"
    const val DETAIL_PESANAN = "pesanan/{$ARG_ID_PESANAN}"
    const val UBAH_CATATAN_PESANAN = "pesanan/{$ARG_ID_PESANAN}/ubah-catatan"
    const val PEMBATALAN_PESANAN = "pesanan/{$ARG_ID_PESANAN}/pembatalan"
    const val PERUBAHAN_ORDER = "pesanan/{$ARG_ID_PESANAN}/perubahan"

    // Pembayaran pesanan (TASK-041): ringkasan, catat, refund, dan rinciannya tetap di graf Pesanan.
    const val KEUANGAN_PESANAN = "pesanan/{$ARG_ID_PESANAN}/pembayaran"
    const val CATAT_PEMBAYARAN = "pesanan/{$ARG_ID_PESANAN}/pembayaran/catat"
    const val AJUKAN_REFUND = "pesanan/{$ARG_ID_PESANAN}/refund-baru"
    const val ARG_ID_PEMBAYARAN = "idPembayaran"
    const val ARG_ID_REFUND = "idRefund"
    const val DETAIL_PEMBAYARAN = "pembayaran/{$ARG_ID_PEMBAYARAN}"
    const val DETAIL_REFUND = "refund/{$ARG_ID_REFUND}"

    const val GRAF_KASIR = "graf_kasir"
    const val KASIR = "kasir"
    const val ANTREAN_KASIR = "kasir/antrean"
    const val ARG_SESI = "sesi"
    const val VOID_KASIR = "kasir/void?$ARG_SESI={$ARG_SESI}"
    const val PELUNASAN_KASIR = "kasir/pelunasan?$ARG_SESI={$ARG_SESI}"

    const val GRAF_PRODUKSI = "graf_produksi"
    const val PRODUKSI = "produksi"
    const val ANTREAN_PRODUKSI_KASIR = "produksi/antrean-kasir"
    const val ANTREAN_DESAIN = "produksi/desain"
    const val ARG_ID_DESAIN = "idDesain"
    const val DETAIL_DESAIN = "produksi/desain/{$ARG_ID_DESAIN}"
    const val SIAP_CETAK_DESAIN = "produksi/desain/{$ARG_ID_DESAIN}/siap-cetak"
    const val ANTREAN_SPK = "produksi/spk"
    const val ARG_ID_SPK = "idSpk"
    const val DETAIL_SPK = "produksi/spk/{$ARG_ID_SPK}"
    const val ANTREAN_QC = "produksi/qc"
    const val ARG_ID_QC = "idQc"
    const val DETAIL_QC = "produksi/qc/{$ARG_ID_QC}"
    const val ANTREAN_SERAH_TERIMA = "produksi/serah-terima"
    const val ARG_ID_SERAH_TERIMA = "idSerahTerima"
    const val DETAIL_SERAH_TERIMA = "produksi/serah-terima/{$ARG_ID_SERAH_TERIMA}"

    const val GRAF_LAINNYA = "graf_lainnya"
    const val LAINNYA = "lainnya"
    const val ASISTEN = "lainnya/asisten"
    const val ARG_ID = "id"
    const val DAFTAR_PELANGGAN = "lainnya/pelanggan"
    const val PELANGGAN_BARU = "lainnya/pelanggan-baru"
    const val DETAIL_PELANGGAN = "lainnya/pelanggan/{$ARG_ID}"
    const val UBAH_PELANGGAN = "lainnya/pelanggan/{$ARG_ID}/ubah"
    const val ARG_KODE = "kode"
    const val DAFTAR_KATALOG = "lainnya/katalog"
    const val DETAIL_KATALOG = "lainnya/katalog/{$ARG_KODE}"
    const val LAPORAN_KASIR = "lainnya/laporan-kasir"
    const val INQUIRY_BARU = "lainnya/inquiry-baru"
    const val PENAWARAN_DARI_INQUIRY = "lainnya/inquiry/{$ARG_ID}/penawaran-baru"
    const val DETAIL_PENAWARAN = "lainnya/penawaran/{$ARG_ID}"
    const val ANTREAN_VERIFIKASI = "lainnya/verifikasi-pembayaran"
    const val VERIFIKASI_PEMBAYARAN = "lainnya/verifikasi-pembayaran/{$ARG_ID_PEMBAYARAN}"
    const val ABSENSI = "lainnya/absensi"
    const val RIWAYAT_ABSENSI = "lainnya/absensi/riwayat"

    fun detailPesanan(id: String): String = "pesanan/${Uri.encode(id)}"

    fun ubahCatatanPesanan(id: String): String = "pesanan/${Uri.encode(id)}/ubah-catatan"

    fun pembatalanPesanan(id: String): String = "pesanan/${Uri.encode(id)}/pembatalan"

    fun perubahanOrder(id: String): String = "pesanan/${Uri.encode(id)}/perubahan"

    /** Layar void kasir; [sesiId] `null` = hanya persetujuan (TASK-117). */
    fun voidKasir(sesiId: String?): String = if (sesiId ==
        null
    ) {
        "kasir/void"
    } else {
        "kasir/void?$ARG_SESI=${Uri.encode(sesiId)}"
    }

    /** Layar pelunasan pesanan proyek; [sesiId] `null` = kasir belum dibuka, hanya bisa melihat tagihan (TASK-118). */
    fun pelunasanKasir(sesiId: String?): String =
        if (sesiId == null) "kasir/pelunasan" else "kasir/pelunasan?$ARG_SESI=${Uri.encode(sesiId)}"

    fun detailPelanggan(id: String): String = "lainnya/pelanggan/${Uri.encode(id)}"

    fun ubahPelanggan(id: String): String = "lainnya/pelanggan/${Uri.encode(id)}/ubah"

    fun detailKatalog(kode: String): String = "lainnya/katalog/${Uri.encode(kode)}"

    fun penawaranDariInquiry(idInquiry: String): String = "lainnya/inquiry/${Uri.encode(idInquiry)}/penawaran-baru"

    fun detailPenawaran(id: String): String = "lainnya/penawaran/${Uri.encode(id)}"
}

/** Pembangun rute layar desain (TASK-055); polanya ada di [Rute]. */
object RuteDesain {
    fun rincian(id: String): String = "produksi/desain/${Uri.encode(id)}"

    fun siapCetak(id: String): String = "produksi/desain/${Uri.encode(id)}/siap-cetak"
}

/** Pembangun rute layar SPK (TASK-056); polanya ada di [Rute]. */
object RuteSpk {
    fun rincian(id: String): String = "produksi/spk/${Uri.encode(id)}"
}

/** Pembangun rute layar QC dan serah terima (TASK-057); polanya ada di [Rute]. */
object RutePascaproduksi {
    fun qc(id: String): String = "produksi/qc/${Uri.encode(id)}"

    fun serahTerima(id: String): String = "produksi/serah-terima/${Uri.encode(id)}"
}

/** Pembangun rute layar pembayaran (TASK-041); polanya ada di [Rute]. */
object RutePembayaran {
    fun keuangan(idPesanan: String): String = "pesanan/${Uri.encode(idPesanan)}/pembayaran"

    fun catat(idPesanan: String): String = "pesanan/${Uri.encode(idPesanan)}/pembayaran/catat"

    fun ajukanRefund(idPesanan: String): String = "pesanan/${Uri.encode(idPesanan)}/refund-baru"

    fun rincian(id: String): String = "pembayaran/${Uri.encode(id)}"

    fun rincianRefund(id: String): String = "refund/${Uri.encode(id)}"

    fun verifikasi(id: String): String = "lainnya/verifikasi-pembayaran/${Uri.encode(id)}"
}

/**
 * Tautan dalam (deep link) untuk notifikasi. Tautan hanya membuka layar; hak akses tetap diperiksa server.
 */
object TautanDalam {
    private const val AWALAN = "dad://tim"
    const val POLA_DETAIL_PESANAN = "$AWALAN/pesanan/{${Rute.ARG_ID_PESANAN}}"

    fun detailPesanan(id: String): Uri = Uri.parse("$AWALAN/pesanan/${Uri.encode(id)}")
}
