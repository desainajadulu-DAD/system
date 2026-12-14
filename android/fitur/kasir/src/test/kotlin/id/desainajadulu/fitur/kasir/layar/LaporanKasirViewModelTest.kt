package id.desainajadulu.fitur.kasir.layar

import id.desainajadulu.core.data.HasilData
import id.desainajadulu.core.data.kasir.FakeLaporanKasirRepository
import id.desainajadulu.core.data.kasir.LaporanKasirRepository
import java.time.LocalDate
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.test.UnconfinedTestDispatcher
import kotlinx.coroutines.test.resetMain
import kotlinx.coroutines.test.setMain
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test

private val HARI_INI: LocalDate = LocalDate.parse("2026-12-11")

/** Repositori palsu yang mencatat tanggal yang diminta dan bisa dibuat gagal. */
private class LaporanPalsu(private val dasar: LaporanKasirRepository = FakeLaporanKasirRepository()) :
    LaporanKasirRepository by dasar {
    val diminta = mutableListOf<String>()
    var galat: HasilData.Galat? = null

    override suspend fun laporan(tanggal: String) = galat ?: dasar.laporan(tanggal).also { diminta += tanggal }

    override suspend fun csv(tanggal: String) = galat ?: dasar.csv(tanggal)
}

@OptIn(ExperimentalCoroutinesApi::class)
class LaporanKasirViewModelTest {
    @Before
    fun siapkan() = Dispatchers.setMain(UnconfinedTestDispatcher())

    @After
    fun bersihkan() = Dispatchers.resetMain()

    private fun model(repo: LaporanKasirRepository = LaporanPalsu()) = LaporanKasirViewModel(repo) { HARI_INI }

    @Test
    fun `data contoh dibuka pada tanggal contoh dan angkanya utuh`() {
        val m = model()
        m.muat()
        val k = m.keadaan.value
        assertEquals("2026-12-10", k.tanggal)
        assertFalse(k.memuat)
        val laporan = assertNotNullLaporan(k)
        assertEquals(246_000L, laporan.ringkasan.penjualanBersihRp)
        assertEquals(-2_000L, laporan.ringkasan.selisihRp)
        assertFalse(k.tersambungServer)
    }

    @Test
    fun `geser tanggal memuat hari itu dan tidak melewati hari ini`() {
        val repo = LaporanPalsu()
        val m = model(repo)
        m.muat()
        m.geserTanggal(1)
        assertEquals("2026-12-11", m.keadaan.value.tanggal)
        assertTrue(assertNotNullLaporan(m.keadaan.value).sesi.isEmpty())
        assertFalse(m.keadaan.value.bolehMaju)
        m.geserTanggal(1)
        assertEquals("2026-12-11", m.keadaan.value.tanggal)
        m.geserTanggal(-2)
        assertEquals(listOf("2026-12-10", "2026-12-11", "2026-12-09"), repo.diminta)
    }

    @Test
    fun `galat server ditampilkan dan bisa dicoba lagi`() {
        val repo = LaporanPalsu().apply {
            galat =
                HasilData.Galat(403, "AKSES_DITOLAK", "Laporan harian kasir hanya untuk Owner dan Manager.")
        }
        val m = model(repo)
        m.muat()
        assertEquals("AKSES_DITOLAK", m.keadaan.value.galat?.kode)
        assertNull(m.keadaan.value.laporan)
        repo.galat = null
        m.muat()
        assertNull(m.keadaan.value.galat)
        assertNotNull(m.keadaan.value.laporan)
    }

    @Test
    fun `CSV disiapkan dengan nama bertanggal lalu dikosongkan setelah dibagikan`() {
        val m = model()
        m.muat()
        m.siapkanCsv()
        val berkas = m.keadaan.value.berkas
        assertEquals("laporan-kasir-2026-12-10.csv", berkas?.nama)
        assertTrue(berkas?.isi.orEmpty().contains("246000"))
        m.berkasDibagikan()
        assertNull(m.keadaan.value.berkas)
    }

    @Test
    fun `galat CSV ditampilkan sekali`() {
        val repo = LaporanPalsu()
        val m = model(repo)
        m.muat()
        repo.galat = HasilData.Galat(0, "JARINGAN_GAGAL", null)
        m.siapkanCsv()
        assertEquals("JARINGAN_GAGAL", m.keadaan.value.galatCsv?.kode)
        assertFalse(m.keadaan.value.menyiapkanCsv)
        m.galatCsvDitampilkan()
        assertNull(m.keadaan.value.galatCsv)
    }

    private fun assertNotNullLaporan(k: KeadaanLaporanKasir) = requireNotNull(k.laporan) { "laporan belum dimuat" }
}
