package id.desainajadulu.core.jaringan

import org.junit.Assert.assertEquals
import org.junit.Test

class KlienApiTest {
    @Test
    fun `alamat dasar selalu diakhiri satu garis miring`() {
        assertEquals("https://api.contoh.test/", KlienApi.normalkanAlamat("https://api.contoh.test"))
        assertEquals("https://api.contoh.test/", KlienApi.normalkanAlamat(" https://api.contoh.test// "))
    }

    @Test
    fun `retrofit memakai alamat dasar yang sudah dinormalkan`() {
        val retrofit = KlienApi.buatRetrofit("https://api.contoh.test")
        assertEquals("https://api.contoh.test/", retrofit.baseUrl().toString())
    }
}
