package id.desainajadulu.fitur.pembayaran.layar

import id.desainajadulu.core.data.HasilData
import id.desainajadulu.core.data.pembayaran.AntreanBukti
import id.desainajadulu.core.data.pembayaran.FakePembayaranRepository
import id.desainajadulu.core.data.pembayaran.JenisBukti
import id.desainajadulu.core.data.pembayaran.MetodeBayar
import id.desainajadulu.core.data.pembayaran.PembayaranRepository
import id.desainajadulu.core.data.pembayaran.PenyimpananAntreanBuktiMemori
import id.desainajadulu.core.data.pembayaran.PermintaanCatatPembayaran
import id.desainajadulu.core.data.pembayaran.PermintaanVerifikasi
import id.desainajadulu.core.data.pembayaran.ResponsPembayaran
import id.desainajadulu.core.data.pembayaran.StatusPembayaran
import id.desainajadulu.core.data.pembayaran.StatusRefund
import id.desainajadulu.core.data.pembayaran.SumberCocok
import id.desainajadulu.fitur.pembayaran.model.FotoBukti
import id.desainajadulu.fitur.pembayaran.model.GalatCatat
import id.desainajadulu.fitur.pembayaran.model.GalatRefund
import java.time.LocalDate
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.runBlocking
import kotlinx.coroutines.test.UnconfinedTestDispatcher
import kotlinx.coroutines.test.resetMain
import kotlinx.coroutines.test.setMain
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotEquals
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test

@OptIn(ExperimentalCoroutinesApi::class)
class PembayaranViewModelTest {
    @Before
    fun siapkan() = Dispatchers.setMain(UnconfinedTestDispatcher())

    @After
    fun bersihkan() = Dispatchers.resetMain()

    private val hariIni = LocalDate.parse("2026-12-14")
    private var urutanKunci = 0
    private val buatKunci = { "kunci-${++urutanKunci}" }

    private fun fake(peran: String? = "MANAGER") =
        FakePembayaranRepository(peran = peran, sekarang = { "2026-12-14T12:00:00+07:00" })

    /** Repositori yang mencatat permintaan catat/verifikasi dan bisa dibuat gagal jaringan (status 0). */
    private class RepoPencatat(private val asli: PembayaranRepository) : PembayaranRepository by asli {
        val catat = mutableListOf<PermintaanCatatPembayaran>()
        val verifikasi = mutableListOf<PermintaanVerifikasi>()
        var jaringanPutus = false

        override suspend fun catat(
            pesananId: String,
            permintaan: PermintaanCatatPembayaran
        ): HasilData<ResponsPembayaran> {
            catat += permintaan
            return if (jaringanPutus) HasilData.Galat(0, "JARINGAN", null) else asli.catat(pesananId, permintaan)
        }

        override suspend fun verifikasi(id: String, permintaan: PermintaanVerifikasi): HasilData<ResponsPembayaran> {
            verifikasi += permintaan
            return if (jaringanPutus) HasilData.Galat(0, "JARINGAN", null) else asli.verifikasi(id, permintaan)
        }
    }

    private class Antrean {
        val penyimpanan = PenyimpananAntreanBuktiMemori()
        val antrean = AntreanBukti(penyimpanan, { _, _, _, _ -> HasilData.Berhasil(Unit) })
        var dijadwalkan = 0
        var fotoRusak = emptySet<String>()
        val unggah = UnggahBukti(antrean, { f ->
            if (f.uri in
                fotoRusak
            ) {
                null
            } else {
                byteArrayOf(1, 2, 3)
            }
        }) { dijadwalkan++ }
    }

    private fun catatTransfer(model: CatatPembayaranViewModel, foto: List<FotoBukti>) {
        model.pilihMetode(MetodeBayar.TRANSFER)
        model.ubahNominal(500_000)
        model.pilihRekening("rek-demo-1")
        model.ubahTeks("  Budi  ", "")
        model.tambahFoto(foto)
    }

    private val duaFoto = listOf(FotoBukti("content://a", "image/jpeg"), FotoBukti("content://b", "image/png"))

    @Test
    fun catat_berhasil_menitipkan_foto_ke_antrean() = runBlocking {
        val a = Antrean()
        val model = CatatPembayaranViewModel(fake("ADMIN"), "psn-demo-0003", a.unggah, { hariIni }, buatKunci)
        catatTransfer(model, duaFoto)
        model.kirim()
        val hasil = assertNotNull(model.keadaan.value.selesai).let { model.keadaan.value.selesai!! }
        assertEquals(0, hasil.fotoGagal)
        val antre = a.antrean.daftar()
        assertEquals(2, antre.size)
        assertTrue(
            antre.all {
                it.jenis == JenisBukti.PEMBAYARAN &&
                    it.targetId == hasil.pembayaranId &&
                    it.tipe == "image/jpeg"
            }
        )
        assertEquals(1, a.dijadwalkan)
    }

