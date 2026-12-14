package id.desainajadulu.fitur.pelanggan.layar

import id.desainajadulu.core.data.HasilData
import id.desainajadulu.core.data.pelanggan.FakePelangganRepository
import id.desainajadulu.core.data.pelanggan.TitikLokasi
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.test.UnconfinedTestDispatcher
import kotlinx.coroutines.test.resetMain
import kotlinx.coroutines.test.runTest
import kotlinx.coroutines.test.setMain
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test

@OptIn(ExperimentalCoroutinesApi::class)
class PelangganViewModelTest {
    private val repo = FakePelangganRepository { "2026-12-13T09:30:00+07:00" }

    @Before
    fun siapkan() = Dispatchers.setMain(UnconfinedTestDispatcher())

    @After
    fun bersihkan() = Dispatchers.resetMain()

    private fun formulir(id: String? = null) = FormulirPelangganViewModel(repo, id, jedaCekMs = 0) { "kunci-tetap" }

    private fun FormulirPelangganViewModel.isiLengkap(nomor: String = "081299990001") = ubah {
        it.copy(nama = "Andi Pratama", whatsapp = nomor, jenis = "UMKM", sumber = "FB")
    }

    @Test
    fun `daftar dimuat, dicari, disaring, dan galat ditampilkan`() {
        val model = DaftarPelangganViewModel(repo, jedaCariMs = 0)
        assertTrue(model.keadaan.value.memuat)
        model.muat()
        assertEquals(5, model.keadaan.value.pelanggan.size)
        assertFalse(model.keadaan.value.memuat)

        model.ubahKataCari("kopi")
        assertEquals(listOf("Sari Wulandari"), model.keadaan.value.pelanggan.map { it.nama })
        model.ubahKataCari("tidak ada yang cocok")
        assertTrue(model.keadaan.value.pelanggan.isEmpty())
        assertTrue(model.keadaan.value.pernahDimuat)

        model.ubahKataCari("")
        model.pilihJenis("KORPORAT")
        assertEquals(listOf("plg-contoh-03"), model.keadaan.value.pelanggan.map { it.id })

        val ditolak = DaftarPelangganViewModel(
            FakePelangganRepository(skenario = mapOf("daftarPelanggan" to "akses-ditolak")),
            jedaCariMs = 0
        )
        ditolak.muat()
        assertEquals(403, ditolak.keadaan.value.galat?.status)
    }

    @Test
    fun `detail memuat pelanggan atau galat tidak ditemukan`() {
        val ada = DetailPelangganViewModel(repo, "plg-contoh-01").apply { muat() }
        assertEquals("Kedai Kopi Sari", ada.keadaan.value.pelanggan?.namaUsaha)
        val tidak = DetailPelangganViewModel(repo, "plg-hilang").apply { muat() }
        assertEquals("TIDAK_DITEMUKAN", tidak.keadaan.value.galat?.kode)
    }

    @Test
    fun `galat kolom baru tampil setelah simpan dan tidak mengirim apa pun`() = runTest {
        val model = formulir()
        assertFalse(model.keadaan.value.sudahDicoba)
        model.simpan()
        val galat = model.keadaan.value.galat
        assertTrue(model.keadaan.value.sudahDicoba)
        assertEquals(GalatKolom.NAMA_KOSONG, galat.nama)
        assertEquals(GalatKolom.NOMOR_TIDAK_SAH, galat.whatsapp)
        assertEquals(GalatKolom.JENIS_KOSONG, galat.jenis)
        assertEquals(GalatKolom.SUMBER_KOSONG, galat.sumber)
        assertNull(model.keadaan.value.tersimpan)
        assertEquals(5, (repo.daftar(null, null) as HasilData.Berhasil).data.pelanggan.size)
    }

    @Test
    fun `nomor yang sudah terdaftar memunculkan peringatan dan menahan simpan (PLG-02)`() {
        val model = formulir()
        model.isiLengkap(nomor = "0812-0000-1001")
        assertEquals("Sari Wulandari", model.keadaan.value.pemilikNomor?.nama)
        assertEquals(GalatKolom.NOMOR_TERDAFTAR, model.keadaan.value.galat.whatsapp)
        model.simpan()
        assertNull(model.keadaan.value.tersimpan)

        model.ubah { it.copy(whatsapp = "081299990001") }
        assertNull(model.keadaan.value.pemilikNomor)
    }

    @Test
    fun `nomor milik pelanggan yang sedang diubah tidak dianggap ganda`() {
        val model = formulir("plg-contoh-01")
        assertEquals("081200001001", model.keadaan.value.isian.whatsapp)
        model.ubah { it.copy(whatsapp = "6281200001001") }
        assertNull(model.keadaan.value.pemilikNomor)
    }

    @Test
    fun `pelanggan baru tersimpan dengan alamat dan titik Maps`() {
        val model = formulir()
        model.isiLengkap()
        model.tambahAlamat()
        val kunci = model.keadaan.value.isian.alamat.single().kunci
        model.ubahAlamat(kunci) {
            it.copy(
                label = "PASANG",
                alamat = "Jl. Contoh No. 1",
                tautanMaps = "https://www.google.com/maps/@3.33,99.15,17z"
            )
        }
        assertTrue(model.keadaan.value.adaPerubahan)
        model.simpan()
        val id = checkNotNull(model.keadaan.value.tersimpan)
        assertFalse(model.keadaan.value.adaPerubahan)
        val detail = DetailPelangganViewModel(repo, id).apply { muat() }.keadaan.value.pelanggan!!
        assertEquals(TitikLokasi(3.33, 99.15), detail.alamat.single().titik)
        assertEquals("6281299990001", detail.whatsapp)
    }

    @Test
    fun `alamat dibatasi lima dan tautan bukan Google Maps ditolak`() {
        val model = formulir()
        repeat(7) { model.tambahAlamat() }
        assertEquals(5, model.keadaan.value.isian.alamat.size)
        assertFalse(model.keadaan.value.bolehTambahAlamat)
        val kunci = model.keadaan.value.isian.alamat.first().kunci
        model.ubahAlamat(kunci) {
            it.copy(alamat = "Jl. A", tautanMaps = "https://www.openstreetmap.org/#map=17/3.3/99.1")
        }
        assertEquals(GalatKolom.TAUTAN_BUKAN_MAPS, model.keadaan.value.galat.alamat[kunci]?.second)
        model.hapusAlamat(kunci)
        assertEquals(4, model.keadaan.value.isian.alamat.size)
    }

    @Test
    fun `ubah pelanggan memuat data lama lalu menyimpan perubahan`() {
        val model = formulir("plg-contoh-02")
        assertFalse(model.keadaan.value.memuatAwal)
        assertFalse(model.keadaan.value.adaPerubahan)
        model.ubah { it.copy(namaUsaha = "Fotokopi Budi") }
        assertTrue(model.keadaan.value.adaPerubahan)
        model.simpan()
        assertEquals("plg-contoh-02", model.keadaan.value.tersimpan)
        val detail = DetailPelangganViewModel(repo, "plg-contoh-02").apply { muat() }.keadaan.value.pelanggan!!
        assertEquals("Fotokopi Budi", detail.namaUsaha)
    }

    @Test
    fun `ubah pelanggan yang tidak ada menampilkan galat awal`() {
        assertEquals("TIDAK_DITEMUKAN", formulir("plg-hilang").keadaan.value.galatAwal?.kode)
    }
}
