package id.desainajadulu.fitur.katalog

import androidx.annotation.StringRes
import id.desainajadulu.core.data.HasilData
import id.desainajadulu.core.data.KodeGalatKlien
import id.desainajadulu.core.data.katalog.Hitungan

/** Keadaan data yang dimuat dari repositori: memuat, berhasil, atau galat. */
sealed interface KeadaanData<out T> {
    data object Memuat : KeadaanData<Nothing>

    data class Berhasil<T>(val data: T) : KeadaanData<T>

    /** [pesan] dari server sudah berbahasa Indonesia; `null` berarti layar memakai teks dari [pesanCadangan]. */
    data class Galat(val kode: String, val pesan: String?) : KeadaanData<Nothing>
}

/** Ubah hasil repositori menjadi keadaan layar, dengan [ambil] memilih isi respons yang dibutuhkan. */
internal fun <T, R> HasilData<T>.keKeadaan(ambil: (T) -> R): KeadaanData<R> = when (this) {
    is HasilData.Berhasil -> KeadaanData.Berhasil(ambil(data))
    is HasilData.Galat -> KeadaanData.Galat(kode, pesan)
}

/** Isian kalkulator tempat pesan galat ditampilkan (aturan keadaan Galat: pesan di dekat komponen). */
enum class BidangGalat {
    UKURAN,
    JUMLAH,
    UMUM
}

/** Keadaan hasil kalkulator. */
sealed interface KeadaanHitung {
    data object Kosong : KeadaanHitung

    data object Menghitung : KeadaanHitung

    data class Berhasil(val hitungan: Hitungan) : KeadaanHitung

    /**
     * Galat dari server ([pesan]) atau dari pemeriksaan di HP ([pesanLokal], teks `strings.xml`).
     * Salah satunya selalu terisi kecuali galat klien tanpa pesan, yang memakai [pesanCadangan].
     */
    data class Galat(
        val kode: String,
        val pesan: String?,
        @param:StringRes val pesanLokal: Int?,
        val bidang: BidangGalat
    ) : KeadaanHitung
}

/** Kode galat buatan HP untuk isian yang belum sah (tidak dikirim ke server). */
internal const val KODE_ISIAN_TIDAK_SAH = "ISIAN_TIDAK_SAH"

/** Teks cadangan untuk galat tanpa pesan server, misalnya jaringan putus. */
@StringRes
internal fun pesanCadangan(kode: String): Int = when (kode) {
    KodeGalatKlien.JARINGAN_GAGAL -> R.string.katalog_galat_jaringan
    else -> R.string.katalog_galat_umum
}
