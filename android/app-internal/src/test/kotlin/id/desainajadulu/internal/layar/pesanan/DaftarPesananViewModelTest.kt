package id.desainajadulu.internal.layar.pesanan

import androidx.lifecycle.SavedStateHandle
import id.desainajadulu.core.desain.komponen.StatusPesanan
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

/** Keadaan daftar pesanan tersimpan di SavedStateHandle agar pulih setelah proses dimatikan. */
class DaftarPesananViewModelTest {
    @Test
    fun `keadaan awal tanpa saringan dan pencarian`() {
        val model = DaftarPesananViewModel(SavedStateHandle())
        assertNull(model.saringan.value)
        assertFalse(model.pencarianAktif.value)
        assertEquals("", model.kataCari.value)
        assertEquals(0 to 0, model.posisiGulir)
    }

    @Test
    fun `saringan dan posisi gulir tersimpan di SavedStateHandle`() {
        val penyimpan = SavedStateHandle()
        DaftarPesananViewModel(penyimpan).apply {
            pilihSaringan(StatusPesanan.QC)
            simpanPosisiGulir(12, 30)
        }

        val pulih = DaftarPesananViewModel(penyimpan)

        assertEquals(StatusPesanan.QC, pulih.saringan.value)
        assertEquals(12 to 30, pulih.posisiGulir)
    }

    @Test
    fun `menutup pencarian mengosongkan kata dan mengembalikan posisi sebelum mencari`() {
        val model = DaftarPesananViewModel(SavedStateHandle())
        model.bukaPencarian(indeksSekarang = 25)
        model.ubahKataCari("CONTOH-040")
        assertTrue(model.pencarianAktif.value)

        val posisi = model.tutupPencarian()

        assertEquals(25, posisi)
        assertFalse(model.pencarianAktif.value)
        assertEquals("", model.kataCari.value)
    }
}
