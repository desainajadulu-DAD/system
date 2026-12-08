package id.desainajadulu.core.jaringan

import kotlinx.serialization.SerializationException
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive
import okhttp3.Interceptor
import okhttp3.Response

/**
 * Pemilik sesi login di aplikasi (fitur akses). Lapisan jaringan hanya membaca token dan melaporkan
 * sesi yang ditolak server; penghapusan sesi dan perpindahan ke layar masuk diurus pemiliknya.
 */
interface PemegangSesi {
    /** Token sesi yang sedang dipakai, atau `null` bila belum masuk. */
    fun tokenAktif(): String?

    /** Server menolak sesi ini ([kode] `SESI_DICABUT` atau `SESI_KEDALUWARSA`); [pesan] siap ditampilkan. */
    fun sesiTidakBerlaku(kode: String, pesan: String?)
}

/**
 * Pencegat OkHttp: menambah header `Authorization: Bearer <token>` dan melaporkan respons 401 yang menyatakan
 * sesi dicabut (AKS-04) atau berakhir, agar pengguna dibawa ke layar masuk dengan pesan yang jelas.
 */
class PencegatSesi(private val pemegang: PemegangSesi) : Interceptor {
    override fun intercept(chain: Interceptor.Chain): Response {
        val token = pemegang.tokenAktif()
        val permintaan =
            if (token == null) {
                chain.request()
            } else {
                chain.request().newBuilder().header(HEADER_OTORISASI, "Bearer $token").build()
            }
        val respons = chain.proceed(permintaan)
        if (token != null && respons.code == STATUS_TIDAK_SAH) {
            bacaGalat(respons)?.let { (kode, pesan) ->
                if (kode in KODE_SESI_TIDAK_BERLAKU) pemegang.sesiTidakBerlaku(kode, pesan)
            }
        }
        return respons
    }

    /** Kode dan pesan galat `{ kode, pesan }`; `null` bila isi respons bukan galat API. */
    private fun bacaGalat(respons: Response): Pair<String, String?>? {
        // peekBody tidak menghabiskan isi respons, jadi repositori tetap bisa membaca galat yang sama.
        val teks = respons.peekBody(BATAS_BACA_BYTE).string()
        val objek =
            try {
                KlienApi.json.parseToJsonElement(teks) as? JsonObject
            } catch (_: SerializationException) {
                null
            } ?: return null
        val kode = (objek["kode"] as? JsonPrimitive)?.takeIf { it.isString }?.content ?: return null
        val pesan = (objek["pesan"] as? JsonPrimitive)?.takeIf { it.isString }?.content
        return kode to pesan
    }

    companion object {
        const val HEADER_OTORISASI = "Authorization"

        /** Kode galat server yang berarti sesi di HP ini tidak berlaku lagi (`server/src/umum/galat.ts`). */
        val KODE_SESI_TIDAK_BERLAKU = setOf("SESI_DICABUT", "SESI_KEDALUWARSA")

        private const val STATUS_TIDAK_SAH = 401
        private const val BATAS_BACA_BYTE = 64L * 1024
    }
}
