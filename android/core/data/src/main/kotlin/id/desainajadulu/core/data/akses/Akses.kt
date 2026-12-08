package id.desainajadulu.core.data.akses

import id.desainajadulu.core.data.HasilData
import id.desainajadulu.core.data.contoh.PembacaContoh
import id.desainajadulu.core.data.panggilApi
import kotlinx.serialization.Serializable
import retrofit2.Response
import retrofit2.http.Body
import retrofit2.http.GET
import retrofit2.http.POST

// Model mengikuti `server/src/kontrak/akses/kontrak.ts`. Tes data contoh memastikan bentuknya sama persis.

/** Pengguna internal; [peran] salah satu dari tujuh peran PRD bagian 2 (misalnya `OWNER`). */
@Serializable
data class Pengguna(val id: String, val nama: String, val peran: String)

/** Sesi baru dari server. [kedaluwarsa] berformat ISO 8601 dengan zona waktu. */
@Serializable
data class SesiBaru(val token: String, val kedaluwarsa: String, val pengguna: Pengguna) {
    // Token tidak boleh ikut tercetak di log.
    override fun toString(): String = "SesiBaru(token=***, kedaluwarsa=$kedaluwarsa, pengguna=$pengguna)"
}

@Serializable
data class PermintaanMasuk(val nomorHp: String, val kataSandi: String, val namaPerangkat: String) {
    // Kata sandi tidak boleh ikut tercetak di log.
    override fun toString(): String = "PermintaanMasuk(nomorHp=$nomorHp, kataSandi=***, namaPerangkat=$namaPerangkat)"
}

/**
 * Jawaban login. Bila [langkah] [LANGKAH_SELESAI], [sesi] terisi. Bila [LANGKAH_DUA_LANGKAH] (Owner dan
 * Manager, AKS-03), [tokenTantangan] dan [kedaluwarsa] terisi dan sesi baru didapat setelah kode TOTP benar.
 */
@Serializable
data class ResponsMasuk(
    val langkah: String,
    val sesi: SesiBaru? = null,
    val tokenTantangan: String? = null,
    val kedaluwarsa: String? = null
) {
    companion object {
        const val LANGKAH_SELESAI = "selesai"
        const val LANGKAH_DUA_LANGKAH = "verifikasi_dua_langkah"
    }
}

@Serializable
data class PermintaanDuaLangkah(val tokenTantangan: String, val kode: String)

@Serializable
data class StatusSesi(val kedaluwarsa: String, val pengguna: Pengguna)

@Serializable
data class ResponsKeluar(val status: String)

/** Login, verifikasi dua langkah, dan pemeriksaan sesi (F-010, F-011). */
interface AksesRepository {
    suspend fun masuk(permintaan: PermintaanMasuk): HasilData<ResponsMasuk>

    suspend fun verifikasiDuaLangkah(permintaan: PermintaanDuaLangkah): HasilData<SesiBaru>

    /** Memastikan sesi yang tersimpan masih berlaku (tidak dicabut Owner dan belum berakhir). */
    suspend fun periksaSesi(): HasilData<StatusSesi>

    suspend fun keluar(): HasilData<ResponsKeluar>
}

/**
 * Repositori palsu dari data contoh kontrak.
 *
 * Tanpa skenario, jawaban mengikuti masukan agar alur bisa dicoba di HP: akun contoh Owner (perlu verifikasi
 * dua langkah) dan Admin (langsung masuk) diambil dari contoh permintaan kontrak; masukan lain dijawab
 * "kredensial salah". Kode verifikasi yang benar juga dari contoh permintaan. Skenario mengunci jawaban
 * tertentu, misalnya `akun-terkunci` atau sesi `dicabut`, untuk tes dan tinjauan layar.
 */
class FakeAksesRepository(
    private val pembaca: PembacaContoh = PembacaContoh(),
    private val skenarioMasuk: String? = null,
    private val skenarioDuaLangkah: String? = null,
    private val skenarioSesi: String? = null
) : AksesRepository {
    override suspend fun masuk(permintaan: PermintaanMasuk): HasilData<ResponsMasuk> {
        val skenario = skenarioMasuk ?: skenarioDariMasukan(permintaan)
        return pembaca.jawab(MODUL, ENDPOINT_MASUK, skenario, ResponsMasuk.serializer())
    }

    override suspend fun verifikasiDuaLangkah(permintaan: PermintaanDuaLangkah): HasilData<SesiBaru> {
        val contoh = pembaca.bacaPermintaan(
            MODUL,
            ENDPOINT_DUA_LANGKAH,
            "permintaan",
            PermintaanDuaLangkah.serializer()
        )
        val skenario = skenarioDuaLangkah ?: if (permintaan == contoh) "berhasil" else "kode-salah"
        return pembaca.jawab(MODUL, ENDPOINT_DUA_LANGKAH, skenario, SesiBaru.serializer())
    }

    override suspend fun periksaSesi(): HasilData<StatusSesi> =
        pembaca.jawab(MODUL, "periksaSesi", skenarioSesi, StatusSesi.serializer())

    override suspend fun keluar(): HasilData<ResponsKeluar> =
        pembaca.jawab(MODUL, "keluar", null, ResponsKeluar.serializer())

    private fun skenarioDariMasukan(permintaan: PermintaanMasuk): String {
        fun cocok(nama: String): Boolean {
            val contoh = pembaca.bacaPermintaan(MODUL, ENDPOINT_MASUK, nama, PermintaanMasuk.serializer())
            return contoh.nomorHp == permintaan.nomorHp && contoh.kataSandi == permintaan.kataSandi
        }
        return when {
            cocok("permintaan-owner") -> "perlu-dua-langkah"
            cocok("permintaan-admin") -> "selesai"
            else -> "kredensial-salah"
        }
    }

    private companion object {
        const val MODUL = "akses"
        const val ENDPOINT_MASUK = "masuk"
        const val ENDPOINT_DUA_LANGKAH = "verifikasiDuaLangkah"
    }
}

/** Endpoint akses untuk Retrofit. */
interface LayananAksesApi {
    @POST("api/v1/akses/masuk")
    suspend fun masuk(@Body permintaan: PermintaanMasuk): Response<ResponsMasuk>

    @POST("api/v1/akses/dua-langkah")
    suspend fun verifikasiDuaLangkah(@Body permintaan: PermintaanDuaLangkah): Response<SesiBaru>

    @GET("api/v1/akses/sesi")
    suspend fun periksaSesi(): Response<StatusSesi>

    @POST("api/v1/akses/keluar")
    suspend fun keluar(): Response<ResponsKeluar>
}

/** Repositori dari server sungguhan; token sesi ditambahkan `PencegatSesi` di lapisan jaringan. */
class ApiAksesRepository(private val api: LayananAksesApi) : AksesRepository {
    override suspend fun masuk(permintaan: PermintaanMasuk): HasilData<ResponsMasuk> =
        panggilApi { api.masuk(permintaan) }

    override suspend fun verifikasiDuaLangkah(permintaan: PermintaanDuaLangkah): HasilData<SesiBaru> =
        panggilApi { api.verifikasiDuaLangkah(permintaan) }

    override suspend fun periksaSesi(): HasilData<StatusSesi> = panggilApi { api.periksaSesi() }

    override suspend fun keluar(): HasilData<ResponsKeluar> = panggilApi { api.keluar() }
}
