package id.desainajadulu.core.data

/** Asal data aplikasi: data contoh dari kontrak API, atau server sungguhan. */
enum class SumberData {
    CONTOH,
    API
    ;

    companion object {
        /** Baca dari teks konfigurasi build (`contoh` atau `api`). */
        fun dari(teks: String): SumberData = when (teks) {
            "contoh" -> CONTOH
            "api" -> API
            else -> throw IllegalArgumentException("Sumber data harus 'contoh' atau 'api', bukan '$teks'.")
        }
    }
}

/**
 * Konfigurasi lapisan data, diisi dari `BuildConfig` aplikasi.
 * Nilainya diatur lewat properti Gradle `dad.sumberData` dan `dad.alamatApi`.
 */
data class KonfigurasiData(val sumber: SumberData, val alamatApi: String) {
    init {
        require(sumber != SumberData.API || alamatApi.isNotBlank()) {
            "Alamat API wajib diisi bila sumber data 'api' (properti Gradle dad.alamatApi)."
        }
    }

    companion object {
        fun dari(sumber: String, alamatApi: String): KonfigurasiData =
            KonfigurasiData(SumberData.dari(sumber), alamatApi.trim())
    }
}
