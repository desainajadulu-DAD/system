package id.desainajadulu.fitur.produksi.layar

import id.desainajadulu.core.data.HasilData
import id.desainajadulu.core.data.pembayaran.AntreanBukti
import id.desainajadulu.core.data.pembayaran.JenisBukti
import id.desainajadulu.core.data.pembayaran.PengirimBukti
import id.desainajadulu.core.data.pembayaran.PenyimpananAntreanBuktiMemori
import id.desainajadulu.core.data.spk.FakeSpkRepository
import id.desainajadulu.core.data.spk.ResponsAntreanSpk
import id.desainajadulu.core.data.spk.SpkRepository
import id.desainajadulu.core.data.spk.StatusSpk
import id.desainajadulu.core.data.spk.TabAntreanSpk
import id.desainajadulu.core.data.spk.TahapAktif
import id.desainajadulu.fitur.produksi.R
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
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test

@OptIn(ExperimentalCoroutinesApi::class)
class ProduksiViewModelTest {
    @Before
    fun siapkan() = Dispatchers.setMain(UnconfinedTestDispatcher())

    @After
    fun bersihkan() = Dispatchers.resetMain()

    private var urutanKunci = 0
    private val buatKunci = { "00000000-0000-4000-8000-0000000000${(++urutanKunci).toString().padStart(2, '0')}" }

    private fun fake(peran: String? = "KEPALA_PRODUKSI", skenario: Map<String, String> = emptyMap()) =
        FakeSpkRepository(peran = peran, skenario = skenario, sekarang = { "2026-12-15T12:00:00+07:00" })

    /** Antrean foto di memori; [daring] mengatur apakah pengiriman berhasil. */
    private class Foto(repo: SpkRepository) {
        var daring = false
        var dijadwalkan = 0
        val antrean = AntreanBukti(
            PenyimpananAntreanBuktiMemori(),
            PengirimBukti { b, isi ->
                if (!daring) {
                    HasilData.Galat(0, "JARINGAN_GAGAL", null)
                } else {
                    when (val h = repo.unggahFoto(b.targetId, b.tahapId, isi, b.tipe)) {
                        is HasilData.Berhasil -> HasilData.Berhasil(Unit)
                        is HasilData.Galat -> h
                    }
                }
            }
        )
        val progres = AntreanFotoProgresBukti(antrean) { dijadwalkan++ }
    }

    @Test
    fun `antrean Kepala produksi berisi tab Proyek dikelompokkan per tahap`() {
        val model = AntreanSpkViewModel(fake())
        val k = model.keadaan.value
        assertFalse(k.memuat)
        assertEquals(TabAntreanSpk.PROYEK, k.tab)
        assertEquals(listOf(TabAntreanSpk.PROYEK, TabAntreanSpk.TERTAHAN), k.tabTersedia)
        assertEquals(listOf("spk-demo-0007", "spk-demo-0012"), k.item.map { it.id })
        val baris = barisAntrean(k.tab, k.item)
        assertEquals(
            listOf("kelompok-Pemasangan panel", "spk-demo-0007", "kelompok-Potong dan las rangka", "spk-demo-0012"),
            baris.map { it.kunci }
        )
        model.pilihTab(TabAntreanSpk.TERTAHAN)
        assertEquals(listOf("spk-demo-0014"), model.keadaan.value.item.map { it.id })
        assertEquals(
            listOf("spk-demo-0014"),
            barisAntrean(TabAntreanSpk.TERTAHAN, model.keadaan.value.item).map {
                it.kunci
            }
        )
    }

    @Test
    fun `antrean memuat, kosong, dan galat`() {
        val gerbang = CompletableDeferred<Unit>()
        val asli = fake()
        val lambat = object : SpkRepository by asli {
            override suspend fun antrean(
                tab: TabAntreanSpk?,
                hanyaSaya: Boolean,
                kursor: String?
            ): HasilData<ResponsAntreanSpk> {
                gerbang.await()
                return asli.antrean(tab, hanyaSaya, kursor)
            }
        }
        val model = AntreanSpkViewModel(lambat)
        assertTrue(model.keadaan.value.memuat)
        gerbang.complete(Unit)
        assertFalse(model.keadaan.value.memuat)

        val kosong = AntreanSpkViewModel(fake(skenario = mapOf("antreanSpk" to "kosong"))).keadaan.value
        assertTrue(kosong.item.isEmpty())
        assertFalse(kosong.galat)

        val galat = AntreanSpkViewModel(fake("KASIR")).keadaan.value
        assertTrue(galat.galat)
        assertEquals("Peran Anda tidak boleh membuka antrean SPK.", galat.pesanGalat)
    }

