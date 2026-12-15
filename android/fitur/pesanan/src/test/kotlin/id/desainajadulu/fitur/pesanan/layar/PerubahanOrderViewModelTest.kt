package id.desainajadulu.fitur.pesanan.layar

import id.desainajadulu.core.data.HasilData
import id.desainajadulu.core.data.contoh.PembacaContoh
import id.desainajadulu.core.data.pesanan.FakePerubahanOrderRepository
import id.desainajadulu.core.data.pesanan.PermintaanCatatPerubahan
import id.desainajadulu.core.data.pesanan.PermintaanTindakanPerubahan
import id.desainajadulu.core.data.pesanan.PerubahanOrderRepository
import id.desainajadulu.core.data.pesanan.ResponsPerubahanOrder
import id.desainajadulu.core.data.pesanan.StatusPerubahan
import id.desainajadulu.core.data.pesanan.TindakanPerubahan
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.test.UnconfinedTestDispatcher
import kotlinx.coroutines.test.resetMain
import kotlinx.coroutines.test.setMain
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotEquals
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test

@OptIn(ExperimentalCoroutinesApi::class)
class PerubahanOrderViewModelTest {
    @Before
    fun siapkan() = Dispatchers.setMain(UnconfinedTestDispatcher())

    @After
    fun bersihkan() = Dispatchers.resetMain()

    /** Repositori yang mencatat kiriman dan bisa dibuat gagal jaringan (status 0) atau bentrok (409). */
    private class RepoPencatat(private val asli: PerubahanOrderRepository) : PerubahanOrderRepository by asli {
        val catat = mutableListOf<PermintaanCatatPerubahan>()
        val tindakan = mutableListOf<PermintaanTindakanPerubahan>()
        var jumlahBaca = 0
        var galatStatus: Int? = null

        override suspend fun baca(id: String): HasilData<ResponsPerubahanOrder> {
            jumlahBaca++
            return asli.baca(id)
        }

        override suspend fun catat(id: String, permintaan: PermintaanCatatPerubahan): HasilData<ResponsPerubahanOrder> {
            catat += permintaan
            return galat() ?: asli.catat(id, permintaan)
        }

        override suspend fun tindakan(
            id: String,
            permintaan: PermintaanTindakanPerubahan
        ): HasilData<ResponsPerubahanOrder> {
            tindakan += permintaan
            return galat() ?: asli.tindakan(id, permintaan)
        }

        private fun galat(): HasilData.Galat? = galatStatus?.let { HasilData.Galat(it, "GALAT", "Gagal uji") }
    }

    private var urutanKunci = 0
    private fun repo() = RepoPencatat(FakePerubahanOrderRepository(PembacaContoh()))
    private fun model(r: PerubahanOrderRepository) = PerubahanOrderViewModel(r, ID) { "kunci-${++urutanKunci}" }

    @Test
    fun `periksa isian menolak permintaan pendek atau panjang dan dampak kosong`() {
        assertEquals(GalatIsian.PENDEK, periksaPermintaanPerubahan("  ab "))
        assertEquals(GalatIsian.PANJANG, periksaPermintaanPerubahan("a".repeat(AturanPerubahan.PERMINTAAN_MAKS + 1)))
        assertNull(periksaPermintaanPerubahan("Ganti warna jadi biru"))
        val galat = periksaDampak(" ", "Mundur 2 hari", "x".repeat(AturanPerubahan.DAMPAK_MAKS + 1))
        assertEquals(mapOf(KolomDampak.BAHAN to GalatIsian.KOSONG, KolomDampak.PEKERJAAN to GalatIsian.PANJANG), galat)
        assertTrue(periksaDampak("Sama", "Tetap", "Belum mulai").isEmpty())
    }

    @Test
    fun `memuat contoh menampilkan perubahan yang sedang berjalan`() {
        val m = model(repo())
        val k = m.keadaan.value
        assertFalse(k.memuat)
        assertEquals(StatusPerubahan.DISETUJUI_PELANGGAN, k.data?.aktif?.status)
        assertFalse(k.adaIsian)
    }

    @Test
    fun `permintaan pendek tidak dikirim, permintaan sah dikirim rapi dengan versi pesanan`() {
        val r = repo()
        val m = model(r)
        m.ubahPermintaan(" ab ")
        m.catat()
        assertEquals(GalatIsian.PENDEK, m.keadaan.value.galatPermintaan)
        assertTrue(r.catat.isEmpty())

        m.ubahPermintaan("  Ganti warna jadi biru  ")
        assertNull(m.keadaan.value.galatPermintaan)
        assertTrue(m.keadaan.value.adaIsian)
        m.catat()
        val kirim = r.catat.single()
        assertEquals("Ganti warna jadi biru", kirim.permintaan)
        assertEquals(m.keadaan.value.data?.pesanan?.versiData, kirim.versiData)
        assertEquals(PesanPerubahan.Berhasil(PerubahanOrderViewModel.JENIS_CATAT), m.keadaan.value.pesan)
        assertFalse(m.keadaan.value.adaIsian)
    }

