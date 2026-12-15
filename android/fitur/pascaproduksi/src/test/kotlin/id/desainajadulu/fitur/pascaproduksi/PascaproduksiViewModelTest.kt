package id.desainajadulu.fitur.pascaproduksi

import id.desainajadulu.core.data.qc.FakeQcRepository
import id.desainajadulu.core.data.qc.HasilQc
import id.desainajadulu.core.data.qc.StatusQc
import id.desainajadulu.core.data.serahterima.CaraSerahTerima
import id.desainajadulu.core.data.serahterima.FakeSerahTerimaRepository
import id.desainajadulu.core.data.serahterima.JenisFotoSerahTerima
import id.desainajadulu.core.data.serahterima.KondisiBarang
import id.desainajadulu.core.data.serahterima.StatusSerahTerima
import id.desainajadulu.fitur.pascaproduksi.qc.DetailQcViewModel
import id.desainajadulu.fitur.pascaproduksi.qc.alasanIsianQc
import id.desainajadulu.fitur.pascaproduksi.qc.antreanQcViewModel
import id.desainajadulu.fitur.pascaproduksi.serahterima.DetailSerahTerimaViewModel
import id.desainajadulu.fitur.pascaproduksi.serahterima.IsianSerahTerima
import id.desainajadulu.fitur.pascaproduksi.serahterima.alasanIsianSerahTerima
import id.desainajadulu.fitur.pascaproduksi.serahterima.antreanSerahTerimaViewModel
import id.desainajadulu.fitur.pascaproduksi.serahterima.jumlahSah
import id.desainajadulu.fitur.pascaproduksi.umum.PesanPasca
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.test.UnconfinedTestDispatcher
import kotlinx.coroutines.test.resetMain
import kotlinx.coroutines.test.setMain
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test

@OptIn(ExperimentalCoroutinesApi::class)
class PascaproduksiViewModelTest {
    @Before
    fun siapkan() = Dispatchers.setMain(UnconfinedTestDispatcher())

    @After
    fun bersihkan() = Dispatchers.resetMain()

    private val sekarang = { "2026-12-15T12:00:00+07:00" }

    private fun qc(peran: String? = "KEPALA_PRODUKSI", skenario: Map<String, String> = emptyMap()) =
        FakeQcRepository(peran = peran, skenario = skenario, sekarang = sekarang)

    private fun srt(peran: String? = "ADMIN") = FakeSerahTerimaRepository(peran = peran, sekarang = sekarang)

    private fun DetailQcViewModel.nilaiSemua(sesuai: Boolean) {
        keadaan.value.qc!!.butir.forEach { nilaiButir(it.id, sesuai) }
    }

    @Test
    fun `antrean QC Kepala Produksi hanya Jalur Proyek`() {
        val m = antreanQcViewModel(qc())
        val k = m.keadaan.value
        assertTrue(k.item.isNotEmpty())
        assertTrue(k.item.all { it.jalur == "PROYEK" })
    }

    @Test
    fun `isian QC bertahap sampai lengkap lalu lulus tersimpan`() {
        val m = DetailQcViewModel(qc(), "qc-demo-0009")
        val q = m.keadaan.value.qc!!
        assertEquals(R.string.qc_isian_butir, alasanIsianQc(q, m.keadaan.value.isian))
        m.nilaiSemua(true)
        assertEquals(R.string.qc_isian_hasil, alasanIsianQc(q, m.keadaan.value.isian))
        m.pilihHasil(HasilQc.LULUS)
        assertNull(alasanIsianQc(q, m.keadaan.value.isian))
        m.simpan()
        val k = m.keadaan.value
        assertEquals(StatusQc.LULUS, k.qc!!.status)
        assertEquals(PesanPasca.Berhasil(R.string.qc_tersimpan_lulus), k.pesan)
        assertTrue(k.qc.tindakan.isEmpty())
    }

