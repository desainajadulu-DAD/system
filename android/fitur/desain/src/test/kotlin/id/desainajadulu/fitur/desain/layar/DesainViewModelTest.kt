package id.desainajadulu.fitur.desain.layar

import id.desainajadulu.core.data.HasilData
import id.desainajadulu.core.data.desain.DesainRepository
import id.desainajadulu.core.data.desain.FakeDesainRepository
import id.desainajadulu.core.data.desain.KodeTindakanDesain
import id.desainajadulu.core.data.desain.StatusDesain
import id.desainajadulu.core.data.desain.StatusVersi
import id.desainajadulu.core.data.desain.TabAntreanDesain
import kotlinx.coroutines.CompletableDeferred
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.runBlocking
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

@OptIn(ExperimentalCoroutinesApi::class)
class DesainViewModelTest {
    @Before
    fun siapkan() = Dispatchers.setMain(UnconfinedTestDispatcher())

    @After
    fun bersihkan() = Dispatchers.resetMain()

    private var urutanKunci = 0
    private val buatKunci = { "kunci-${++urutanKunci}" }

    private fun fake(peran: String? = "DESAINER", skenario: Map<String, String> = emptyMap()) =
        FakeDesainRepository(peran = peran, skenario = skenario, sekarang = { "2026-12-14T12:00:00+07:00" })

    private fun berkas(n: Int = 1) = List(n) { BerkasTerpilih("draf-$it.jpg", "image/jpeg", ByteArray(8)) }

    @Test
    fun `antrean memuat lalu berhasil dengan jumlah per tab`() {
        val model = AntreanDesainViewModel(fake(), hanyaSayaAwal = true)
        val k = model.keadaan.value
        assertFalse(k.memuat)
        assertTrue(k.hanyaSaya)
        assertEquals(listOf("dsn-demo-0004-cetak", "dsn-demo-0011-cetak"), k.item.map { it.id })
        assertEquals(1, k.jumlahPerTab[TabAntreanDesain.REVISI_MASUK])
        model.pilihTab(TabAntreanDesain.CEK_SIAP_CETAK)
        assertEquals(listOf("dsn-demo-0010-cetak"), model.keadaan.value.item.map { it.id })
    }

    @Test
    fun `antrean memuat menampilkan keadaan memuat sampai jawaban datang`() {
        val jawaban = CompletableDeferred<Unit>()
        val asli = fake()
        val lambat = object : DesainRepository by asli {
            override suspend fun antrean(tab: TabAntreanDesain, hanyaSaya: Boolean, kursor: String?) =
                jawaban.await().let { asli.antrean(tab, hanyaSaya, kursor) }
        }
        val model = AntreanDesainViewModel(lambat)
        assertTrue(model.keadaan.value.memuat)
        jawaban.complete(Unit)
        assertFalse(model.keadaan.value.memuat)
    }

    @Test
    fun `antrean kosong dan galat akses`() {
        val kosong = AntreanDesainViewModel(fake(skenario = mapOf("antreanDesain" to "kosong")))
        assertTrue(kosong.keadaan.value.item.isEmpty())
        assertFalse(kosong.keadaan.value.galat)
        val galat = AntreanDesainViewModel(fake("PRODUKSI"))
        assertTrue(galat.keadaan.value.galat)
        assertEquals("Peran Anda tidak boleh membuka antrean desain.", galat.keadaan.value.pesanGalat)
    }

    @Test
    fun `rincian tidak ditemukan`() {
        val model = DetailDesainViewModel(fake(), "tidak-ada", buatKunci)
        assertTrue(model.keadaan.value.tidakDitemukan)
        assertNull(model.keadaan.value.desain)
    }

