package id.desainajadulu.fitur.kasir.layar

import id.desainajadulu.core.data.HasilData
import id.desainajadulu.core.data.kasir.FakeKasirRepository
import id.desainajadulu.core.data.kasir.KasirRepository
import id.desainajadulu.core.data.kasir.OrangKasir
import id.desainajadulu.core.data.kasir.PermintaanTahapAntrean
import id.desainajadulu.core.data.kasir.PesananAntrean
import id.desainajadulu.core.data.kasir.ResponsAntreanKasir
import id.desainajadulu.core.data.kasir.ResponsTahapAntrean
import id.desainajadulu.fitur.kasir.model.AksiAntrean
import id.desainajadulu.fitur.kasir.model.AturanAntrean
import id.desainajadulu.fitur.kasir.model.SaringanAntrean
import id.desainajadulu.fitur.kasir.model.TahapAntrean
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.test.UnconfinedTestDispatcher
import kotlinx.coroutines.test.resetMain
import kotlinx.coroutines.test.setMain
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test

private val STAF = OrangKasir("usr-9", "Rina")
private const val PADA_UJI = "2026-12-14T10:00:00+07:00"

/** Server palsu: data awal dari contoh kontrak, lalu tahap diubah dengan aturan yang sama seperti server. */
private class AntreanServerPalsu(private val dasar: KasirRepository = FakeKasirRepository()) :
    KasirRepository by dasar {
    override val sumberResmi = true
    var daftar: List<PesananAntrean>? = null
    val cari = mutableListOf<String?>()
    val permintaan = mutableListOf<PermintaanTahapAntrean>()
    var galatBerikut: HasilData.Galat? = null

    override suspend fun antrean(cari: String?): HasilData<ResponsAntreanKasir> {
        this.cari += cari
        val semua = daftar ?: (dasar.antrean() as HasilData.Berhasil).data.pesanan.also { daftar = it }
        return HasilData.Berhasil(ResponsAntreanKasir(semua.filter { AturanAntrean.cocok(it, cari.orEmpty()) }))
    }

    override suspend fun ubahTahap(nomor: String, permintaan: PermintaanTahapAntrean): HasilData<ResponsTahapAntrean> {
        this.permintaan += permintaan
        val galat = galatBerikut.also { galatBerikut = null }
        val lama = checkNotNull(daftar).first { it.nomor == nomor }
        return when {
            galat != null -> galat
            lama.versi != permintaan.versi -> HasilData.Galat(409, KODE_PESANAN_BERUBAH, "Sudah berubah")
            else -> {
                val aksi = checkNotNull(AksiAntrean.dariKode(permintaan.aksi))
                val baru = checkNotNull(AturanAntrean.terapkan(lama, aksi, permintaan.alasan, STAF, PADA_UJI))
                daftar = checkNotNull(daftar).map { if (it.nomor == nomor) baru else it }
                HasilData.Berhasil(ResponsTahapAntrean(baru))
            }
        }
    }
}

@OptIn(ExperimentalCoroutinesApi::class)
class AntreanViewModelTest {
    @Before
    fun pasang() = Dispatchers.setMain(UnconfinedTestDispatcher())

    @After
    fun lepas() = Dispatchers.resetMain()

    private var urutanId = 0

    private fun model(repositori: KasirRepository) = AntreanViewModel(
        repositori = repositori,
        pelaku = STAF,
        jedaCariMs = 0,
        jam = { 1_765_681_200_000 },
        buatId = { "kunci-${++urutanId}" }
    ).also { it.muat() }

    private fun AntreanViewModel.cari(nomorAmbil: String) = keadaan.value.pesanan.first { it.nomorAmbil == nomorAmbil }

    @Test
    fun `data contoh dimuat urut dari yang siap diambil`() {
        val m = model(FakeKasirRepository())
        val k = m.keadaan.value
        assertEquals(false, k.memuat)
        assertEquals(false, k.tersambungServer)
        assertEquals(listOf("7", "8", "9", "10", "11", "13"), k.pesanan.map { it.nomorAmbil })
        assertEquals(3, k.jumlah(SaringanAntrean.DIKERJAKAN))
        m.pilihSaringan(SaringanAntrean.MENUNGGU_VERIFIKASI)
        assertEquals(listOf("13"), m.keadaan.value.tampil.map { it.nomorAmbil })
        assertTrue(m.cari("13").aksi.isEmpty())
    }

