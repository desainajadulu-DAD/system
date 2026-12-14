package id.desainajadulu.core.data.penawaran

import android.content.Context
import kotlinx.serialization.Serializable
import kotlinx.serialization.SerializationException
import kotlinx.serialization.json.Json

/** Satu item di draf inquiry. [kunci] hanya penanda baris di layar. */
@Serializable
data class DrafItemInquiry(
    val kunci: Int,
    val jalur: String,
    val kodeProduk: String? = null,
    val idVarian: String? = null,
    val deskripsi: String,
    val lebarCm: Int? = null,
    val tinggiCm: Int? = null,
    val jumlah: Int,
    val satuan: String,
    val catatan: String = ""
)

/**
 * Isian formulir inquiry yang belum dikirim. Disimpan di HP setiap kali berubah, sehingga kembali atau
 * aplikasi tertutup tidak menghilangkan isian (kriteria TASK-039). Dihapus setelah inquiry tersimpan di server.
 */
@Serializable
data class DrafInquiry(
    val langkah: Int = 1,
    val pelanggan: RingkasPelangganPenawaran? = null,
    val kanal: String? = null,
    val jalur: List<String> = emptyList(),
    val kebutuhan: String = "",
    val perluSurvei: Boolean = false,
    val alamatSurvei: String = "",
    val tautanMapsSurvei: String = "",
    /** `YYYY-MM-DD`. */
    val tanggalSurvei: String? = null,
    /** `HH:MM` (WIB). */
    val jamSurvei: String = "",
    val tenggat: String? = null,
    val item: List<DrafItemInquiry> = emptyList(),
    /** Kunci idempotensi dibuat sekali per draf agar kirim ulang tidak membuat inquiry ganda. */
    val kunciIdempotensi: String? = null
) {
    /** Draf kosong tidak perlu disimpan atau dipulihkan. */
    val kosong: Boolean get() = copy(langkah = 1, kunciIdempotensi = null) == DrafInquiry()
}

interface PenyimpanDrafInquiry {
    fun baca(): DrafInquiry?

    fun simpan(draf: DrafInquiry)

    fun hapus()
}

/** Penyimpan di memori untuk tes dan pratinjau. */
class PenyimpanDrafMemori(private var isi: DrafInquiry? = null) : PenyimpanDrafInquiry {
    override fun baca(): DrafInquiry? = isi

    override fun simpan(draf: DrafInquiry) {
        isi = draf
    }

    override fun hapus() {
        isi = null
    }
}

/**
 * Penyimpan di penyimpanan privat aplikasi. Draf berisi nama pelanggan dan alamat survei, jadi tidak pernah
 * ditulis ke penyimpanan bersama. Draf rusak (versi lama aplikasi) diabaikan, bukan membuat aplikasi berhenti.
 */
class PenyimpanDrafPreferensi(context: Context) : PenyimpanDrafInquiry {
    private val preferensi = context.applicationContext.getSharedPreferences(BERKAS, Context.MODE_PRIVATE)
    private val json = Json { ignoreUnknownKeys = true }

    override fun baca(): DrafInquiry? = preferensi.getString(KUNCI, null)?.let {
        try {
            json.decodeFromString(DrafInquiry.serializer(), it)
        } catch (_: SerializationException) {
            null
        } catch (_: IllegalArgumentException) {
            null
        }
    }

    override fun simpan(draf: DrafInquiry) {
        preferensi.edit().putString(KUNCI, json.encodeToString(DrafInquiry.serializer(), draf)).apply()
    }

    override fun hapus() {
        preferensi.edit().remove(KUNCI).apply()
    }

    private companion object {
        const val BERKAS = "draf_inquiry"
        const val KUNCI = "isi"
    }
}
