package id.desainajadulu.core.data

import id.desainajadulu.core.data.akses.ApiAksesRepository
import id.desainajadulu.core.data.akses.FakeAksesRepository
import id.desainajadulu.core.data.kesehatan.ApiKesehatanRepository
import id.desainajadulu.core.data.kesehatan.FakeKesehatanRepository
import org.junit.Assert.assertEquals
import org.junit.Assert.assertThrows
import org.junit.Assert.assertTrue
import org.junit.Test

class PabrikRepositoriTest {
    @Test
    fun `sumber data dibaca dari teks konfigurasi`() {
        assertEquals(SumberData.CONTOH, SumberData.dari("contoh"))
        assertEquals(SumberData.API, SumberData.dari("api"))
    }

    @Test
    fun `teks sumber data yang tidak dikenal ditolak`() {
        val galat = assertThrows(IllegalArgumentException::class.java) { SumberData.dari("palsu") }
        assertEquals("Sumber data harus 'contoh' atau 'api', bukan 'palsu'.", galat.message)
    }

    @Test
    fun `sumber API wajib punya alamat API`() {
        val galat = assertThrows(IllegalArgumentException::class.java) { KonfigurasiData.dari("api", " ") }
        assertEquals(
            "Alamat API wajib diisi bila sumber data 'api' (properti Gradle dad.alamatApi).",
            galat.message
        )
    }

    @Test
    fun `konfigurasi contoh menghasilkan repositori palsu`() {
        val pabrik = PabrikRepositori(KonfigurasiData.dari("contoh", ""))
        assertTrue(pabrik.kesehatan() is FakeKesehatanRepository)
        assertTrue(pabrik.akses() is FakeAksesRepository)
    }

    @Test
    fun `konfigurasi api menghasilkan repositori API`() {
        val pabrik = PabrikRepositori(KonfigurasiData.dari("api", "https://api.contoh.test"))
        assertTrue(pabrik.kesehatan() is ApiKesehatanRepository)
        assertTrue(pabrik.akses() is ApiAksesRepository)
    }
}