    @Test
    fun `mulai di data contoh memindahkan pesanan ke dikerjakan`() {
        val m = model(FakeKasirRepository())
        m.tekan(m.cari("11"), AksiAntrean.MULAI)
        val p = m.cari("11")
        assertEquals(TahapAntrean.DIKERJAKAN.name, p.tahap)
        assertEquals(STAF, p.riwayat.last().oleh)
        assertEquals(AksiAntrean.MULAI.name, m.keadaan.value.pesan?.kode)
        assertNull(m.keadaan.value.memproses)
    }

    @Test
    fun `perbaikan membuka lembar alasan dulu`() {
        val m = model(FakeKasirRepository())
        m.tekan(m.cari("9"), AksiAntrean.PERLU_PERBAIKAN)
        assertNotNull(m.keadaan.value.perbaikan)
        assertEquals(TahapAntrean.DIPERIKSA.name, m.cari("9").tahap)
        m.simpanPerbaikan("Hasil cetak miring")
        assertNull(m.keadaan.value.perbaikan)
        assertEquals(TahapAntrean.PERBAIKAN.name, m.cari("9").tahap)
        assertEquals("Hasil cetak miring", m.cari("9").alasanPerbaikan)
    }

    @Test
    fun `serah terima butuh konfirmasi lalu hilang dari antrean`() {
        val m = model(FakeKasirRepository())
        m.tekan(m.cari("7"), AksiAntrean.SERAHKAN)
        assertEquals("7", m.keadaan.value.serahkan?.nomorAmbil)
        assertEquals(TahapAntrean.SIAP_DIAMBIL.name, m.cari("7").tahap)
        m.tutupLembar()
        assertNull(m.keadaan.value.serahkan)

        m.tekan(m.cari("7"), AksiAntrean.SERAHKAN)
        m.konfirmasiSerahkan()
        assertTrue(m.keadaan.value.pesanan.none { it.nomorAmbil == "7" })
        // Perubahan contoh bertahan saat dimuat ulang.
        m.muat()
        assertTrue(m.keadaan.value.pesanan.none { it.nomorAmbil == "7" })
    }

    @Test
    fun `cari nomor ambil di data contoh`() {
        val m = model(FakeKasirRepository())
        m.ubahKataCari("10")
        assertEquals(listOf("10"), m.keadaan.value.pesanan.map { it.nomorAmbil })
        m.ubahKataCari("")
        assertEquals(6, m.keadaan.value.pesanan.size)
    }

    @Test
    fun `server menerima versi yang dilihat staf dan kunci idempotensi`() {
        val server = AntreanServerPalsu()
        val m = model(server)
        assertTrue(m.keadaan.value.tersambungServer)
        m.ubahKataCari("Andi")
        assertEquals(listOf(null, "Andi"), server.cari)

        m.ubahKataCari("")
        m.tekan(m.cari("10"), AksiAntrean.SELESAI_DIKERJAKAN)
        val kirim = server.permintaan.single()
        assertEquals(2, kirim.versi)
        assertEquals("SELESAI_DIKERJAKAN", kirim.aksi)
        assertNull(kirim.alasan)
        assertEquals(TahapAntrean.DIPERIKSA.name, m.cari("10").tahap)
        assertEquals(3, m.cari("10").versi)
    }

    @Test
    fun `kirim ulang setelah gagal jaringan memakai kunci yang sama`() {
        val server = AntreanServerPalsu()
        val m = model(server)
        server.galatBerikut = HasilData.Galat(0, "JARINGAN", null)
        m.tekan(m.cari("11"), AksiAntrean.MULAI)
        assertEquals("JARINGAN", m.keadaan.value.pesan?.kode)
        assertEquals(TahapAntrean.ANTRE.name, m.cari("11").tahap)

        m.tekan(m.cari("11"), AksiAntrean.MULAI)
        assertEquals(2, server.permintaan.size)
        assertEquals(server.permintaan[0].kunciIdempotensi, server.permintaan[1].kunciIdempotensi)
        assertEquals(TahapAntrean.DIKERJAKAN.name, m.cari("11").tahap)
    }

    @Test
    fun `pesanan diubah orang lain memuat ulang antrean`() {
        val server = AntreanServerPalsu()
        val m = model(server)
        val lama = m.cari("11")
        // Staf lain sudah memulai pesanan ini.
        server.daftar =
            server.daftar?.map { if (it.nomorAmbil == "11") it.copy(versi = 2, tahap = "DIKERJAKAN") else it }
        m.tekan(lama, AksiAntrean.MULAI)
        assertEquals(KODE_PESANAN_BERUBAH, m.keadaan.value.pesan?.kode)
        assertEquals(TahapAntrean.DIKERJAKAN.name, m.cari("11").tahap)
        assertEquals(2, server.cari.size)
    }
}
