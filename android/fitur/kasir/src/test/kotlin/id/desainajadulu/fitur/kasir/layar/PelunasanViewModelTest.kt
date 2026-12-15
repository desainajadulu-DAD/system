package id.desainajadulu.fitur.kasir.layar

import id.desainajadulu.core.data.HasilData
import id.desainajadulu.core.data.kasir.FakePelunasanKasirRepository
import id.desainajadulu.core.data.kasir.PelunasanKasirRepository
import id.desainajadulu.core.data.kasir.PermintaanBayarPelunasan
import id.desainajadulu.core.data.kasir.ResponsBayarPelunasan
import id.desainajadulu.core.data.kasir.ResponsTagihanPelunasan
import id.desainajadulu.fitur.kasir.model.MasalahPelunasan
import id.desainajadulu.fitur.kasir.model.MetodeBayar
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

/** Server palsu: jawaban dari contoh kontrak; permintaan dicatat dan galat bisa disisipkan sekali. */
private class PelunasanServerPalsu(private val dasar: PelunasanKasirRepository = FakePelunasanKasirRepository()) :
    PelunasanKasirRepository by dasar {
    override val sumberResmi = true
    val bayar = mutableListOf<PermintaanBayarPelunasan>()
    var galatBerikut: HasilData.Galat? = null
    var muatTagihan = 0

    override suspend fun tagihan(pesananId: String): HasilData<ResponsTagihanPelunasan> {
        muatTagihan++
        return dasar.tagihan(pesananId)
    }

    override suspend fun bayar(
        pesananId: String,
        permintaan: PermintaanBayarPelunasan
    ): HasilData<ResponsBayarPelunasan> {
        bayar += permintaan
        galatBerikut?.let {
            galatBerikut = null
            return it
        }
        return dasar.bayar(pesananId, permintaan)
    }
}

@OptIn(ExperimentalCoroutinesApi::class)
class PelunasanViewModelTest {
    @Before
    fun siapkan() = Dispatchers.setMain(UnconfinedTestDispatcher())

    @After
    fun bersihkan() = Dispatchers.resetMain()

    private var urutanId = 0
    private fun model(server: PelunasanKasirRepository = PelunasanServerPalsu(), sesiId: String? = "ksr-1") =
        PelunasanViewModel(server, sesiId) { "kunci-${++urutanId}" }

    private fun PelunasanViewModel.bukaTagihanPertama() {
        ubahKataCari("PSN")
        cari()
        pilih(keadaan.value.hasil!!.isi.first())
    }

    @Test
    fun `cari butuh minimal dua huruf lalu menampilkan hasil`() {
        val m = model()
        m.ubahKataCari("P")
        m.cari()
        assertNull(m.keadaan.value.hasil)
        m.ubahKataCari("PSN")
        m.cari()
        val hasil = m.keadaan.value.hasil!!
        assertFalse(hasil.memuat)
        assertEquals(listOf("PSN-2026-0042", "PSN-2026-0038"), hasil.isi.map { it.nomor })
    }

    @Test
    fun `pilih pesanan memuat tagihan dan mengisi nominal dengan sisa`() {
        val m = model()
        m.bukaTagihanPertama()
        val k = m.keadaan.value
        assertEquals(1_500_000L, k.tagihan!!.ringkasan.sisaRp)
        assertEquals(1_500_000L, k.nominalRp)
        assertFalse(k.adaPerubahan)
        assertEquals(MasalahPelunasan.DITERIMA_KOSONG, k.masalah)
        assertFalse(k.bisaKirim)
    }

