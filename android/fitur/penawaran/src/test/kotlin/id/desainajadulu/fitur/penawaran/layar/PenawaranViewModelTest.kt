package id.desainajadulu.fitur.penawaran.layar

import id.desainajadulu.core.data.katalog.FakeKatalogRepository
import id.desainajadulu.core.data.pelanggan.FakePelangganRepository
import id.desainajadulu.core.data.penawaran.DrafInquiry
import id.desainajadulu.core.data.penawaran.DrafItemInquiry
import id.desainajadulu.core.data.penawaran.FakePenawaranRepository
import id.desainajadulu.core.data.penawaran.JalurPenawaran
import id.desainajadulu.core.data.penawaran.JenisDiskon
import id.desainajadulu.core.data.penawaran.PenyimpanDrafMemori
import id.desainajadulu.core.data.penawaran.StatusPenawaran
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
class PenawaranViewModelTest {
    private val repo = FakePenawaranRepository(sekarang = { "2026-12-14T10:00:00+07:00" })
    private val penyimpan = PenyimpanDrafMemori()

    @Before
    fun siapkan() = Dispatchers.setMain(UnconfinedTestDispatcher())

    @After
    fun bersihkan() = Dispatchers.resetMain()

    private fun inquiry() = InquiryViewModel(
        repo,
        FakePelangganRepository(),
        FakeKatalogRepository(),
        penyimpan,
        jedaCariMs = 0
    ) { "kunci-tetap" }

    private fun InquiryViewModel.isiSampaiItem() {
        pilihPelanggan(keadaan.value.hasilPelanggan.first { it.nama == "Sari Wulandari" })
        lanjut()
        ubah { it.copy(kanal = "WA", kebutuhan = "Neon box 200×80 cm untuk fasad ruko (DEMO).") }
        alihJalur(JalurPenawaran.PROYEK)
        lanjut()
    }

    private val itemProyek = DrafItemInquiry(
        kunci = 0,
        jalur = JalurPenawaran.PROYEK,
        deskripsi = "Huruf timbul (DEMO)",
        jumlah = 12,
        satuan = "huruf"
    )

    @Test
    fun `inquiry tidak bisa lanjut sebelum isian benar dan galat baru tampil setelah dicoba`() {
        val model = inquiry()
        assertNull(model.keadaan.value.galatTampil(LANGKAH_PELANGGAN))
        model.lanjut()
        assertEquals(LANGKAH_PELANGGAN, model.keadaan.value.draf.langkah)
        assertEquals(GalatIsian.WAJIB, model.keadaan.value.galatTampil(LANGKAH_PELANGGAN)?.pelanggan)

        model.isiSampaiItem()
        assertEquals(LANGKAH_ITEM, model.keadaan.value.draf.langkah)
        model.lanjut()
        assertEquals(GalatIsian.WAJIB, model.keadaan.value.galatTampil(LANGKAH_ITEM)?.item)
        assertNull(model.keadaan.value.selesai)
    }

    @Test
    fun `survei proyek wajib alamat tanggal dan jam yang benar`() {
        val d = DrafInquiry(
            pelanggan = null,
            jalur = listOf(JalurPenawaran.PROYEK),
            perluSurvei = true,
            alamatSurvei = "Jl",
            tautanMapsSurvei = "https://contoh.com/peta",
            jamSurvei = "25.00"
        )
        val g = periksaInquiry(d)
        assertEquals(GalatIsian.PENDEK, g.alamatSurvei)
        assertEquals(GalatIsian.TAUTAN_BUKAN_MAPS, g.tautanMaps)
        assertEquals(GalatIsian.WAJIB, g.tanggalSurvei)
        assertEquals(GalatIsian.JAM_SALAH, g.jamSurvei)
        // Survei dilepas bersama Jalur Proyek: tidak ada galat survei lagi.
        assertNull(periksaInquiry(d.copy(jalur = listOf(JalurPenawaran.CETAK))).jamSurvei)
        assertEquals("2026-12-16T10:00:00+07:00", jadwalSurvei("2026-12-16", "10.00"))
    }

    @Test
    fun `draf tersimpan setiap perubahan, dipulihkan, dan dihapus setelah inquiry tersimpan`() {
        val model = inquiry()
        model.isiSampaiItem()
        model.tambahItem(itemProyek)
        assertEquals("kunci-tetap", penyimpan.baca()?.kunciIdempotensi)
        assertEquals(1, penyimpan.baca()?.item?.size)

        val pulih = inquiry()
        assertTrue(pulih.keadaan.value.dipulihkan)
        assertEquals(LANGKAH_ITEM, pulih.keadaan.value.draf.langkah)
        // Kembali di langkah 3 hanya mundur; di langkah 1 layar ditutup dan draf tetap ada.
        assertTrue(pulih.mundur())
        assertTrue(pulih.mundur())
        assertFalse(pulih.mundur())
        assertNotNull(penyimpan.baca())

        model.lanjut()
        assertNotNull(model.keadaan.value.selesai)
        assertNull(penyimpan.baca())
    }

