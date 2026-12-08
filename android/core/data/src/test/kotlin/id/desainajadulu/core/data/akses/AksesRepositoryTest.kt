package id.desainajadulu.core.data.akses

import id.desainajadulu.core.data.HasilData
import id.desainajadulu.core.data.contoh.JenisContoh
import id.desainajadulu.core.data.contoh.PembacaContoh
import kotlinx.coroutines.test.runTest
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.ResponseBody.Companion.toResponseBody
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test
import retrofit2.Response

class AksesRepositoryTest {
    private val pembaca = PembacaContoh()
    private val owner = pembaca.bacaPermintaan("akses", "masuk", "permintaan-owner", PermintaanMasuk.serializer())
    private val admin = pembaca.bacaPermintaan("akses", "masuk", "permintaan-admin", PermintaanMasuk.serializer())
    private val kodeBenar = pembaca.bacaPermintaan(
        "akses",
        "verifikasiDuaLangkah",
        "permintaan",
        PermintaanDuaLangkah.serializer()
    )

    // Tes kontrak sisi Android: setiap contoh di indeks harus bisa dibaca model Kotlin tanpa galat.
    @Test
    fun `semua contoh akses dari kontrak cocok dengan model Kotlin`() = runTest {
        pembaca.daftar("akses", "masuk").filter { it.jenis != JenisContoh.PERMINTAAN }.forEach {
            FakeAksesRepository(skenarioMasuk = it.nama).masuk(owner)
        }
        pembaca.daftar("akses", "verifikasiDuaLangkah").filter { it.jenis != JenisContoh.PERMINTAAN }.forEach {
            FakeAksesRepository(skenarioDuaLangkah = it.nama).verifikasiDuaLangkah(kodeBenar)
        }
        pembaca.daftar("akses", "periksaSesi").forEach { FakeAksesRepository(skenarioSesi = it.nama).periksaSesi() }
        FakeAksesRepository().keluar()
    }

    @Test
    fun `akun contoh Owner diminta verifikasi dua langkah tanpa token sesi`() = runTest {
        val hasil = FakeAksesRepository().masuk(owner) as HasilData.Berhasil
        assertEquals(ResponsMasuk.LANGKAH_DUA_LANGKAH, hasil.data.langkah)
        assertEquals(null, hasil.data.sesi)
        assertTrue(hasil.data.tokenTantangan!!.isNotBlank())
    }

    @Test
    fun `akun contoh Admin langsung mendapat sesi`() = runTest {
        val hasil = FakeAksesRepository().masuk(admin) as HasilData.Berhasil
        assertEquals(ResponsMasuk.LANGKAH_SELESAI, hasil.data.langkah)
        assertEquals("ADMIN", hasil.data.sesi!!.pengguna.peran)
    }

    @Test
    fun `kata sandi salah dijawab kredensial salah`() = runTest {
        val hasil = FakeAksesRepository().masuk(admin.copy(kataSandi = "salah"))
        assertEquals(HasilData.Galat(401, "KREDENSIAL_SALAH", "Nomor HP atau kata sandi salah."), hasil)
    }

    @Test
    fun `kode verifikasi contoh diterima dan kode lain ditolak`() = runTest {
        val benar = FakeAksesRepository().verifikasiDuaLangkah(kodeBenar) as HasilData.Berhasil
        assertEquals("OWNER", benar.data.pengguna.peran)

        val salah = FakeAksesRepository().verifikasiDuaLangkah(kodeBenar.copy(kode = "000000"))
        assertEquals("KODE_VERIFIKASI_SALAH", (salah as HasilData.Galat).kode)
    }

    @Test
    fun `skenario sesi dicabut membawa pesan dari server`() = runTest {
        val hasil = FakeAksesRepository(skenarioSesi = "dicabut").periksaSesi() as HasilData.Galat
        assertEquals(401, hasil.status)
        assertEquals("SESI_DICABUT", hasil.kode)
        assertTrue(hasil.pesan!!.contains("dicabut"))
    }

    @Test
    fun `kata sandi dan token tidak tercetak di log`() {
        assertFalse(owner.toString().contains(owner.kataSandi))
        val sesi = SesiBaru("token-rahasia-uji", "2027-01-07T08:00:00+07:00", Pengguna("u", "Uji", "ADMIN"))
        assertFalse(sesi.toString().contains("token-rahasia-uji"))
    }

    private class ApiPalsu(private val jawabMasuk: () -> Response<ResponsMasuk>) : LayananAksesApi {
        override suspend fun masuk(permintaan: PermintaanMasuk): Response<ResponsMasuk> = jawabMasuk()

        override suspend fun verifikasiDuaLangkah(permintaan: PermintaanDuaLangkah): Response<SesiBaru> =
            error("tidak dipakai")

        override suspend fun periksaSesi(): Response<StatusSesi> = error("tidak dipakai")

        override suspend fun keluar(): Response<ResponsKeluar> = error("tidak dipakai")
    }

    @Test
    fun `repositori API meneruskan galat akun terkunci dari server`() = runTest {
        val isi = """{"kode":"AKUN_TERKUNCI","pesan":"Akun terkunci."}"""
            .toResponseBody("application/json".toMediaType())
        val repo = ApiAksesRepository(ApiPalsu { Response.error(423, isi) })
        assertEquals(HasilData.Galat(423, "AKUN_TERKUNCI", "Akun terkunci."), repo.masuk(admin))
    }
}