    @Test
    fun `tunai pas bisa dikirim dengan kembalian dan kunci idempotensi dipakai ulang saat mengulang`() {
        val server = PelunasanServerPalsu()
        val m = model(server)
        m.bukaTagihanPertama()
        m.ubahDiterima(2_000_000)
        assertEquals(500_000L, m.keadaan.value.kembalianRp)
        assertTrue(m.keadaan.value.adaPerubahan)
        server.galatBerikut = HasilData.Galat(0, "JARINGAN", null)
        m.kirim()
        assertEquals("JARINGAN", m.keadaan.value.galatKirim?.kode)
        assertNull(m.keadaan.value.hasilBayar)
        m.galatDitampilkan()
        m.kirim()
        assertEquals(2, server.bayar.size)
        assertEquals(server.bayar[0].kunciIdempotensi, server.bayar[1].kunciIdempotensi)
        assertEquals(PermintaanBayarPelunasan("kunci-1", "ksr-1", "TUNAI", 1_500_000, 2_000_000), server.bayar[1])
        val k = m.keadaan.value
        assertEquals("MENUNGGU_VERIFIKASI", k.hasilBayar!!.status)
        assertEquals("SIAP_DISERAHKAN", k.tagihan!!.pesanan.status)
        assertFalse(k.adaPerubahan)
    }

    @Test
    fun `isian berbeda memakai kunci baru dan QRIS tidak mengirim uang diterima`() {
        val server = PelunasanServerPalsu()
        val m = model(server)
        m.bukaTagihanPertama()
        m.ubahDiterima(1_500_000)
        m.pilihMetode(MetodeBayar.QRIS)
        assertNull(m.keadaan.value.diterimaRp)
        assertNull(m.keadaan.value.kembalianRp)
        assertTrue(m.keadaan.value.bisaKirim)
        server.galatBerikut =
            HasilData.Galat(409, "PESANAN_TIDAK_MENERIMA_PEMBAYARAN", "Tagihan pesanan ini sudah lunas.")
        m.kirim()
        // Setelah galat, tagihan dimuat ulang dari server: sekali saat dipilih, sekali sesudah galat.
        assertEquals(2, server.muatTagihan)
        m.ubahNominal(1_000_000)
        m.kirim()
        assertEquals(listOf(null, null), server.bayar.map { it.diterimaRp })
        assertNotEquals(server.bayar[0].kunciIdempotensi, server.bayar[1].kunciIdempotensi)
        assertEquals("QRIS", server.bayar[1].metode)
    }

    @Test
    fun `tanpa sesi kasir tagihan tetap terlihat tetapi tidak bisa dikirim`() {
        val server = PelunasanServerPalsu()
        val m = model(server, sesiId = null)
        m.bukaTagihanPertama()
        m.ubahDiterima(1_500_000)
        assertEquals(MasalahPelunasan.KASIR_BELUM_DIBUKA, m.keadaan.value.masalah)
        m.kirim()
        assertTrue(server.bayar.isEmpty())
    }

    @Test
    fun `tagihan lunas tidak menerima pembayaran dan nominal tidak diisi`() {
        val m = model(FakePelunasanKasirRepository(skenario = mapOf("tagihanPelunasanKasir" to "lunas")))
        m.bukaTagihanPertama()
        val k = m.keadaan.value
        assertFalse(k.tagihan!!.bolehBayar)
        assertNull(k.nominalRp)
        assertEquals(MasalahPelunasan.TIDAK_MENERIMA, k.masalah)
        assertFalse(k.adaPerubahan)
    }

    @Test
    fun `galat tagihan ditampilkan dan bisa dimuat ulang`() {
        val m = model(FakePelunasanKasirRepository(skenario = mapOf("tagihanPelunasanKasir" to "tidak-ditemukan")))
        m.bukaTagihanPertama()
        assertEquals(404, m.keadaan.value.galatTagihan?.status)
        assertNull(m.keadaan.value.tagihan)
    }

    @Test
    fun `kembali bertahap dari hasil ke cari lalu keluar layar`() {
        val m = model()
        m.bukaTagihanPertama()
        m.ubahDiterima(1_500_000)
        m.kirim()
        assertTrue(m.kembali())
        assertNull(m.keadaan.value.hasilBayar)
        assertNull(m.keadaan.value.dipilih)
        assertFalse(m.keadaan.value.hasil!!.memuat)
        assertFalse(m.kembali())
        m.pilih(m.keadaan.value.hasil!!.isi.first())
        assertTrue(m.kembali())
        assertNull(m.keadaan.value.dipilih)
    }
}
