package id.desainajadulu.fitur.kasir.layar

import id.desainajadulu.core.data.HasilData
import id.desainajadulu.core.data.kasir.FakeLaporanKasirRepository
import id.desainajadulu.core.data.kasir.LaporanKasirRepository
import id.desainajadulu.core.data.kasir.ResponsLaporanKasirHarian
import java.time.LocalDate
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.test.UnconfinedTestDispatcher
import kotlinx.coroutines.test.resetMain
import kotlinx.coroutines.test.setMain
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test

/** Server palsu yang mencatat tanggal yang diminta dan bisa diminta gagal. */
private class LaporanServerPalsu(private val dasar: LaporanKasirRepository = FakeLaporanKasirRepository()) :
    LaporanKasirRepository {
    override val sumberResmi = true
    val diminta = mutableListOf<String?>()
    var galatBerikut: HasilData.Galat? = null

    override suspend fun harian(tanggal: String?): HasilData<ResponsLaporanKasirHarian> {
        diminta += tanggal
        return galatBerikut?.also { galatBerikut = null } ?: dasar.harian(tanggal)
    }
}

@OptIn(ExperimentalCoroutinesApi::class)
class LaporanKasirViewModelTest {
    private val server = LaporanServerPalsu()

    @Before
    fun siapkan() = Dispatchers.setMain(UnconfinedTestDispatcher())

    @After
    fun bersihkan() = Dispatchers.resetMain()

    private fun model(hariIni: String = "2026-12-14") = LaporanKasirViewModel(server) { LocalDate.parse(hariIni) }

    @Test
    fun `muat pertama tanpa tanggal lalu memakai tanggal dari server`() {
        val m = model()
        m.muat()
        val k = m.keadaan.value
        assertNull(server.diminta.single())
        assertEquals(FakeLaporanKasirRepository.TANGGAL_CONTOH, k.tanggal)
        assertEquals(396_000L, k.laporan?.total?.penjualanBersihRp)
        assertFalse(k.memuat)
        assertTrue(k.tersambungServer)
        assertTrue(k.bolehMaju)
    }

    @Test
    fun `geser ke hari sebelumnya meminta tanggal itu dan laporan kosong tidak memakai angka contoh`() {
        val m = model()
        m.muat()
        m.hariSebelumnya()
        val k = m.keadaan.value
        assertEquals("2026-12-09", server.diminta.last())
        assertEquals("2026-12-09", k.laporan?.tanggal)
        assertEquals(0L, k.laporan?.total?.penjualanBersihRp)
    }

    @Test
    fun `hari berikutnya mati pada hari ini`() {
        val m = model(hariIni = FakeLaporanKasirRepository.TANGGAL_CONTOH)
        m.muat()
        assertFalse(m.keadaan.value.bolehMaju)
        m.hariBerikutnya()
        assertEquals(1, server.diminta.size)
    }

    @Test
    fun `galat ditampilkan lalu muat ulang tetap di tanggal yang sama`() {
        val m = model()
        m.muat()
        m.hariSebelumnya()
        server.galatBerikut = HasilData.Galat(403, "AKSES_DITOLAK", "Laporan kasir hanya untuk Owner dan Manager.")
        m.muat()
        assertEquals("AKSES_DITOLAK", m.keadaan.value.galat?.kode)
        m.muat()
        assertNull(m.keadaan.value.galat)
        assertEquals("2026-12-09", server.diminta.last())
    }
}
