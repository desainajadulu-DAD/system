package id.desainajadulu.fitur.pembayaran.layar

import androidx.annotation.StringRes

/** Pesan satu tindakan untuk snackbar; dihapus layar setelah ditampilkan. */
sealed interface PesanBayar {
    data class Berhasil(@param:StringRes val teks: Int) : PesanBayar

    /** [pesan] dari server; `null` berarti galat di sisi aplikasi (misalnya jaringan). */
    data class Gagal(val pesan: String?) : PesanBayar
}

/**
 * Kunci idempotensi per tindakan. Kunci dipakai ulang selama isi permintaannya sama, agar ketukan ganda atau sambungan
 * putus tidak mencatat dua kali. Setelah server memutuskan (berhasil atau ditolak), kunci dilepas.
 */
internal class PenjagaKunci(private val buat: () -> String) {
    private val peta = mutableMapOf<String, Pair<Any, String>>()

    fun ambil(tanda: String, isi: Any): String {
        val ada = peta[tanda]
        if (ada != null && ada.first == isi) return ada.second
        return buat().also { peta[tanda] = isi to it }
    }

    fun lepas(tanda: String) {
        peta.remove(tanda)
    }

    /** Galat jaringan (status 0) menyimpan kunci untuk dicoba lagi; galat dari server berarti sudah diputuskan. */
    fun setelahGalat(tanda: String, status: Int) {
        if (status != 0) lepas(tanda)
    }
}

internal const val STATUS_KONFLIK = 409
internal const val KODE_TIDAK_DITEMUKAN = "TIDAK_DITEMUKAN"