    @Test
    fun `unggah draf membuka versi lalu mengirim semua berkas`() {
        val model = DetailDesainViewModel(fake(), "dsn-demo-0004-cetak", buatKunci)
        model.unggahDraf(" Logo lebih gelap ", berkas(2))
        val d = model.keadaan.value.desain!!
        assertEquals(2, d.versiTerakhir)
        assertEquals(2, d.versi.first().berkas.size)
        assertEquals("Logo lebih gelap", d.versi.first().catatanDesainer)
        assertTrue(d.tindakan(KodeTindakanDesain.KIRIM_KE_PELANGGAN)!!.boleh)
        assertEquals(
            PesanDesain.Berhasil(id.desainajadulu.fitur.desain.R.string.dsn_unggah_berhasil, 2),
            model.keadaan.value.pesan
        )
        assertNull(model.keadaan.value.proses)
    }

    @Test
    fun `unggah yang terputus dilanjutkan ke versi yang sama`() {
        val asli = fake()
        var gagalSekali = true
        val putus = object : DesainRepository by asli {
            override suspend fun unggahBerkas(
                id: String,
                nomorVersi: Int,
                namaBerkas: String,
                isi: ByteArray,
                tipe: String
            ) = if (gagalSekali && namaBerkas == "draf-1.jpg") {
                gagalSekali = false
                HasilData.Galat(0, "JARINGAN_GAGAL", null)
            } else {
                asli.unggahBerkas(id, nomorVersi, namaBerkas, isi, tipe)
            }
        }
        val model = DetailDesainViewModel(putus, "dsn-demo-0004-cetak", buatKunci)
        model.unggahDraf("", berkas(2))
        assertEquals(1, model.keadaan.value.drafBelumLengkap?.berkas?.size)
        assertTrue(model.keadaan.value.pesan is PesanDesain.Gagal)
        model.unggahDraf("", berkas(1))
        val d = model.keadaan.value.desain!!
        assertEquals(2, d.versiTerakhir)
        assertNull(model.keadaan.value.drafBelumLengkap)
    }

    @Test
    fun `kirim ke pelanggan memindahkan desain ke menunggu persetujuan`() {
        val model = DetailDesainViewModel(fake(), "dsn-demo-0004-cetak", buatKunci)
        model.unggahDraf("", berkas())
        model.jalankan(KodeTindakanDesain.KIRIM_KE_PELANGGAN)
        val d = model.keadaan.value.desain!!
        assertEquals(StatusDesain.MENUNGGU_PERSETUJUAN, d.status)
        assertEquals(StatusVersi.MENUNGGU_PERSETUJUAN, d.versi.first().status)
        assertTrue(d.tindakan.isEmpty())
    }

    @Test
    fun `tindakan yang belum boleh tidak dikirim`() {
        val model = DetailDesainViewModel(fake(), "dsn-demo-0009-cetak", buatKunci)
        model.jalankan(KodeTindakanDesain.MULAI_REVISI)
        assertEquals(StatusDesain.REVISI_DIMINTA, model.keadaan.value.desain!!.status)
        assertNull(model.keadaan.value.pesan)
    }

    @Test
    fun `siap cetak hanya terkirim setelah semua butir dicentang`() = runBlocking {
        val model = DetailDesainViewModel(fake(), "dsn-demo-0010-cetak", buatKunci)
        var selesai = false
        model.centang("UKURAN", true)
        model.tandaiSiapCetak { selesai = true }
        assertFalse(selesai)
        listOf("RESOLUSI", "MODE_WARNA", "BATAS_POTONG").forEach { model.centang(it, true) }
        model.tandaiSiapCetak { selesai = true }
        assertTrue(selesai)
        val d = model.keadaan.value.desain!!
        assertEquals(StatusDesain.FINAL, d.status)
        assertNotNull(d.fileFinal)
    }

    @Test
    fun `peran lihat saja tidak punya tindakan`() {
        val model = DetailDesainViewModel(fake("ADMIN"), "dsn-demo-0004-cetak", buatKunci)
        assertTrue(model.keadaan.value.desain!!.tindakan.isEmpty())
    }
}