    @Test
    fun `penilaian dampak wajib lengkap lalu dikirim sebagai NILAI_DAMPAK`() {
        val r = repo()
        val m = model(r)
        m.simpanPenilaian()
        assertEquals(3, m.keadaan.value.galatDampak.size)
        assertTrue(r.tindakan.isEmpty())

        m.ubahDampak(KolomDampak.BAHAN, " Tambah 2 lembar ")
        assertEquals(2, m.keadaan.value.galatDampak.size)
        m.ubahDampak(KolomDampak.JADWAL, "Mundur 1 hari")
        m.ubahDampak(KolomDampak.PEKERJAAN, "Desain sudah 50%")
        m.simpanPenilaian()
        val kirim = r.tindakan.single()
        assertEquals(TindakanPerubahan.NILAI_DAMPAK, kirim.tindakan)
        assertEquals("Tambah 2 lembar", kirim.penilaian?.bahan)
        assertEquals("prb-demo-0001", kirim.perubahanId)
        assertNull(kirim.alasan)
    }

    @Test
    fun `batalkan butuh alasan minimal 5 huruf, lalu alasan rapi terkirim`() {
        val r = repo()
        val m = model(r)
        m.minta(TindakanPerubahan.BATALKAN)
        assertEquals(TindakanPerubahan.BATALKAN, m.keadaan.value.konfirmasi)
        m.konfirmasi("  ok ")
        assertEquals(PesanPerubahan.AlasanPendek, m.keadaan.value.pesan)
        assertTrue(r.tindakan.isEmpty())

        m.pesanDitampilkan()
        m.konfirmasi("  Pelanggan batal mengubah  ")
        val kirim = r.tindakan.single()
        assertEquals("Pelanggan batal mengubah", kirim.alasan)
        assertNull(kirim.penilaian)
        assertNull(m.keadaan.value.konfirmasi)
    }

    @Test
    fun `tindakan tanpa alasan tidak mengirim kolom alasan dan tutup konfirmasi tidak mengirim`() {
        val r = repo()
        val m = model(r)
        m.minta(TindakanPerubahan.AJUKAN_OWNER)
        m.tutupKonfirmasi()
        assertNull(m.keadaan.value.konfirmasi)
        m.konfirmasi()
        assertTrue(r.tindakan.isEmpty())

        m.minta(TindakanPerubahan.AJUKAN_OWNER)
        m.konfirmasi("diabaikan")
        val kirim = r.tindakan.single()
        assertEquals(TindakanPerubahan.AJUKAN_OWNER, kirim.tindakan)
        assertNull(kirim.alasan)
    }

    @Test
    fun `gagal jaringan memakai ulang kunci yang sama, galat server memakai kunci baru`() {
        val r = repo()
        val m = model(r)
        r.galatStatus = 0
        m.minta(TindakanPerubahan.AJUKAN_OWNER)
        m.konfirmasi()
        m.minta(TindakanPerubahan.AJUKAN_OWNER)
        m.konfirmasi()
        assertEquals(r.tindakan[0].kunciIdempotensi, r.tindakan[1].kunciIdempotensi)
        assertEquals(PesanPerubahan.Gagal("Gagal uji"), m.keadaan.value.pesan)

        r.galatStatus = 422
        m.minta(TindakanPerubahan.AJUKAN_OWNER)
        m.konfirmasi()
        m.minta(TindakanPerubahan.AJUKAN_OWNER)
        m.konfirmasi()
        assertEquals(r.tindakan[1].kunciIdempotensi, r.tindakan[2].kunciIdempotensi)
        assertNotEquals(r.tindakan[2].kunciIdempotensi, r.tindakan[3].kunciIdempotensi)
    }

    @Test
    fun `bentrok versi 409 memuat ulang data`() {
        val r = repo()
        val m = model(r)
        assertEquals(1, r.jumlahBaca)
        r.galatStatus = 409
        m.minta(TindakanPerubahan.AJUKAN_OWNER)
        m.konfirmasi()
        assertEquals(2, r.jumlahBaca)
        assertFalse(m.keadaan.value.mengirim)
    }

    private companion object {
        const val ID = "psn-demo-0001"
    }
}
