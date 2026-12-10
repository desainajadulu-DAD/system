package id.desainajadulu.core.data.asisten

import id.desainajadulu.core.jaringan.KlienApi
import java.io.IOException
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.FlowCollector
import kotlinx.coroutines.flow.catch
import kotlinx.coroutines.flow.flow
import kotlinx.coroutines.flow.flowOn
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.contentOrNull
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.RequestBody.Companion.toRequestBody

/**
 * Asisten lewat server DAD: POST `api/v1/asisten`, membaca baris NDJSON `{jenis: teks|status|galat}`.
 * Kunci Gateway hanya ada di server; HP tidak pernah memegangnya.
 */
class ApiAsistenRepository(private val klien: OkHttpClient, alamatDasar: String) : AsistenRepository {
    private val alamat = KlienApi.normalkanAlamat(alamatDasar) + "api/v1/asisten"

    override fun alirkan(riwayat: List<PesanAsisten>): Flow<PotonganAsisten> = flow { bacaAliran(riwayat) }
        // Internet putus saat mengirim atau membaca menjadi pesan galat, bukan aplikasi tertutup.
        .catch { galat -> if (galat is IOException) emit(PotonganAsisten.Galat(PESAN_PUTUS)) else throw galat }
        .flowOn(Dispatchers.IO)

    private suspend fun FlowCollector<PotonganAsisten>.bacaAliran(riwayat: List<PesanAsisten>) {
        val badan = KlienApi.json.encodeToString(
            PermintaanAsisten.serializer(),
            PermintaanAsisten(riwayat, KLIEN_ANDROID)
        )
        val permintaan = Request.Builder().url(alamat).post(badan.toRequestBody(JSON)).build()
        klien.newCall(permintaan).execute().use { respons ->
            if (!respons.isSuccessful) {
                emit(PotonganAsisten.Galat(pesanDariBadan(respons.body.string()) ?: PESAN_PUTUS))
                return
            }
            val sumber = respons.body.source()
            var baris = sumber.readUtf8Line()
            while (baris != null) {
                val potongan = uraiBaris(baris)
                if (potongan != null) emit(potongan)
                // Galat dari server mengakhiri aliran.
                baris = if (potongan is PotonganAsisten.Galat) null else sumber.readUtf8Line()
            }
        }
    }

    companion object {
        const val PESAN_PUTUS = "Sambungan ke server terputus. Periksa internet lalu coba lagi."
        private val JSON = "application/json".toMediaType()

        /** Mengurai satu baris NDJSON; baris kosong, rusak, atau berjenis asing diabaikan. */
        internal fun uraiBaris(baris: String): PotonganAsisten? {
            val objek = bacaObjek(baris)
            val isi = objek?.teks("isi")
            return when (objek?.teks("jenis")) {
                "teks" -> isi?.let(PotonganAsisten::Teks)
                "status" -> isi?.let(PotonganAsisten::Status)
                "galat" -> PotonganAsisten.Galat(objek.teks("pesan") ?: PESAN_PUTUS)
                else -> null
            }
        }

        private fun pesanDariBadan(badan: String): String? = bacaObjek(badan)?.teks("pesan")

        private fun bacaObjek(teks: String): JsonObject? =
            runCatching { KlienApi.json.decodeFromString(JsonObject.serializer(), teks) }.getOrNull()

        private fun JsonObject.teks(kunci: String): String? = (this[kunci] as? JsonPrimitive)?.contentOrNull
    }
}
