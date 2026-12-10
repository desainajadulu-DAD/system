package id.desainajadulu.fitur.asisten.layar

import com.openui.compose.OpenUIActionEvent
import id.desainajadulu.core.data.asisten.AsistenRepository
import id.desainajadulu.core.data.asisten.PesanAsisten
import id.desainajadulu.core.data.asisten.PotonganAsisten
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.flowOf
import kotlinx.coroutines.test.UnconfinedTestDispatcher
import kotlinx.coroutines.test.resetMain
import kotlinx.coroutines.test.setMain
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Before
import org.junit.Test

@OptIn(ExperimentalCoroutinesApi::class)
class AsistenViewModelTest {
    private class RepoUji(var potongan: List<PotonganAsisten>) : AsistenRepository {
        val diterima = mutableListOf<List<PesanAsisten>>()

        override fun alirkan(riwayat: List<PesanAsisten>): Flow<PotonganAsisten> {
            diterima += riwayat
            return flowOf(*potongan.toTypedArray())
        }
    }

    @Before
    fun siapkan() = Dispatchers.setMain(UnconfinedTestDispatcher())

    @After
    fun bersihkan() = Dispatchers.resetMain()

    @Test
    fun `jawaban digabung dan riwayat dikirim balik apa adanya`() {
        val repo =
            RepoUji(
                listOf(
                    PotonganAsisten.Status("Mengambil…"),
                    PotonganAsisten.Teks("root = "),
                    PotonganAsisten.Teks("Screen([])")
                )
            )
        val model = AsistenViewModel(repo)
        model.kirim("Halo")
        model.kirim("Lagi")
        val pesan = model.keadaan.value.pesan
        assertEquals(listOf("Halo", "root = Screen([])", "Lagi", "root = Screen([])"), pesan.map { it.isi })
        assertEquals(listOf("pengguna", "asisten", "pengguna"), repo.diterima[1].map { it.peran })
        assertFalse(model.keadaan.value.mengalir)
        assertNull(model.keadaan.value.status)
    }

    @Test
    fun `galat ditampilkan dan jawaban kosong dibuang, coba lagi mengirim ulang`() {
        val repo = RepoUji(listOf(PotonganAsisten.Galat("Layanan AI sedang tidak bisa dihubungi.")))
        val model = AsistenViewModel(repo)
        model.kirim("Halo")
        assertEquals("Layanan AI sedang tidak bisa dihubungi.", model.keadaan.value.galat)
        assertEquals(listOf("Halo"), model.keadaan.value.pesan.map { it.isi })
        repo.potongan = listOf(PotonganAsisten.Teks("root = Screen([])"))
        model.cobaLagi()
        assertNull(model.keadaan.value.galat)
        assertEquals(listOf("Halo", "root = Screen([])"), model.keadaan.value.pesan.map { it.isi })
    }

    @Test
    fun `pesan kosong diabaikan`() {
        val repo = RepoUji(emptyList())
        AsistenViewModel(repo).kirim("   ")
        assertEquals(0, repo.diterima.size)
    }

    @Test
    fun `tombol jawaban melanjutkan obrolan dengan label yang tampil`() {
        val repo = RepoUji(listOf(PotonganAsisten.Teks("root = Screen([])")))
        val model = AsistenViewModel(repo)
        val tautan = model.tanganiAksi(OpenUIActionEvent.ContinueConversation("Lihat transaksi", null, null, null))
        assertNull(tautan)
        assertEquals("Lihat transaksi", model.keadaan.value.pesan.first().tampil)
    }

    @Test
    fun `tautan https dibuka di luar, jalur aplikasi ditangani layar, selain itu ditolak`() {
        val model = AsistenViewModel(RepoUji(emptyList()))
        assertEquals(
            PermintaanTautan.Luar("https://contoh.id"),
            model.tanganiAksi(OpenUIActionEvent.OpenUrl("https://contoh.id", null, null))
        )
        assertEquals(
            PermintaanTautan.Internal("/pesanan/A1"),
            model.tanganiAksi(OpenUIActionEvent.OpenUrl("/pesanan/A1", null, null))
        )
        assertEquals(
            PermintaanTautan.Ditolak,
            model.tanganiAksi(OpenUIActionEvent.OpenUrl("http://contoh.id", null, null))
        )
        assertEquals(PermintaanTautan.Ditolak, model.tanganiAksi(OpenUIActionEvent.OpenUrl("//jahat.id", null, null)))
        assertEquals(
            PermintaanTautan.Ditolak,
            model.tanganiAksi(OpenUIActionEvent.OpenUrl("javascript:alert(1)", null, null))
        )
    }
}