    @Test
    fun `perbaikan wajib catatan, alasan, dan penanggung jawab`() {
        val m = DetailQcViewModel(qc(), "qc-demo-0009")
        val q = m.keadaan.value.qc!!
        m.nilaiSemua(true)
        m.pilihHasil(HasilQc.PERBAIKAN)
        assertEquals(R.string.qc_isian_tidak_sesuai, alasanIsianQc(q, m.keadaan.value.isian))
        m.nilaiButir("btq-0009-4", false)
        assertEquals(R.string.qc_isian_catatan, alasanIsianQc(q, m.keadaan.value.isian))
        m.catatanButir("btq-0009-4", "Laminasi HPL mengelupas di sudut")
        m.pilihHasil(HasilQc.LULUS)
        assertEquals(R.string.qc_isian_lulus, alasanIsianQc(q, m.keadaan.value.isian))
        m.pilihHasil(HasilQc.PERBAIKAN)
        assertEquals(R.string.qc_isian_alasan, alasanIsianQc(q, m.keadaan.value.isian))
        m.ubahAlasan("Rapikan edging HPL sudut kiri")
        assertEquals(R.string.qc_isian_pj, alasanIsianQc(q, m.keadaan.value.isian))
        m.pilihPenanggungJawab("pgn-demo-andi")
        m.simpan()
        val hasil = m.keadaan.value.qc!!
        assertEquals(StatusQc.PERBAIKAN, hasil.status)
        assertEquals("Andi (DEMO)", hasil.riwayat.first().penanggungJawab?.nama)
        assertEquals("Laminasi HPL mengelupas di sudut", hasil.riwayat.first().butirTidakSesuai.single().catatan)
    }

    @Test
    fun `tolak menunggu keputusan Manager`() {
        val m = DetailQcViewModel(qc(), "qc-demo-0009")
        m.nilaiSemua(false)
        m.keadaan.value.qc!!.butir.forEach { m.catatanButir(it.id, "Tidak sesuai gambar") }
        m.pilihHasil(HasilQc.TOLAK)
        m.ubahAlasan("Ukuran meleset jauh dari gambar kerja")
        m.simpan()
        assertEquals(StatusQc.MENUNGGU_KEPUTUSAN, m.keadaan.value.qc!!.status)
    }

    @Test
    fun `foto bukti terkirim langsung lalu simpan boleh`() {
        val m = DetailQcViewModel(qc("ADMIN"), "qc-demo-0004")
        val sebelum = m.keadaan.value.qc!!.foto.size
        m.nilaiSemua(true)
        m.unggahFoto(byteArrayOf(1, 2, 3))
        val k = m.keadaan.value
        assertEquals(sebelum + 1, k.qc!!.foto.size)
        assertEquals(PesanPasca.Berhasil(R.string.qc_foto_terkirim), k.pesan)
        // Isian dalam putaran yang sama tidak hilang setelah foto terkirim.
        assertTrue(k.isian.butir.values.all { it.sesuai == true })
    }

    @Test
    fun `versi data berubah memberi pesan dan memuat ulang`() {
        val m = DetailQcViewModel(qc(skenario = mapOf("hasilQc" to "sudah-diubah")), "qc-demo-0009")
        m.nilaiSemua(true)
        m.pilihHasil(HasilQc.LULUS)
        m.simpan()
        val pesan = m.keadaan.value.pesan
        assertTrue(pesan is PesanPasca.Gagal && pesan.pesan != null)
        assertNull(m.keadaan.value.proses)
    }

    @Test
    fun `antrean serah terima mendahulukan yang terkunci sesuai urutan server`() {
        val m = antreanSerahTerimaViewModel(srt())
        val k = m.keadaan.value
        assertTrue(k.item.any { it.terkunci })
        assertTrue(k.item.none { it.status == StatusSerahTerima.SELESAI })
    }

    @Test
    fun `serah terima terkunci tidak bisa diserahkan walau isian lengkap`() {
        val m = DetailSerahTerimaViewModel(srt(), "srt-demo-0005")
        val s = m.keadaan.value.data!!
        assertTrue(s.terkunci)
        val t = s.tindakan("SERAHKAN")!!
        assertEquals(false, t.boleh)
        assertEquals(FakeSerahTerimaRepository.ALASAN_TERKUNCI, t.alasanTidakBoleh)
    }

