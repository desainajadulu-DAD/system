package id.desainajadulu.fitur.pesanan.layar

import androidx.lifecycle.SavedStateHandle
import id.desainajadulu.core.data.pesanan.FakePesananRepository
import id.desainajadulu.core.data.pesanan.JalurPesanan
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.ExperimentalCoroutinesApi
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
class PesananViewModelTest {
    private val repo = FakePesananRepository { "2026-12-14T09:15:00+07:00" }

    @Before
    fun siapkan() = Dispatchers.setMain(UnconfinedTestDispatcher())

    @After
    fun bersihkan() = Dispatchers.resetMain()

    private fun DaftarPesananViewModel.nomor() = keadaan.value.pesanan.map { it.nomor }

    @Test
    fun `saringan PSN-09 dan pencarian tersimpan di SavedStateHandle lalu pulih di ViewModel baru`() {
        val penyimpan = SavedStateHandle()
        val model = DaftarPesananViewModel(penyimpan, repo, jedaCariMs = 0)
        model.muat()
        assertEquals(30, model.nomor().size)
        assertEquals(4, model.keadaan.value.penanggungJawab.size)

        model.pilihJalur(JalurPesanan.GABUNGAN)
        model.ubahTerlambat(true)
        assertEquals(listOf("PSN-2026-0003"), model.nomor())
        model.simpanPosisiGulir(5, 12)

        // ViewModel baru dari keadaan tersimpan, seperti setelah aplikasi dimatikan sistem.
        val pulih =
            DaftarPesananViewModel(SavedStateHandle(penyimpan.keys().associateWith { penyimpan.get<Any>(it) }), repo, 0)
        pulih.muat()
        assertEquals(JalurPesanan.GABUNGAN, pulih.saringan.value.jalur)
        assertTrue(pulih.saringan.value.hanyaTerlambat)
        assertEquals(listOf("PSN-2026-0003"), pulih.nomor())
        assertEquals(5 to 12, pulih.posisiGulir)

        pulih.hapusSaringan()
        assertFalse(pulih.saringan.value.aktif)
        assertEquals(30, pulih.nomor().size)
    }

    @Test
    fun `pencarian ditutup kembali ke indeks semula dan kata cari dikosongkan`() {
        val model = DaftarPesananViewModel(SavedStateHandle(), repo, jedaCariMs = 0)
        model.muat()
        model.bukaPencarian(indeksSekarang = 7)
        model.ubahKataCari("0029")
        assertEquals(listOf("PSN-2026-0029"), model.nomor())
        assertEquals(7, model.tutupPencarian())
        assertFalse(model.pencarianAktif.value)
        assertEquals("", model.saringan.value.cari)
        assertEquals(30, model.nomor().size)
    }

    @Test
    fun `segarkan memuat ulang tanpa mengosongkan daftar`() {
        val model = DaftarPesananViewModel(SavedStateHandle(), repo, jedaCariMs = 0)
        model.muat()
        model.segarkan()
        assertFalse(model.keadaan.value.menyegarkan)
        assertEquals(30, model.nomor().size)
    }

    @Test
    fun `detail memindahkan status, menyimpan catatan, dan galat versi memuat ulang`() {
        val model = DetailPesananViewModel("psn-0003", repo) { "kunci-tetap" }
        model.muat()
        assertEquals("PRODUKSI", model.keadaan.value.pesanan?.status)

        model.ubahStatus("QC")
        assertEquals("QC", model.keadaan.value.pesanan?.status)
        assertEquals(KabarPesanan.StatusDipindah("QC"), model.keadaan.value.kabar)
        assertNull(model.keadaan.value.mengirim)
        model.kabarDitampilkan()

        model.simpanCatatan("Kirim sore")
        assertEquals("Kirim sore", model.keadaan.value.pesanan?.catatan)
        assertEquals(KabarPesanan.CatatanDisimpan, model.keadaan.value.kabar)
    }

    @Test
    fun `transisi yang tidak ada di tindakan ditolak dan detail dimuat ulang`() {
        val model = DetailPesananViewModel("psn-0003", repo) { "kunci-tetap" }
        model.muat()
        model.ubahStatus("SELESAI")
        val kabar = model.keadaan.value.kabar as KabarPesanan.Gagal
        assertEquals("TRANSISI_STATUS_DITOLAK", kabar.galat.kode)
        assertEquals("PRODUKSI", model.keadaan.value.pesanan?.status)
    }

    @Test
    fun `pesanan yang tidak ada menampilkan galat tidak ditemukan`() {
        val model = DetailPesananViewModel("psn-9999", repo)
        model.muat()
        assertEquals("TIDAK_DITEMUKAN", model.keadaan.value.galat?.kode)
    }

    @Test
    fun `langkah berikutnya mengikuti jalur status dan melewati pelunasan bila lunas`() {
        assertEquals(listOf("QC", "MENUNGGU_PELUNASAN", "SIAP_DISERAHKAN", "SELESAI"), langkahBerikutnya("PRODUKSI", 1))
        assertEquals(listOf("QC", "SIAP_DISERAHKAN", "SELESAI"), langkahBerikutnya("PERBAIKAN", 0))
        assertTrue(langkahBerikutnya("DIBATALKAN", null).isEmpty())
        assertTrue(langkahBerikutnya("SELESAI", 0).isEmpty())
    }
}
