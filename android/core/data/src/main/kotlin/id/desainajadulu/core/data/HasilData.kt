package id.desainajadulu.core.data

/**
 * Hasil satu permintaan data, sama bentuknya untuk repositori palsu (data contoh) dan API.
 * Layar cukup menangani dua kemungkinan ini tanpa tahu asal datanya.
 */
sealed interface HasilData<out T> {
    data class Berhasil<T>(val data: T) : HasilData<T>

    /**
     * Galat yang aman ditampilkan. [pesan] dari server sudah berbahasa Indonesia;
     * bila `null` (galat di sisi aplikasi), layar memakai teks dari `strings.xml` sesuai [kode].
     * [status] adalah status HTTP, atau 0 bila permintaan tidak sampai ke server.
     */
    data class Galat(val status: Int, val kode: String, val pesan: String?) : HasilData<Nothing>
}

/** Kode galat yang dibuat aplikasi sendiri, di luar katalog galat server (PRD 8.4). */
object KodeGalatKlien {
    /** Server tidak bisa dihubungi (tidak ada internet, waktu habis, dan sejenisnya). */
    const val JARINGAN_GAGAL = "JARINGAN_GAGAL"

    /** Server menjawab dengan bentuk yang tidak sesuai kontrak. */
    const val RESPONS_TIDAK_DIKENALI = "RESPONS_TIDAK_DIKENALI"
}
