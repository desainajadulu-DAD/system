package id.desainajadulu.core.data.pembayaran

import id.desainajadulu.core.data.HasilData
import java.nio.file.Files
import kotlinx.coroutines.test.runTest
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

class AntreanBuktiTest {
    private val foto = byteArrayOf(1, 2, 3)

    /** Pengirim palsu yang menjawab sesuai urutan [jawaban], lalu berhasil. */
    private class PengirimUrut(vararg jawaban: HasilData<Unit>) : PengirimBukti {
        private val sisa = ArrayDeque(jawaban.toList())
        var jumlahKirim = 0

        override suspend fun kirim(jenis: JenisBukti, targetId: String, isi: ByteArray, tipe: String): HasilData<Unit> {
            jumlahKirim++
            return sisa.removeFirstOrNull() ?: HasilData.Berhasil(Unit)
        }
    }

    @Test
    fun `unggahan gagal karena jaringan dikirim ulang sampai berhasil`() = runTest {
        val penyimpanan = PenyimpananAntreanBuktiMemori()
        val pengirim =
            PengirimUrut(HasilData.Galat(0, "JARINGAN_GAGAL", null), HasilData.Galat(503, "GALAT_INTERNAL", null))
        val antrean = AntreanBukti(penyimpanan, pengirim) { "a" }
        antrean.tambah(JenisBukti.PEMBAYARAN, "byr-1", foto, "image/jpeg")

        assertEquals(HasilPutaran.ULANGI, antrean.kirimSemua())
        assertEquals(1, antrean.daftar().single().percobaan)
        assertEquals(HasilPutaran.ULANGI, antrean.kirimSemua())
        assertEquals(HasilPutaran.SELESAI, antrean.kirimSemua())
        assertTrue(antrean.daftar().isEmpty())
        assertNull("isi foto dihapus setelah terkirim", penyimpanan.bacaIsi("bukti-a"))
        assertEquals(3, pengirim.jumlahKirim)
    }

    @Test
    fun `penolakan permanen tidak dikirim ulang dan pesannya disimpan`() = runTest {
        val pengirim =
            PengirimUrut(HasilData.Galat(413, "BERKAS_TERLALU_BESAR", "Ukuran foto melebihi batas unggahan."))
        val antrean = AntreanBukti(PenyimpananAntreanBuktiMemori(), pengirim) { "b" }
        antrean.tambah(JenisBukti.PEMBAYARAN, "byr-1", foto, "image/jpeg")

        assertEquals(HasilPutaran.SELESAI, antrean.kirimSemua())
        assertEquals("Ukuran foto melebihi batas unggahan.", antrean.daftar().single().galatPermanen)
        antrean.kirimSemua()
        assertEquals(1, pengirim.jumlahKirim)
        antrean.buang("b")
        assertTrue(antrean.daftar().isEmpty())
    }

    @Test
    fun `antrean berkas bertahan setelah aplikasi dibuka ulang`() = runTest {
        val folder = Files.createTempDirectory("antrean").toFile()
        AntreanBukti(PenyimpananAntreanBuktiBerkas(folder), PengirimUrut()) { "c" }
            .tambah(JenisBukti.REFUND, "rfd-1", foto, "image/png")

        val dibukaUlang = AntreanBukti(PenyimpananAntreanBuktiBerkas(folder), PengirimUrut())
        assertEquals(listOf("rfd-1"), dibukaUlang.tertundaUntuk("rfd-1").map { it.targetId })
        assertEquals(HasilPutaran.SELESAI, dibukaUlang.kirimSemua())
        assertTrue(dibukaUlang.daftar().isEmpty())
        folder.deleteRecursively()
    }

    @Test(expected = IllegalArgumentException::class)
    fun `tipe berkas selain foto ditolak sebelum masuk antrean`() = runTest {
        AntreanBukti(
            PenyimpananAntreanBuktiMemori(),
            PengirimUrut()
        ).tambah(JenisBukti.PEMBAYARAN, "byr-1", foto, "application/pdf")
    }
}
