package id.desainajadulu.core.data.contoh

import id.desainajadulu.core.data.HasilData
import id.desainajadulu.core.data.ResponsGalat
import kotlinx.serialization.KSerializer
import kotlinx.serialization.SerialName
import kotlinx.serialization.Serializable
import kotlinx.serialization.SerializationException
import kotlinx.serialization.json.Json

/** Jenis data contoh, sama dengan `JenisContoh` di `server/src/kontrak/jenis.ts`. */
@Serializable
enum class JenisContoh {
    @SerialName("permintaan")
    PERMINTAAN,

    @SerialName("berhasil")
    BERHASIL,

    @SerialName("galat")
    GALAT
}

/** Satu entri di `indeks-contoh.json`. */
@Serializable
data class EntriContoh(val nama: String, val jenis: JenisContoh, val status: Int? = null, val berkas: String)

@Serializable
private data class IndeksContoh(val catatan: String, val modul: Map<String, Map<String, List<EntriContoh>>>)

/**
 * Membaca data contoh kontrak API yang disalin server ke `android/core/data/contoh/`
 * (`npm run kontrak:ekspor`). Dipakai repositori palsu (`Fake...Repository`) di tahap frontend dan di tes.
 *
 * Penguraian dibuat ketat: bidang yang tidak dikenal model Kotlin membuat galat, sehingga model
 * yang menyimpang dari kontrak langsung ketahuan di tes.
 *
 * @param muat membaca isi berkas dari jalur relatif; bawaannya dari sumber daya Java modul ini.
 */
class PembacaContoh(private val muat: (String) -> String? = ::muatSumberDaya) {
    private val json = Json { ignoreUnknownKeys = false }

    private val indeks: IndeksContoh by lazy {
        json.decodeFromString(IndeksContoh.serializer(), bacaBerkas(BERKAS_INDEKS))
    }

    /** Semua contoh satu endpoint, urut seperti di kontrak. */
    fun daftar(modul: String, endpoint: String): List<EntriContoh> = indeks.modul[modul]?.get(endpoint)
        ?: error("Endpoint $modul/$endpoint tidak ada di indeks data contoh.")

    /**
     * Jawaban repositori palsu: contoh berhasil pertama bila [skenario] `null`, atau contoh bernama [skenario].
     */
    fun <T> jawab(modul: String, endpoint: String, skenario: String?, serializer: KSerializer<T>): HasilData<T> {
        val semua = daftar(modul, endpoint).filter { it.jenis != JenisContoh.PERMINTAAN }
        val contoh =
            if (skenario == null) {
                semua.firstOrNull { it.jenis == JenisContoh.BERHASIL }
            } else {
                semua.firstOrNull { it.nama == skenario }
            } ?: error("Skenario '${skenario ?: "berhasil"}' tidak ada di contoh $modul/$endpoint.")

        val isi = bacaBerkas(contoh.berkas)
        return try {
            if (contoh.jenis == JenisContoh.GALAT) {
                val galat = json.decodeFromString(ResponsGalat.serializer(), isi)
                HasilData.Galat(contoh.status ?: 0, galat.kode, galat.pesan)
            } else {
                HasilData.Berhasil(json.decodeFromString(serializer, isi))
            }
        } catch (galat: SerializationException) {
            throw IllegalStateException("Data contoh ${contoh.berkas} tidak cocok dengan model Kotlin.", galat)
        }
    }

    /**
     * Isi contoh permintaan bernama [nama]. Dipakai repositori palsu untuk mengenali masukan contoh,
     * misalnya nomor HP dan kata sandi akun contoh di layar masuk.
     */
    fun <T> bacaPermintaan(modul: String, endpoint: String, nama: String, serializer: KSerializer<T>): T {
        val contoh =
            daftar(modul, endpoint).firstOrNull { it.jenis == JenisContoh.PERMINTAAN && it.nama == nama }
                ?: error("Contoh permintaan '$nama' tidak ada di $modul/$endpoint.")
        return try {
            json.decodeFromString(serializer, bacaBerkas(contoh.berkas))
        } catch (galat: SerializationException) {
            throw IllegalStateException("Data contoh ${contoh.berkas} tidak cocok dengan model Kotlin.", galat)
        }
    }

    private fun bacaBerkas(jalur: String): String = muat(jalur)
        ?: error("Data contoh $jalur tidak ditemukan. Jalankan `npm run kontrak:ekspor` di folder server.")

    private companion object {
        const val BERKAS_INDEKS = "indeks-contoh.json"

        fun muatSumberDaya(jalur: String): String? = PembacaContoh::class.java.classLoader
            ?.getResourceAsStream(jalur)
            ?.bufferedReader(Charsets.UTF_8)
            ?.use { it.readText() }
    }
}
