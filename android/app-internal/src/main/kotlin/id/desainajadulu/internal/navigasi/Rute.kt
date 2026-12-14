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

    const val GRAF_KASIR = "graf_kasir"
    const val KASIR = "kasir"
    const val ANTREAN_KASIR = "kasir/antrean"
    const val ARG_SESI = "sesi"
    const val VOID_KASIR = "kasir/void?$ARG_SESI={$ARG_SESI}"

    const val GRAF_PRODUKSI = "graf_produksi"
    const val PRODUKSI = "produksi"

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

    fun detailPesanan(id: String): String = "pesanan/${Uri.encode(id)}"

    fun ubahCatatanPesanan(id: String): String = "pesanan/${Uri.encode(id)}/ubah-catatan"

    /** Layar void kasir; [sesiId] `null` = hanya persetujuan (TASK-117). */
    fun voidKasir(sesiId: String?): String = if (sesiId ==
        null
    ) {
        "kasir/void"
    } else {
        "kasir/void?$ARG_SESI=${Uri.encode(sesiId)}"
    }

    fun detailPelanggan(id: String): String = "lainnya/pelanggan/${Uri.encode(id)}"

    fun ubahPelanggan(id: String): String = "lainnya/pelanggan/${Uri.encode(id)}/ubah"

    fun detailKatalog(kode: String): String = "lainnya/katalog/${Uri.encode(kode)}"

    fun penawaranDariInquiry(idInquiry: String): String = "lainnya/inquiry/${Uri.encode(idInquiry)}/penawaran-baru"

    fun detailPenawaran(id: String): String = "lainnya/penawaran/${Uri.encode(id)}"
}

/**
 * Tautan dalam (deep link) untuk notifikasi. Tautan hanya membuka layar; hak akses tetap diperiksa server.
 */
object TautanDalam {
    private const val AWALAN = "dad://tim"
    const val POLA_DETAIL_PESANAN = "$AWALAN/pesanan/{${Rute.ARG_ID_PESANAN}}"

    fun detailPesanan(id: String): Uri = Uri.parse("$AWALAN/pesanan/${Uri.encode(id)}")
}
