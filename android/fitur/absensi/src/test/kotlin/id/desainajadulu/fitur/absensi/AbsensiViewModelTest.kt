package id.desainajadulu.fitur.absensi

import id.desainajadulu.core.data.absensi.FakeAbsensiRepository
import id.desainajadulu.core.data.absensi.JenisAbsen
import id.desainajadulu.core.data.absensi.LokasiPerangkat
import id.desainajadulu.fitur.absensi.lokasi.HasilLokasi
import id.desainajadulu.fitur.absensi.lokasi.PengambilLokasi
import java.time.OffsetDateTime
import java.time.YearMonth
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

@OptIn(ExperimentalCoroutinesApi::class)
class AbsensiViewModelTest {
    @Before
    fun siapkan() = Dispatchers.setMain(UnconfinedTestDispatcher())

    @After
    fun bersihkan() = Dispatchers.resetMain()

    private val jam = OffsetDateTime.parse("2026-12-15T08:12:30+07:00")
    private val diToko = LokasiPerangkat(lintang = 3.3285, bujur = 99.1625, akurasiMeter = 15.0)
    private var hasilLokasi: HasilLokasi = HasilLokasi.Berhasil(diToko)
    private var jumlahAmbilLokasi = 0
    private val lokasi = PengambilLokasi {
        jumlahAmbilLokasi++
        hasilLokasi
    }
    private var nomorKunci = 0

    private fun model(skenario: Map<String, String> = emptyMap()) = AbsensiViewModel(
        FakeAbsensiRepository(skenario = skenario, sekarang = { jam }),
        lokasi
    ) { "kunci-${++nomorKunci}" }

    private fun AbsensiViewModel.setujui() {
        ubahCentangPrivasi(true)
        setujuiPrivasi()
    }

    @Test
    fun `privasi wajib dicentang lalu disetujui sebelum absen`() {
        val m = model()
        assertFalse(m.keadaan.value.absensi!!.privasi.disetujui)
        m.setujuiPrivasi()
        assertNull(m.keadaan.value.pesan)
        m.setujui()
        assertTrue(m.keadaan.value.absensi!!.privasi.disetujui)
        assertTrue(m.keadaan.value.pesan!!.berhasil)
    }

    @Test
    fun `absen masuk perlu swafoto, mengambil lokasi sekali, lalu mencatat terlambat`() {
        val m = model()
        m.setujui()
        assertEquals(TeksAbsensi.Sumber(R.string.abs_alasan_swafoto), m.alasanTidakBisaAbsen())
        m.absen()
        assertEquals(0, jumlahAmbilLokasi)
        m.terimaSwafoto(ByteArray(2_000) { 7 })
        assertNull(m.alasanTidakBisaAbsen())
        m.absen()
        val k = m.keadaan.value
        assertEquals(1, jumlahAmbilLokasi)
        assertEquals(12, k.absensi!!.masuk!!.terlambatMenit)
        assertNull(k.swafoto)
        assertNull(k.proses)
        assertEquals(TeksAbsensi.Sumber(R.string.abs_berhasil_masuk), k.pesan!!.teks)
        assertEquals(JenisAbsen.PULANG, k.absensi.absenBerikutnya)
    }

    @Test
    fun `lokasi mati, palsu, atau kurang akurat ditolak di HP tanpa mengirim`() {
        val m = model()
        m.setujui()
        m.terimaSwafoto(ByteArray(2_000))
        hasilLokasi = HasilLokasi.TidakAktif
        m.absen()
        assertEquals(TeksAbsensi.Sumber(R.string.abs_lokasi_mati), m.keadaan.value.galatAbsen)
        hasilLokasi = HasilLokasi.Palsu
        m.absen()
        assertEquals(TeksAbsensi.Sumber(R.string.abs_lokasi_gagal), m.keadaan.value.galatAbsen)
        hasilLokasi = HasilLokasi.Berhasil(diToko.copy(akurasiMeter = 350.4))
        m.absen()
        assertEquals(TeksAbsensi.Sumber(R.string.abs_lokasi_kurang_akurat, 350), m.keadaan.value.galatAbsen)
        assertNull(m.keadaan.value.absensi!!.masuk)
        assertNotNull("swafoto tetap disimpan untuk dicoba lagi", m.keadaan.value.swafoto)
    }

    @Test
    fun `penolakan server di luar area tampil sebagai peringatan`() {
        val m = model(mapOf("absen" to "di-luar-area"))
        m.setujui()
        m.terimaSwafoto(ByteArray(2_000))
        m.absen()
        val galat = m.keadaan.value.galatAbsen
        assertTrue(galat is TeksAbsensi.Server && galat.teks.contains("area", ignoreCase = true))
        assertNull(m.keadaan.value.absensi!!.masuk)
    }

    @Test
    fun `izin lokasi ditolak menampilkan alasan`() {
        val m = model()
        m.izinLokasiDitolak()
        assertEquals(TeksAbsensi.Sumber(R.string.abs_lokasi_izin), m.keadaan.value.galatAbsen)
    }

    @Test
    fun `hari libur tidak bisa absen dengan alasan dari server`() {
        val m = model(mapOf("hariIniAbsensi" to "libur"))
        val alasan = m.alasanTidakBisaAbsen()
        assertTrue(alasan is TeksAbsensi.Server)
    }

    @Test
    fun `absen masuk di proyek memilih SPK dan pulang memakai SPK yang sama`() {
        val m = model()
        m.setujui()
        val spk = m.keadaan.value.absensi!!.spkProyek.first()
        m.pilihSpk(spk.id)
        m.terimaSwafoto(ByteArray(2_000))
        m.absen()
        assertEquals(spk.nomor, m.keadaan.value.absensi!!.masuk!!.lokasi.spkNomor)
        assertEquals(spk.id, m.keadaan.value.spkId)
    }

    @Test
    fun `riwayat bulan berjalan tidak bisa maju dan bulan lain kosong`() {
        val m = RiwayatAbsensiViewModel(FakeAbsensiRepository(sekarang = { jam })) { YearMonth.of(2026, 12) }
        val awal = m.keadaan.value
        assertEquals(YearMonth.of(2026, 12), awal.bulan)
        assertTrue(awal.riwayat!!.hari.isNotEmpty())
        m.berikutnya()
        assertEquals(YearMonth.of(2026, 12), m.keadaan.value.bulan)
        m.sebelumnya()
        assertEquals(YearMonth.of(2026, 11), m.keadaan.value.bulan)
        assertTrue(m.keadaan.value.riwayat!!.hari.isEmpty())
        m.berikutnya()
        assertEquals(YearMonth.of(2026, 12), m.keadaan.value.bulan)
    }
}
