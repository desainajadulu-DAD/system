package id.desainajadulu.fitur.akses.sesi

import android.content.Context
import androidx.datastore.core.DataStore
import androidx.datastore.preferences.core.PreferenceDataStoreFactory
import androidx.datastore.preferences.core.Preferences
import androidx.datastore.preferences.core.edit
import androidx.datastore.preferences.core.stringPreferencesKey
import androidx.datastore.preferences.preferencesDataStoreFile
import id.desainajadulu.core.data.akses.Pengguna
import id.desainajadulu.fitur.akses.keamanan.KunciKeystore
import id.desainajadulu.fitur.akses.keamanan.Penyandi
import id.desainajadulu.fitur.akses.keamanan.PenyandiAesGcm
import id.desainajadulu.fitur.akses.keamanan.PinTersimpan
import java.security.GeneralSecurityException
import java.util.Base64
import kotlinx.coroutines.flow.first
import kotlinx.serialization.Serializable
import kotlinx.serialization.json.Json

/**
 * Sesi login di HP ini. [pin] kosong berarti PIN belum dibuat. [gagalPin] ikut disimpan agar batas percobaan
 * PIN tidak bisa diakali dengan menutup aplikasi.
 */
@Serializable
data class SesiTersimpan(
    val token: String,
    val kedaluwarsa: String,
    val pengguna: Pengguna,
    val pin: PinTersimpan? = null,
    val biometrikAktif: Boolean = false,
    val gagalPin: Int = 0
) {
    // Token dan hash PIN tidak boleh ikut tercetak di log.
    override fun toString(): String =
        "SesiTersimpan(pengguna=$pengguna, adaPin=${pin != null}, biometrikAktif=$biometrikAktif, gagalPin=$gagalPin)"
}

/** Hasil membaca sesi: tidak ada, ada, atau ada tetapi tidak bisa dibaca (kunci hilang atau data rusak). */
sealed interface HasilBacaSesi {
    data object Kosong : HasilBacaSesi

    data class Ada(val sesi: SesiTersimpan) : HasilBacaSesi

    data object Rusak : HasilBacaSesi
}

interface PenyimpanSesi {
    suspend fun baca(): HasilBacaSesi

    suspend fun simpan(sesi: SesiTersimpan)

    suspend fun hapus()
}

/**
 * Sesi disimpan di DataStore dalam bentuk terenkripsi (AES-GCM dengan kunci Android Keystore).
 * Berkas ini tidak ikut cadangan karena aplikasi memakai `android:allowBackup="false"`.
 */
class PenyimpanSesiTerenkripsi(private val toko: DataStore<Preferences>, private val penyandi: Penyandi) :
    PenyimpanSesi {
    override suspend fun baca(): HasilBacaSesi {
        val teks = toko.data.first()[KUNCI] ?: return HasilBacaSesi.Kosong
        return try {
            val json = penyandi.dekripsi(Base64.getDecoder().decode(teks)).toString(Charsets.UTF_8)
            HasilBacaSesi.Ada(JSON.decodeFromString(SesiTersimpan.serializer(), json))
        } catch (_: GeneralSecurityException) {
            HasilBacaSesi.Rusak
        } catch (_: IllegalArgumentException) {
            // Base64 rusak; SerializationException juga turunan IllegalArgumentException.
            HasilBacaSesi.Rusak
        }
    }

    override suspend fun simpan(sesi: SesiTersimpan) {
        val json = JSON.encodeToString(SesiTersimpan.serializer(), sesi)
        val sandi = Base64.getEncoder().encodeToString(penyandi.enkripsi(json.toByteArray(Charsets.UTF_8)))
        toko.edit { it[KUNCI] = sandi }
    }

    override suspend fun hapus() {
        toko.edit { it.remove(KUNCI) }
    }

    companion object {
        private val KUNCI = stringPreferencesKey("sesi_terenkripsi")
        private val JSON = Json { ignoreUnknownKeys = true }

        /** Satu instans per proses: DataStore menolak dua instans untuk berkas yang sama. */
        fun buat(konteks: Context): PenyimpanSesiTerenkripsi = PenyimpanSesiTerenkripsi(
            PreferenceDataStoreFactory.create { konteks.applicationContext.preferencesDataStoreFile("sesi_akses") },
            PenyandiAesGcm(KunciKeystore::ambilAtauBuat)
        )
    }
}

/** Penyimpan di memori untuk uji dan pratinjau; isinya hilang saat proses berakhir. */
class PenyimpanSesiMemori(awal: SesiTersimpan? = null) : PenyimpanSesi {
    @Volatile
    var isi: SesiTersimpan? = awal
        private set

    override suspend fun baca(): HasilBacaSesi = isi?.let { HasilBacaSesi.Ada(it) } ?: HasilBacaSesi.Kosong

    override suspend fun simpan(sesi: SesiTersimpan) {
        isi = sesi
    }

    override suspend fun hapus() {
        isi = null
    }
}
