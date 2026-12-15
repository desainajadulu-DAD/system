package id.desainajadulu.fitur.pesanan.layar

import id.desainajadulu.core.data.HasilData
import id.desainajadulu.core.data.contoh.PembacaContoh
import id.desainajadulu.core.data.pesanan.FakePembatalanPesananRepository
import id.desainajadulu.core.data.pesanan.LangkahPembatalan
import id.desainajadulu.core.data.pesanan.PembatalanPesananRepository
import id.desainajadulu.core.data.pesanan.PermintaanAjukanPembatalan
import id.desainajadulu.core.data.pesanan.ResponsPembatalan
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

@OptIn(ExperimentalCoroutinesApi::class)
class PembatalanPesananViewModelTest {
    @Before
    fun siapkan() = Dispatchers.setMain(UnconfinedTestDispatcher())

    @After
    fun bersihkan() = Dispatchers.resetMain()

    /** Repositori yang mencatat pengajuan dan bisa dibuat gagal jaringan (status 0). */
    private class RepoPencatat(private val asli: PembatalanPesananRepository) : PembatalanPesananRepository by asli {
        val ajukan = mutableListOf<PermintaanAjukanPembatalan>()
        var jaringanPutus = false

        override suspend fun ajukan(id: String, permintaan: PermintaanAjukanPembatalan): HasilData<ResponsPembatalan> {
            ajukan += permintaan
            return if (jaringanPutus) HasilData.Galat(0, "JARINGAN", null) else asli.ajukan(id, permintaan)
        }
    }

    private var urutanKunci = 0
    private fun model(repo: PembatalanPesananRepository) =
        PembatalanPesananViewModel(repo, "psn-demo-0001") { "kunci-${++urutanKunci}" }

    @Test
    fun `periksa isian menolak alasan pendek dan catatan terlalu panjang`() {
        assertEquals(GalatPembatalan.ALASAN_PENDEK, periksaPembatalan("  ab ", ""))
        assertEquals(GalatPembatalan.ALASAN_PANJANG, periksaPembatalan("a".repeat(501), ""))
        assertEquals(GalatPembatalan.CATATAN_PANJANG, periksaPembatalan("Batal acara", "x".repeat(501)))
        assertNull(periksaPembatalan("Batal acara", ""))
    }

    @Test
    fun `alasan kosong tidak membuka konfirmasi dan tidak mengirim`() {
        val repo = RepoPencatat(FakePembatalanPesananRepository(PembacaContoh()))
        val m = model(repo)
        m.mintaAjukan()
        assertEquals(GalatPembatalan.ALASAN_PENDEK, m.keadaan.value.galat)
        assertNull(m.keadaan.value.konfirmasi)
        m.konfirmasi()
        assertTrue(repo.ajukan.isEmpty())
    }

    @Test
    fun `mengajukan mengirim isian rapi lalu menampilkan langkah menunggu Owner`() {
        val repo = RepoPencatat(FakePembatalanPesananRepository(PembacaContoh()))
        val m = model(repo)
        m.ubahAlasan("  Pelanggan membatalkan acara  ")
        m.ubahBiaya(150_000)
        m.ubahCatatan("   ")
        assertTrue(m.keadaan.value.adaIsian)
        m.mintaAjukan()
        assertEquals(KonfirmasiPembatalan.AJUKAN, m.keadaan.value.konfirmasi)
        m.konfirmasi()

        val kirim = repo.ajukan.single()
        assertEquals("Pelanggan membatalkan acara", kirim.alasan)
        assertEquals(150_000L, kirim.biayaKeluarRp)
        assertNull(kirim.catatanBiaya)
        assertEquals(5, kirim.versiData)
        val k = m.keadaan.value
        assertEquals(LangkahPembatalan.MENUNGGU_PERSETUJUAN, k.data?.langkah)
        assertEquals(PesanPembatalan.Diajukan, k.pesan)
        assertFalse(k.adaIsian)
    }

    @Test
    fun `jaringan putus memakai ulang kunci yang sama saat dicoba lagi`() {
        val repo = RepoPencatat(FakePembatalanPesananRepository(PembacaContoh()))
        val m = model(repo)
        m.ubahAlasan("Pelanggan membatalkan acara")
        repo.jaringanPutus = true
        m.mintaAjukan()
        m.konfirmasi()
        assertEquals(PesanPembatalan.Gagal(null), m.keadaan.value.pesan)
        assertEquals("Pelanggan membatalkan acara", m.keadaan.value.alasan)

        repo.jaringanPutus = false
        m.mintaAjukan()
        m.konfirmasi()
        assertEquals(repo.ajukan[0].kunciIdempotensi, repo.ajukan[1].kunciIdempotensi)
    }

    @Test
    fun `menjalankan yang disetujui menandai pesanan dibatalkan`() {
        val repo = FakePembatalanPesananRepository(PembacaContoh(), mapOf("pratinjauPembatalan" to "disetujui"))
        val m = model(repo)
        assertEquals(LangkahPembatalan.JALANKAN, m.keadaan.value.data?.langkah)
        m.mintaJalankan()
        m.konfirmasi()
        assertEquals(PesanPembatalan.Dibatalkan, m.keadaan.value.pesan)
    }

    @Test
    fun `galat server menutup konfirmasi dan meneruskan pesannya`() {
        val repo = FakePembatalanPesananRepository(PembacaContoh(), mapOf("ajukanPembatalan" to "sudah-diajukan"))
        val m = model(repo)
        m.ubahAlasan("Pelanggan membatalkan acara")
        m.mintaAjukan()
        m.konfirmasi()
        val k = m.keadaan.value
        assertNull(k.konfirmasi)
        assertFalse(k.mengirim)
        assertTrue(k.pesan is PesanPembatalan.Gagal)
    }
}
