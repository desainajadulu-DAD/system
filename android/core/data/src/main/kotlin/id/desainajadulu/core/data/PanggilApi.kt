package id.desainajadulu.core.data

import id.desainajadulu.core.jaringan.KlienApi
import java.io.IOException
import kotlinx.serialization.SerializationException
import kotlinx.serialization.json.Json
import retrofit2.Response

/**
 * Jalankan satu panggilan Retrofit dan ubah hasilnya menjadi [HasilData].
 * Galat server `{ kode, pesan }` diteruskan apa adanya; jaringan putus dan respons yang tidak
 * dikenali menjadi [KodeGalatKlien] agar aplikasi tidak berhenti mendadak.
 */
suspend fun <T> panggilApi(json: Json = KlienApi.json, panggil: suspend () -> Response<T>): HasilData<T> = try {
    ubahRespons(panggil(), json)
} catch (_: IOException) {
    HasilData.Galat(0, KodeGalatKlien.JARINGAN_GAGAL, null)
} catch (_: SerializationException) {
    // Isi respons berhasil tidak sesuai model.
    HasilData.Galat(0, KodeGalatKlien.RESPONS_TIDAK_DIKENALI, null)
}

private fun <T> ubahRespons(respons: Response<T>, json: Json): HasilData<T> {
    val isi = respons.body()
    if (respons.isSuccessful && isi != null) return HasilData.Berhasil(isi)

    val galat =
        try {
            respons.errorBody()?.string()?.let { json.decodeFromString(ResponsGalat.serializer(), it) }
        } catch (_: SerializationException) {
            null
        }
    return if (galat != null) {
        HasilData.Galat(respons.code(), galat.kode, galat.pesan)
    } else {
        HasilData.Galat(respons.code(), KodeGalatKlien.RESPONS_TIDAK_DIKENALI, null)
    }
}
