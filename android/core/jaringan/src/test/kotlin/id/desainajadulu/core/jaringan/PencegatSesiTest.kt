package id.desainajadulu.core.jaringan

import okhttp3.Interceptor
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.OkHttpClient
import okhttp3.Protocol
import okhttp3.Request
import okhttp3.Response
import okhttp3.ResponseBody.Companion.toResponseBody
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

/** Token sesi dikirim di setiap permintaan; sesi yang dicabut atau berakhir dilaporkan ke pemegang sesi. */
class PencegatSesiTest {
    private class PemegangUji(var token: String?) : PemegangSesi {
        val laporan = mutableListOf<Pair<String, String?>>()

        override fun tokenAktif(): String? = token

        override fun sesiTidakBerlaku(kode: String, pesan: String?) {
            laporan += kode to pesan
        }
    }

    /** Menjalankan satu permintaan; server palsu mencatat permintaan dan menjawab [status] dengan [isi]. */
    private fun jalankan(pemegang: PemegangSesi, status: Int = 200, isi: String = "{}"): Request {
        var diterima: Request? = null
        val serverPalsu = Interceptor { rantai ->
            diterima = rantai.request()
            Response
                .Builder()
                .request(rantai.request())
                .protocol(Protocol.HTTP_1_1)
                .code(status)
                .message("uji")
                .body(isi.toResponseBody("application/json".toMediaType()))
                .build()
        }
        val klien = OkHttpClient.Builder().addInterceptor(PencegatSesi(pemegang)).addInterceptor(serverPalsu).build()
        klien.newCall(Request.Builder().url("https://api.contoh.test/api/v1/apa-saja").build()).execute().close()
        return checkNotNull(diterima)
    }

    @Test
    fun `token aktif dikirim di header Authorization`() {
        val permintaan = jalankan(PemegangUji("token-uji"))
        assertEquals("Bearer token-uji", permintaan.header("Authorization"))
    }

    @Test
    fun `tanpa sesi tidak ada header Authorization`() {
        assertNull(jalankan(PemegangUji(null)).header("Authorization"))
    }

    @Test
    fun `sesi dicabut dilaporkan dengan kode dan pesan dari server`() {
        val pemegang = PemegangUji("token-uji")
        jalankan(pemegang, 401, """{"kode":"SESI_DICABUT","pesan":"Sesi dicabut Owner."}""")
        assertEquals(listOf("SESI_DICABUT" to "Sesi dicabut Owner."), pemegang.laporan)
    }

    @Test
    fun `sesi kedaluwarsa juga dilaporkan`() {
        val pemegang = PemegangUji("token-uji")
        jalankan(pemegang, 401, """{"kode":"SESI_KEDALUWARSA","pesan":"Sesi berakhir."}""")
        assertEquals(listOf("SESI_KEDALUWARSA" to "Sesi berakhir."), pemegang.laporan)
    }

    @Test
    fun `galat 401 lain seperti kode verifikasi salah tidak mengakhiri sesi`() {
        val pemegang = PemegangUji("token-uji")
        jalankan(pemegang, 401, """{"kode":"KODE_VERIFIKASI_SALAH","pesan":"Kode salah."}""")
        assertTrue(pemegang.laporan.isEmpty())
    }

    @Test
    fun `galat 401 tanpa token sesi tidak dilaporkan`() {
        val pemegang = PemegangUji(null)
        jalankan(pemegang, 401, """{"kode":"SESI_DICABUT","pesan":"Sesi dicabut."}""")
        assertTrue(pemegang.laporan.isEmpty())
    }

    @Test
    fun `isi 401 yang bukan JSON tidak membuat aplikasi berhenti`() {
        val pemegang = PemegangUji("token-uji")
        jalankan(pemegang, 401, "<html>Unauthorized</html>")
        assertTrue(pemegang.laporan.isEmpty())
    }

    @Test
    fun `retrofit dengan pemegang sesi memasang pencegat`() {
        val retrofit = KlienApi.buatRetrofit("https://api.contoh.test", PemegangUji("t"))
        val klien = retrofit.callFactory() as OkHttpClient
        assertTrue(klien.interceptors.any { it is PencegatSesi })
    }
}
