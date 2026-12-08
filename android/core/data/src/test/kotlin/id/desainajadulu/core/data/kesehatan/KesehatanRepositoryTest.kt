package id.desainajadulu.core.data.kesehatan

import id.desainajadulu.core.data.HasilData
import id.desainajadulu.core.data.KodeGalatKlien
import id.desainajadulu.core.data.contoh.PembacaContoh
import java.io.IOException
import kotlinx.coroutines.test.runTest
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.ResponseBody.Companion.toResponseBody
import org.junit.Assert.assertEquals
import org.junit.Test
import retrofit2.Response

class KesehatanRepositoryTest {
    private val sehat = StatusKesehatan(status = "sehat", basisData = "tersambung")

    // Tes kontrak sisi Android: setiap contoh di indeks harus bisa dibaca model Kotlin tanpa galat.
    @Test
    fun `semua contoh kesehatan dari kontrak cocok dengan model Kotlin`() = runTest {
        PembacaContoh().daftar("kesehatan", "periksaKesehatan").forEach { contoh ->
            FakeKesehatanRepository(skenario = contoh.nama).periksa()
        }
    }

    @Test
    fun `repositori palsu bawaan mengembalikan contoh sehat`() = runTest {
        assertEquals(HasilData.Berhasil(sehat), FakeKesehatanRepository().periksa())
    }

    @Test
    fun `repositori palsu bisa meniru basis data mati`() = runTest {
        val hasil = FakeKesehatanRepository(skenario = "basis-data-mati").periksa()
        assertEquals(
            HasilData.Galat(
                status = 503,
                kode = "BASIS_DATA_TIDAK_TERSEDIA",
                pesan = "Basis data sedang tidak bisa dihubungi. Coba lagi beberapa saat lagi."
            ),
            hasil
        )
    }

    private class ApiPalsu(private val jawaban: suspend () -> Response<StatusKesehatan>) : LayananKesehatanApi {
        override suspend fun periksa(): Response<StatusKesehatan> = jawaban()
    }

    private fun isiJson(teks: String) = teks.toResponseBody("application/json".toMediaType())

    @Test
    fun `repositori API mengembalikan data berhasil`() = runTest {
        val repo = ApiKesehatanRepository(ApiPalsu { Response.success(sehat) })
        assertEquals(HasilData.Berhasil(sehat), repo.periksa())
    }

    @Test
    fun `repositori API membaca galat kode dan pesan dari server`() = runTest {
        val isi = isiJson("""{"kode":"BASIS_DATA_TIDAK_TERSEDIA","pesan":"Mati."}""")
        val repo = ApiKesehatanRepository(ApiPalsu { Response.error(503, isi) })
        assertEquals(HasilData.Galat(503, "BASIS_DATA_TIDAK_TERSEDIA", "Mati."), repo.periksa())
    }

    @Test
    fun `respons galat yang tidak dikenali tidak membuat aplikasi berhenti`() = runTest {
        val repo = ApiKesehatanRepository(ApiPalsu { Response.error(502, isiJson("<html>")) })
        assertEquals(HasilData.Galat(502, KodeGalatKlien.RESPONS_TIDAK_DIKENALI, null), repo.periksa())
    }

    @Test
    fun `jaringan putus menjadi galat JARINGAN_GAGAL`() = runTest {
        val repo = ApiKesehatanRepository(ApiPalsu { throw IOException("putus") })
        assertEquals(HasilData.Galat(0, KodeGalatKlien.JARINGAN_GAGAL, null), repo.periksa())
    }
}