    @Test
    fun `isian awal mengikuti jalur dan jumlah sisa`() {
        val cetak = DetailSerahTerimaViewModel(srt(), "srt-demo-0003").keadaan.value
        assertEquals(CaraSerahTerima.AMBIL_DI_TOKO, cetak.isian.cara)
        assertEquals(cetak.data!!.item.associate { it.id to it.sisa.toString() }, cetak.isian.jumlah)
        val proyek = DetailSerahTerimaViewModel(srt(), "srt-demo-0007").keadaan.value
        assertEquals(CaraSerahTerima.INSTALASI, proyek.isian.cara)
    }

    @Test
    fun `aturan isian serah terima urut dari atas layar`() {
        val m = DetailSerahTerimaViewModel(srt(), "srt-demo-0003")
        val s = m.keadaan.value.data!!
        val awal = IsianSerahTerima.awal(s)
        assertEquals(R.string.srt_isian_nama, alasanIsianSerahTerima(s, awal))
        val ekspedisi = awal.copy(cara = CaraSerahTerima.EKSPEDISI)
        assertEquals(R.string.srt_isian_resi, alasanIsianSerahTerima(s, ekspedisi))
        val nol = awal.copy(jumlah = awal.jumlah.mapValues { "0" })
        assertEquals(R.string.srt_isian_jumlah, alasanIsianSerahTerima(s, nol))
        val lebih = awal.copy(jumlah = awal.jumlah.mapValues { "999" })
        assertNull(jumlahSah(s, lebih))
        val catatan = awal.copy(kondisi = KondisiBarang.ADA_CATATAN, catatanKondisi = "ok")
        assertEquals(R.string.srt_isian_kondisi, alasanIsianSerahTerima(s, catatan))
        val tanpaTtd = awal.copy(namaPenerima = "Raka")
        assertEquals(R.string.srt_isian_ttd, alasanIsianSerahTerima(s, tanpaTtd))
        assertNull(alasanIsianSerahTerima(s, tanpaTtd.copy(tandaTanganPng = "iVBORw0KGgo=")))
    }

    @Test
    fun `penyerahan sebagian lalu sisa sampai selesai`() {
        val m = DetailSerahTerimaViewModel(srt(), "srt-demo-0003")
        val item = m.keadaan.value.data!!.item
        item.drop(1).forEach { m.ubahJumlah(it.id, "0") }
        m.ubahNamaPenerima("Raka Pratama")
        m.ubahTandaTangan("iVBORw0KGgo=")
        m.serahkan()
        var k = m.keadaan.value
        assertEquals(StatusSerahTerima.SEBAGIAN, k.data!!.status)
        assertEquals(PesanPasca.Berhasil(R.string.srt_tersimpan_sebagian), k.pesan)
        // Isian kembali ke awal: jumlah sisa, penerima dan tanda tangan kosong.
        assertEquals("", k.isian.namaPenerima)
        assertNull(k.isian.tandaTanganPng)
        m.ubahNamaPenerima("Raka Pratama")
        m.ubahTandaTangan("iVBORw0KGgo=")
        m.serahkan()
        k = m.keadaan.value
        assertEquals(StatusSerahTerima.SELESAI, k.data!!.status)
        assertTrue(k.data.tindakan.isEmpty())
    }

    @Test
    fun `instalasi wajib foto sesudah lalu garansi mulai`() {
        val m = DetailSerahTerimaViewModel(srt("KEPALA_PRODUKSI"), "srt-demo-0007")
        m.ubahNamaPenerima("Raka Pratama")
        m.ubahTandaTangan("iVBORw0KGgo=")
        val s = m.keadaan.value.data!!
        assertEquals(R.string.srt_isian_foto_sesudah, alasanIsianSerahTerima(s, m.keadaan.value.isian))
        m.unggahFoto(JenisFotoSerahTerima.SESUDAH, byteArrayOf(9, 9))
        assertEquals("Raka Pratama", m.keadaan.value.isian.namaPenerima)
        m.serahkan()
        val hasil = m.keadaan.value.data!!
        assertEquals(StatusSerahTerima.SELESAI, hasil.status)
        assertEquals("2026-12-15", hasil.penyerahan.first().garansiMulai)
        assertTrue(hasil.foto.all { it.penyerahanId != null })
    }
}
