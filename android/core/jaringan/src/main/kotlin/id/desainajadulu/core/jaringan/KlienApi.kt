package id.desainajadulu.core.jaringan

import kotlinx.serialization.json.Json
import okhttp3.MediaType.Companion.toMediaType
import retrofit2.Retrofit
import retrofit2.converter.kotlinx.serialization.asConverterFactory

/** Pembuat klien Retrofit untuk API `/api/v1` server DAD. */
object KlienApi {
    /**
     * JSON untuk respons server sungguhan. Bidang yang tidak dikenal diabaikan agar APK lama tetap
     * berjalan saat server menambah bidang baru; kecocokan kontrak dijaga tes data contoh yang ketat.
     */
    val json: Json = Json { ignoreUnknownKeys = true }

    /** Retrofit dengan alamat dasar [alamatDasar]; garis miring penutup ditambahkan bila belum ada. */
    fun buatRetrofit(alamatDasar: String): Retrofit = Retrofit
        .Builder()
        .baseUrl(normalkanAlamat(alamatDasar))
        .addConverterFactory(json.asConverterFactory("application/json".toMediaType()))
        .build()

    fun normalkanAlamat(alamatDasar: String): String = alamatDasar.trim().trimEnd('/') + "/"
}