    @Test
    fun galat_formulir_baru_tampil_setelah_simpan_ditekan() {
        val repo = RepoPencatat(fake("ADMIN"))
        val model = CatatPembayaranViewModel(repo, "psn-demo-0003", null, { hariIni }, buatKunci)
        assertFalse(model.keadaan.value.tampilkanGalat)
        model.kirim()
        assertTrue(model.keadaan.value.tampilkanGalat)
        assertEquals(GalatCatat.METODE_KOSONG, model.keadaan.value.galat)
        // Tanpa foto, transfer tidak terkirim ke server.
        model.pilihMetode(MetodeBayar.TRANSFER)
        model.ubahNominal(500_000)
        model.pilihRekening("rek-demo-1")
        model.kirim()
        assertEquals(GalatCatat.FOTO_KOSONG, model.keadaan.value.galat)
        assertTrue(repo.catat.isEmpty())
    }

    @Test
    fun ketukan_ulang_setelah_jaringan_putus_memakai_kunci_yang_sama() {
        val repo = RepoPencatat(fake("ADMIN")).apply { jaringanPutus = true }
        val model = CatatPembayaranViewModel(repo, "psn-demo-0003", Antrean().unggah, { hariIni }, buatKunci)
        catatTransfer(model, duaFoto)
        model.kirim()
        assertNotNull(model.keadaan.value.gagal)
        repo.jaringanPutus = false
        model.kirim()
        assertEquals(2, repo.catat.size)
        assertEquals(repo.catat[0].kunciIdempotensi, repo.catat[1].kunciIdempotensi)
        assertEquals("Budi", repo.catat[1].namaPengirim)
        assertEquals(2, repo.catat[1].jumlahBuktiDirencanakan)
        assertNotNull(model.keadaan.value.selesai)
    }

    @Test
    fun nominal_diubah_setelah_gagal_memakai_kunci_baru() {
        val repo = RepoPencatat(fake("ADMIN")).apply { jaringanPutus = true }
        val model = CatatPembayaranViewModel(repo, "psn-demo-0003", null, { hariIni }, buatKunci)
        catatTransfer(model, duaFoto)
        model.kirim()
        model.ubahNominal(600_000)
        model.kirim()
        assertNotEquals(repo.catat[0].kunciIdempotensi, repo.catat[1].kunciIdempotensi)
    }

    @Test
    fun ganti_ke_tunai_membuang_rekening() {
        val model = CatatPembayaranViewModel(fake("ADMIN"), "psn-demo-0003", null, { hariIni }, buatKunci)
        model.pilihMetode(MetodeBayar.TRANSFER)
        model.pilihRekening("rek-demo-1")
        model.pilihMetode(MetodeBayar.TUNAI)
        assertNull(model.keadaan.value.formulir.rekeningTujuanId)
        // Tunai contoh belum tersedia: harus lewat kasir.
        assertEquals(GalatCatat.METODE_TIDAK_TERSEDIA, model.keadaan.value.galat)
    }

    @Test
    fun foto_yang_gagal_dibaca_dilaporkan() = runBlocking {
        val a = Antrean().apply { fotoRusak = setOf("content://b") }
        val model = CatatPembayaranViewModel(fake("ADMIN"), "psn-demo-0003", a.unggah, { hariIni }, buatKunci)
        catatTransfer(model, duaFoto)
        model.kirim()
        assertEquals(1, model.keadaan.value.selesai?.fotoGagal)
        assertEquals(1, a.antrean.daftar().size)
    }

    @Test
    fun foto_dibatasi_lima_dan_tidak_ganda() {
        val model = CatatPembayaranViewModel(fake("ADMIN"), "psn-demo-0003", null, { hariIni }, buatKunci)
        model.tambahFoto(List(4) { FotoBukti("content://$it", "image/jpeg") })
        model.tambahFoto(List(4) { FotoBukti("content://${it + 2}", "image/jpeg") })
        assertEquals(5, model.keadaan.value.formulir.foto.size)
        assertEquals(5, model.keadaan.value.formulir.foto.map { it.uri }.toSet().size)
    }

    @Test
    fun manager_memverifikasi_pembayaran_yang_dicatat_admin() {
        val repo = RepoPencatat(fake("MANAGER"))
        val model = DetailPembayaranViewModel(repo, "byr-demo-0003-2", null, buatKunci)
        val t = model.keadaan.value.pembayaran!!.tindakan.first { it.kode == TindakanBayarKode.VERIFIKASI }
        assertTrue(t.boleh)
        model.verifikasi(SumberCocok.MUTASI_REKENING)
        val k = model.keadaan.value
        assertEquals(StatusPembayaran.TERVERIFIKASI, k.pembayaran?.status)
        assertEquals(SumberCocok.MUTASI_REKENING, repo.verifikasi.single().sumber)
        assertTrue(k.baruDiverifikasi)
        assertTrue(k.pesan is PesanBayar.Berhasil)
        model.animasiSelesai()
        assertFalse(model.keadaan.value.baruDiverifikasi)
    }

