package id.desainajadulu.fitur.pesanan.layar

import androidx.lifecycle.SavedStateHandle
import id.desainajadulu.core.data.contoh.PembacaContoh
import id.desainajadulu.core.data.pesanan.FakePesananRepository
import id.desainajadulu.core.desain.komponen.StatusPesanan
import id.desainajadulu.fitur.pesanan.model.SaringanPesanan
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

/** Saringan, pencarian, dan posisi gulir hidup di SavedStateHandle agar pulih setelah proses dimatikan. */
@OptIn(ExperimentalCoroutinesApi::class)
class DaftarPesananViewModelTest {
    @Before
    fun siapkan() = Dispatchers.setMain(UnconfinedTestDispatcher())

    @After
    fun bersihkan() = Dispatchers.resetMain()

    private fun repo(peran: String? = "OWNER", skenario: Map<String, String> = emptyMap()) =
        FakePesananRepository(PembacaContoh(), peran, skenario, hariIni = { LocalDate.parse("2026-12-14") })

    private fun model(penyimpan: SavedStateHandle = SavedStateHandle(), peran: String? = "OWNER") =
        DaftarPesananViewModel(repo(peran), penyimpan)

    private val DaftarPesananViewModel.nomor get() = keadaan.value.pesanan.map { it.nomor }

    @Test
    fun `memuat pesanan aktif dan pilihan penanggung jawab`() {
        val m = model()
        assertFalse(m.keadaan.value.memuat)
        assertEquals(8, m.keadaan.value.pesanan.size)
        assertEquals("PSN-DEMO-0003", m.nomor.first())
        assertEquals(3, m.keadaan.value.pilihanPenanggungJawab.size)
    }

    @Test
    fun `saringan tersimpan di SavedStateHandle dan langsung dipakai memuat ulang`() {
        val penyimpan = SavedStateHandle()
        val m = model(penyimpan)
        m.aturSaringan(SaringanPesanan(status = StatusPesanan.PRODUKSI))
        assertEquals(listOf("PSN-DEMO-0003", "PSN-DEMO-0001"), m.nomor)
        m.aturSaringan(m.saringan.value.copy(jalur = "PROYEK", terlambat = true))
        assertEquals(listOf("PSN-DEMO-0001"), m.nomor)
        assertEquals(StatusPesanan.PRODUKSI, penyimpan["saringan"])
        assertEquals(3, m.saringan.value.jumlahAktif)

        // Proses dimatikan: ViewModel baru dari isi SavedStateHandle yang sama.
        val pulih = model(SavedStateHandle(penyimpan.keys().associateWith { penyimpan.get<Any>(it) }))
        assertEquals(listOf("PSN-DEMO-0001"), pulih.nomor)
        assertTrue(pulih.saringan.value.terlambat)

        pulih.hapusSaringan()
        assertEquals(0, pulih.saringan.value.jumlahAktif)
        assertEquals(8, pulih.keadaan.value.pesanan.size)
    }

    @Test
    fun `saringan penanggung jawab dan tenggat`() {
        val m = model()
        m.aturSaringan(SaringanPesanan(penanggungJawab = "pgn-demo-bima"))
        assertEquals(listOf("PSN-DEMO-0002", "PSN-DEMO-0004"), m.nomor)
        m.aturSaringan(SaringanPesanan(tenggat = "TUJUH_HARI"))
        assertTrue(m.keadaan.value.pesanan.all { it.tenggat != null && it.tenggat!! >= "2026-12-14" })
    }

    @Test
    fun `menutup pencarian mengosongkan kata dan mengembalikan posisi sebelum mencari`() {
        val m = model()
        m.simpanPosisiGulir(5, 12)
        m.bukaPencarian(5)
        m.ubahKataCari("PSN-DEMO-0007")
        assertTrue(m.pencarianAktif.value)
        assertEquals(listOf("PSN-DEMO-0007"), m.nomor)

        assertEquals(5, m.tutupPencarian())
        assertFalse(m.pencarianAktif.value)
        assertEquals("", m.kataCari.value)
        assertEquals(8, m.keadaan.value.pesanan.size)
        assertEquals(5 to 12, m.posisiGulir)
    }

    @Test
    fun `peran tanpa hak pembayaran tidak menerima data uang`() {
        val m = model(peran = "DESAINER")
        assertTrue(m.keadaan.value.pesanan.isNotEmpty())
        assertTrue(m.keadaan.value.pesanan.all { it.pembayaran == null })
    }

    @Test
    fun `galat dari server tampil sebagai galat, bukan daftar kosong`() {
        val m = DaftarPesananViewModel(repo(skenario = mapOf("daftarPesanan" to "akses-ditolak")), SavedStateHandle())
        assertFalse(m.keadaan.value.memuat)
        assertNotNull(m.keadaan.value.galat)
        assertTrue(m.keadaan.value.pesanan.isEmpty())
    }

    @Test
    fun `hasil memuat menyimpan kueri asalnya`() {
        val m = model()
        assertNull(m.keadaan.value.kueri?.status)
        m.aturSaringan(SaringanPesanan(status = StatusPesanan.QC))
        assertEquals("QC", m.keadaan.value.kueri?.status)
    }
}
