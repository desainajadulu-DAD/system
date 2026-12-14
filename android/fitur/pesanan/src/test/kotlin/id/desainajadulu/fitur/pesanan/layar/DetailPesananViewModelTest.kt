package id.desainajadulu.fitur.pesanan.layar

import id.desainajadulu.core.data.HasilData
import id.desainajadulu.core.data.contoh.PembacaContoh
import id.desainajadulu.core.data.pesanan.FakePesananRepository
import id.desainajadulu.core.data.pesanan.PermintaanTindakanPesanan
import id.desainajadulu.core.data.pesanan.PesananRepository
import id.desainajadulu.core.data.pesanan.ResponsPesanan
import java.time.LocalDate
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.test.UnconfinedTestDispatcher
import kotlinx.coroutines.test.resetMain
import kotlinx.coroutines.test.setMain
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotEquals
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test

@OptIn(ExperimentalCoroutinesApi::class)
class DetailPesananViewModelTest {
    @Before
    fun siapkan() = Dispatchers.setMain(UnconfinedTestDispatcher())

    @After
    fun bersihkan() = Dispatchers.resetMain()

    private fun fake(peran: String? = "ADMIN", skenario: Map<String, String> = emptyMap()) = FakePesananRepository(
        PembacaContoh(),
        peran,
        skenario,
        hariIni = { LocalDate.parse("2026-12-14") },
        sekarang = { "2026-12-14T12:00:00+07:00" }
    )

    /** Repositori yang mencatat setiap permintaan tindakan dan bisa dibuat gagal jaringan (status 0). */
    private class RepoPencatat(private val asli: PesananRepository) : PesananRepository by asli {
        val permintaan = mutableListOf<PermintaanTindakanPesanan>()
        var jaringanPutus = false
        var jumlahDetail = 0

        override suspend fun detail(id: String): HasilData<ResponsPesanan> {
            jumlahDetail++
            return asli.detail(id)
        }

        override suspend fun tindakan(id: String, permintaan: PermintaanTindakanPesanan): HasilData<ResponsPesanan> {
            this.permintaan += permintaan
            return if (jaringanPutus) HasilData.Galat(0, "JARINGAN", null) else asli.tindakan(id, permintaan)
        }
    }

    private var urutanKunci = 0
    private fun model(repo: PesananRepository, id: String = "psn-demo-0003") =
        DetailPesananViewModel(repo, id) { "kunci-${++urutanKunci}" }

    @Test
    fun `memuat detail beserta tindakan dari server`() {
        val m = model(fake())
        val p = m.keadaan.value.pesanan!!
        assertEquals("PSN-DEMO-0003", p.nomor)
        assertEquals(listOf("LULUS_QC", "PERLU_PERBAIKAN", "AJUKAN_PEMBATALAN"), p.tindakan.map { it.kode })
    }

    @Test
    fun `tindakan berhasil memperbarui pesanan dan memberi pesan`() {
        val m = model(fake())
        val lulus = m.keadaan.value.pesanan!!.tindakan.first { it.kode == "LULUS_QC" }
        m.jalankan(lulus)
        val p = m.keadaan.value.pesanan!!
        assertEquals("MENUNGGU_PELUNASAN", p.pekerjaan.first { it.id == lulus.pekerjaanId }.status)
        assertEquals(PesanDetail.TindakanTersimpan, m.keadaan.value.pesan)
        assertNull(m.keadaan.value.tindakanBerjalan)
        m.pesanDitampilkan()
        assertNull(m.keadaan.value.pesan)
    }

    @Test
    fun `jaringan putus - coba lagi memakai kunci idempotensi yang sama`() {
        val repo = RepoPencatat(fake())
        val m = model(repo)
        val lulus = m.keadaan.value.pesanan!!.tindakan.first { it.kode == "LULUS_QC" }
        repo.jaringanPutus = true
        m.jalankan(lulus)
        assertEquals(PesanDetail.Gagal(null), m.keadaan.value.pesan)

        repo.jaringanPutus = false
        m.jalankan(lulus)
        assertEquals(2, repo.permintaan.size)
        assertEquals(repo.permintaan[0].kunciIdempotensi, repo.permintaan[1].kunciIdempotensi)
        assertEquals(PesanDetail.TindakanTersimpan, m.keadaan.value.pesan)
    }

    @Test
    fun `konflik versi - pesan server tampil, data dimuat ulang, kunci baru untuk percobaan berikutnya`() {
        val repo = RepoPencatat(fake(skenario = mapOf("tindakanPesanan" to "sudah-diubah")))
        val m = model(repo)
        val lulus = m.keadaan.value.pesanan!!.tindakan.first { it.kode == "LULUS_QC" }
        m.jalankan(lulus)
        val pesan = m.keadaan.value.pesan as PesanDetail.Gagal
        assertTrue(pesan.pesan!!.contains("sudah diubah"))
        assertEquals(2, repo.jumlahDetail)

        m.jalankan(lulus)
        assertNotEquals(repo.permintaan[0].kunciIdempotensi, repo.permintaan[1].kunciIdempotensi)
    }

    @Test
    fun `tindakan yang tidak boleh tidak dikirim ke server`() {
        val repo = RepoPencatat(fake())
        val m = model(repo, "psn-demo-0005")
        val mulai = m.keadaan.value.pesanan!!.tindakan.first { it.kode == "MULAI_DESAIN" }
        m.jalankan(mulai)
        assertTrue(repo.permintaan.isEmpty())
    }

    @Test
    fun `alasan dikirim apa adanya tanpa spasi tepi`() {
        val repo = RepoPencatat(fake())
        val m = model(repo)
        val perbaikan = m.keadaan.value.pesanan!!.tindakan.first { it.kode == "PERLU_PERBAIKAN" }
        m.jalankan(perbaikan, "  Warna pudar di sisi kiri  ")
        assertEquals("Warna pudar di sisi kiri", repo.permintaan.single().alasan)
    }

    @Test
    fun `menyimpan catatan, teks kosong menghapus catatan`() {
        val m = model(fake())
        m.simpanCatatan("  Kirim sore  ")
        assertEquals("Kirim sore", m.keadaan.value.pesanan!!.catatan)
        assertEquals(PesanDetail.CatatanTersimpan, m.keadaan.value.pesan)
        m.simpanCatatan("   ")
        assertNull(m.keadaan.value.pesanan!!.catatan)
    }

    @Test
    fun `pesanan tidak ditemukan`() {
        val m = model(fake(), "psn-tidak-ada")
        assertNull(m.keadaan.value.pesanan)
        assertEquals("TIDAK_DITEMUKAN", m.keadaan.value.kodeGalatMuat)
    }
}