    @Test
    fun pencatat_tidak_bisa_memverifikasi_sendiri() {
        // byr-demo-0006-1 dicatat Ananda (Manager): tombolnya nonaktif dan ViewModel tidak mengirim permintaan.
        val repo = RepoPencatat(fake("MANAGER"))
        val model = DetailPembayaranViewModel(repo, "byr-demo-0006-1", null, buatKunci)
        val t = model.keadaan.value.pembayaran!!.tindakan.first { it.kode == TindakanBayarKode.VERIFIKASI }
        assertFalse(t.boleh)
        assertNotNull(t.alasanTidakBoleh)
        model.verifikasi(SumberCocok.MUTASI_REKENING)
        assertTrue(repo.verifikasi.isEmpty())
    }

    @Test
    fun admin_tidak_mendapat_tindakan_verifikasi() {
        val model = DetailPembayaranViewModel(fake("ADMIN"), "byr-demo-0003-2", null, buatKunci)
        assertTrue(model.keadaan.value.pembayaran!!.tindakan.none { it.boleh })
    }

    @Test
    fun tolak_butuh_alasan_dan_tidak_memicu_animasi() {
        val model = DetailPembayaranViewModel(fake("OWNER"), "byr-demo-0003-2", null, buatKunci)
        model.tolak("Nominal di mutasi berbeda")
        assertEquals(StatusPembayaran.DITOLAK, model.keadaan.value.pembayaran?.status)
        assertFalse(model.keadaan.value.baruDiverifikasi)
    }

    @Test
    fun verifikasi_ulang_setelah_jaringan_putus_memakai_kunci_yang_sama() {
        val repo = RepoPencatat(fake("MANAGER")).apply { jaringanPutus = true }
        val model = DetailPembayaranViewModel(repo, "byr-demo-0003-2", null, buatKunci)
        model.verifikasi(SumberCocok.MUTASI_REKENING)
        repo.jaringanPutus = false
        model.verifikasi(SumberCocok.MUTASI_REKENING)
        assertEquals(repo.verifikasi[0].kunciIdempotensi, repo.verifikasi[1].kunciIdempotensi)
    }

    @Test
    fun bukti_tertunda_tampil_dan_bisa_dibuang() = runBlocking {
        val a = Antrean()
        a.antrean.tambah(JenisBukti.PEMBAYARAN, "byr-demo-0003-2", byteArrayOf(1), "image/jpeg")
        a.antrean.tambah(JenisBukti.PEMBAYARAN, "byr-lain", byteArrayOf(1), "image/jpeg")
        val model = DetailPembayaranViewModel(fake(), "byr-demo-0003-2", a.unggah, buatKunci)
        val tertunda = model.keadaan.value.buktiTertunda
        assertEquals(1, tertunda.size)
        model.buangTertunda(tertunda.single().idLokal)
        assertTrue(model.keadaan.value.buktiTertunda.isEmpty())
    }

    @Test
    fun antrean_bawaan_menunggu_dan_bisa_disaring() {
        val model = AntreanVerifikasiViewModel(fake())
        assertEquals(StatusPembayaran.MENUNGGU, model.keadaan.value.status)
        assertEquals(3, model.keadaan.value.item.size)
        model.saring(StatusPembayaran.MENUNGGU, MetodeBayar.TRANSFER)
        assertTrue(model.keadaan.value.item.all { it.metode == MetodeBayar.TRANSFER })
    }

    @Test
    fun ajukan_refund_dibatasi_dan_berhasil() {
        val model = AjukanRefundViewModel(fake("ADMIN"), "psn-demo-0003", buatKunci)
        val batas = model.keadaan.value.keuangan!!.batasRefundRp
        model.ubahNominal(batas + 1)
        model.ubahAlasan("Pesanan dibatalkan pelanggan")
        model.kirim()
        assertEquals(GalatRefund.MELEBIHI_BATAS, model.keadaan.value.galat)
        assertNull(model.keadaan.value.selesaiId)
        model.ubahNominal(100_000)
        model.kirim()
        assertNotNull(model.keadaan.value.selesaiId)
    }

    @Test
    fun catat_transfer_refund_butuh_foto_lalu_menitipkannya() = runBlocking {
        val a = Antrean()
        val model = DetailRefundViewModel(fake("MANAGER"), "rfd-demo-0003-1", a.unggah, { hariIni }, buatKunci)
        assertEquals(StatusRefund.DISETUJUI, model.keadaan.value.refund?.refund?.status)
        model.catatTransfer()
        assertEquals(GalatCatat.FOTO_KOSONG, model.keadaan.value.galat)
        assertTrue(model.keadaan.value.tampilkanGalat)
        model.tambahFoto(listOf(FotoBukti("content://transfer", "image/jpeg")))
        model.catatTransfer()
        assertEquals(StatusRefund.DITRANSFER, model.keadaan.value.refund?.refund?.status)
        assertEquals(JenisBukti.REFUND, a.antrean.daftar().single().jenis)
        assertTrue(model.keadaan.value.foto.isEmpty())
        assertEquals(1, model.keadaan.value.buktiTertunda.size)
    }
}