    @Test
    fun `selesaikan tahap aktif memindahkan ke tahap berikutnya`() {
        val model = DetailSpkViewModel(fake(), "spk-demo-0007", buatKunci = buatKunci)
        model.perbaruiTahap()
        val k = model.keadaan.value
        assertEquals(TahapAktif(3, "Finishing cat"), k.spk?.tahapAktif)
        assertEquals(PesanSpk.Berhasil(R.string.prd_tahap_diselesaikan), k.pesan)
        assertNull(k.proses)
    }

    @Test
    fun `konflik versi memberi pesan dan memuat ulang`() {
        val model = DetailSpkViewModel(fake(skenario = mapOf("tahapSpk" to "sudah-diubah")), "spk-demo-0007")
        model.perbaruiTahap()
        val k = model.keadaan.value
        assertEquals(PesanSpk.Gagal("SPK ini baru saja diubah. Muat ulang lalu coba lagi."), k.pesan)
        assertEquals("Pemasangan panel", k.spk?.tahapAktif?.nama)
    }

    @Test
    fun `hentikan dan minta klarifikasi lalu dijawab Kepala produksi`() {
        val repo = fake()
        val model = DetailSpkViewModel(repo, "spk-demo-0007", buatKunci = buatKunci)
        var ditutup = 0
        model.mintaKlarifikasi("beda") { ditutup++ }
        assertEquals(StatusSpk.DIKERJAKAN, model.keadaan.value.spk?.status)
        model.mintaKlarifikasi("Warna HPL beda dengan spesifikasi") { ditutup++ }
        assertEquals(StatusSpk.TERTAHAN, model.keadaan.value.spk?.status)
        assertEquals(1, ditutup)
        model.jawabKlarifikasi("Pakai warna sesuai SPK.") { ditutup++ }
        assertEquals(StatusSpk.DIKERJAKAN, model.keadaan.value.spk?.status)
        assertEquals(2, ditutup)
        assertEquals(PesanSpk.Berhasil(R.string.prd_klarifikasi_dijawab), model.keadaan.value.pesan)
    }

    @Test
    fun `kendala tercatat dan rincian tidak ditemukan`() {
        val model = DetailSpkViewModel(fake(), "spk-demo-0012", buatKunci = buatKunci)
        model.catatKendala("Besi hollow habis di gudang") {}
        assertEquals("Besi hollow habis di gudang", model.keadaan.value.spk?.kendala?.first()?.catatan)
        val hilang = DetailSpkViewModel(fake(skenario = mapOf("detailSpk" to "tidak-ditemukan")), "x").keadaan.value
        assertTrue(hilang.tidakDitemukan)
    }

    // Kriteria TASK-056: foto tetap terkirim setelah koneksi pulih.
    @Test
    fun `foto progres dititipkan ke antrean lalu terkirim setelah koneksi pulih`() = runBlocking {
        val repo = fake()
        val foto = Foto(repo)
        val model = DetailSpkViewModel(repo, "spk-demo-0007", foto.progres, buatKunci)
        model.titipFoto(byteArrayOf(1, 2, 3))
        assertEquals(1, foto.dijadwalkan)
        assertEquals(FotoTertunda(menunggu = 1), model.keadaan.value.fotoTertunda)
        assertEquals(PesanSpk.Berhasil(R.string.prd_foto_dititipkan), model.keadaan.value.pesan)
        val bukti = foto.antrean.daftar().single()
        assertEquals(JenisBukti.PROGRES_SPK, bukti.jenis)
        assertEquals("thp-demo-0007-2", bukti.tahapId)

        foto.antrean.kirimSemua()
        assertEquals(2, repo.detail("spk-demo-0007").let { (it as HasilData.Berhasil).data.spk.jumlahFoto })
        foto.daring = true
        foto.antrean.kirimSemua()
        model.muat()
        assertEquals(3, model.keadaan.value.spk?.jumlahFoto)
        assertEquals(FotoTertunda(), model.keadaan.value.fotoTertunda)

        val antrean = AntreanSpkViewModel(repo, foto.progres)
        assertTrue(antrean.keadaan.value.fotoTertunda.isEmpty())
    }

    @Test
    fun `tanpa antrean foto memberi pesan, bukan diam`() {
        val model = DetailSpkViewModel(fake(), "spk-demo-0007")
        model.titipFoto(byteArrayOf(1))
        assertEquals(PesanSpk.Gagal(null, R.string.prd_foto_tanpa_antrean), model.keadaan.value.pesan)
    }
}
