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
    const val ARG_NOMOR = "nomor"
    const val DETAIL_PESANAN = "pesanan/{$ARG_NOMOR}"
    const val UBAH_CATATAN_PESANAN = "pesanan/{$ARG_NOMOR}/ubah-catatan"

    const val GRAF_KASIR = "graf_kasir"
    const val KASIR = "kasir"

    const val GRAF_PRODUKSI = "graf_produksi"
    const val PRODUKSI = "produksi"

    const val GRAF_LAINNYA = "graf_lainnya"
    const val LAINNYA = "lainnya"
    const val KATALOG = "katalog"
    const val ARG_PRODUK = "produkId"
    const val DETAIL_PRODUK = "katalog/{$ARG_PRODUK}"
    const val KALKULATOR = "katalog/{$ARG_PRODUK}/hitung"

    fun detailPesanan(nomor: String): String = "pesanan/${Uri.encode(nomor)}"

    fun ubahCatatanPesanan(nomor: String): String = "pesanan/${Uri.encode(nomor)}/ubah-catatan"

    fun detailProduk(produkId: String): String = "katalog/${Uri.encode(produkId)}"

    fun kalkulator(produkId: String): String = "katalog/${Uri.encode(produkId)}/hitung"
}

/**
 * Tautan dalam (deep link) untuk notifikasi. Tautan hanya membuka layar; hak akses tetap diperiksa server.
 */
object TautanDalam {
    private const val AWALAN = "dad://tim"
    const val POLA_DETAIL_PESANAN = "$AWALAN/pesanan/{${Rute.ARG_NOMOR}}"

    fun detailPesanan(nomor: String): Uri = Uri.parse("$AWALAN/pesanan/${Uri.encode(nomor)}")
}