    @Test
    fun `melepas jalur membuang item jalur itu dan buang draf mengosongkan isian`() {
        val model = inquiry()
        model.isiSampaiItem()
        model.tambahItem(itemProyek)
        model.alihJalur(JalurPenawaran.CETAK)
        model.alihJalur(JalurPenawaran.PROYEK)
        assertEquals(listOf(JalurPenawaran.CETAK), model.keadaan.value.draf.jalur)
        assertTrue(model.keadaan.value.draf.item.isEmpty())
        model.buangDraf()
        assertTrue(model.keadaan.value.draf.kosong)
        assertNull(penyimpan.baca())
    }

    @Test
    fun `item kalkulator diperiksa sebelum ditambahkan`() {
        assertEquals(GalatIsian.PENDEK, periksaItem("A", 1, "pcs", false, null, null))
        assertEquals(GalatIsian.ANGKA_SALAH, periksaItem("Spanduk", 0, "pcs", false, null, null))
        assertEquals(GalatIsian.ANGKA_SALAH, periksaItem("Spanduk", 2, "pcs", true, 300, null))
        assertNull(periksaItem("Spanduk", 2, "pcs", true, 300, 100))
    }

    @Test
    fun `persen dibaca sebagai basis poin`() {
        assertEquals(750, bacaPersen("7,5"))
        assertEquals(5000, bacaPersen("50"))
        assertNull(bacaPersen("7,555"))
        assertNull(bacaPersen("abc"))
        assertEquals("7,5%", persenTeks(750))
        assertEquals("50%", persenTeks(5000))
        assertEquals("0,05%", persenTeks(5))
    }

    private fun penawaranBaru(): PenawaranViewModel {
        val model = inquiry()
        model.isiSampaiItem()
        model.tambahItem(itemProyek)
        model.lanjut()
        return PenawaranViewModel(repo, null, model.keadaan.value.selesai) { "kunci-pnw" }
    }

    @Test
    fun `penawaran baru tanpa persen termin bawaan dan harga wajib diisi`() {
        val model = penawaranBaru()
        val form = checkNotNull(model.keadaan.value.form)
        assertNull(form.baris.single().hargaSatuanRp)
        assertEquals("", form.termin.single().persen)
        model.simpan()
        val galat = checkNotNull(model.keadaan.value.galatTampil)
        assertEquals(setOf(0), galat.harga)
        assertTrue(galat.totalTermin)
        assertNull(model.keadaan.value.penawaran)
    }

    @Test
    fun `simpan, kirim menyalin tautan, lalu terkunci dan versi baru`() {
        val model = penawaranBaru()
        model.ubah { f ->
            f.copy(
                baris = f.baris.map { it.copy(hargaSatuanRp = 150_000) },
                termin = listOf(TerminForm(1, "DP", "50"), TerminForm(2, "Pelunasan", "50")),
                berlakuSampai = "2026-12-28"
            )
        }
        assertEquals(1_800_000L, model.keadaan.value.ringkasan?.totalRp)
        assertEquals(listOf(900_000L, 900_000L), model.keadaan.value.ringkasan?.terminRp)
        model.simpan()
        val p = checkNotNull(model.keadaan.value.penawaran)
        assertEquals(StatusPenawaran.DRAF, p.status)
        assertFalse(model.keadaan.value.adaPerubahan)
        assertEquals(PesanPenawaran.Tersimpan, model.keadaan.value.pesan)

        model.kirim()
        val tautan = (model.keadaan.value.pesan as PesanPenawaran.TautanSiap).url
        assertTrue(tautan.startsWith("https://desainajadulu.com/p/DEMO-"))
        assertFalse(model.keadaan.value.bisaDiubah)
        model.ubah { it.copy(catatan = "tidak boleh") }
        assertFalse(model.keadaan.value.adaPerubahan)

        model.versiBaru()
        assertEquals(PesanPenawaran.VersiBaru(2), model.keadaan.value.pesan)
        assertTrue(model.keadaan.value.bisaDiubah)
    }

    @Test
    fun `diskon butuh nilai dan alasan, lalu menunggu persetujuan internal`() {
        val model = PenawaranViewModel(repo, "pnw-contoh-12", null) { "kunci" }
        val k = model.keadaan.value
        assertEquals(StatusPenawaran.MENUNGGU_PERSETUJUAN_INTERNAL, k.penawaran?.status)
        assertEquals(k.penawaran?.totalRp, k.ringkasan?.totalRp)
        assertFalse(k.adaPerubahan)

        model.ubah { it.copy(diskon = DiskonForm(JenisDiskon.PERSEN, persen = "", alasan = "")) }
        model.simpan()
        assertEquals(GalatDiskon.PERSEN, model.keadaan.value.galatTampil?.diskon)
        model.ubah { it.copy(diskon = it.diskon.copy(persen = "10")) }
        assertEquals(GalatDiskon.ALASAN, model.keadaan.value.galatTampil?.diskon)
        model.ubah { it.copy(diskon = it.diskon.copy(alasan = "Pelanggan langganan (DEMO)")) }
        model.simpan()
        val p = checkNotNull(model.keadaan.value.penawaran)
        assertFalse(p.bolehDikirim)
        assertNotNull(p.alasanTidakBisaDikirim)
        assertEquals(805_000L, model.keadaan.value.ringkasan?.diskonRp)
    }
}
