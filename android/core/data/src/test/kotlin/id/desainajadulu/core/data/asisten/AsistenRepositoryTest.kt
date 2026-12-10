package id.desainajadulu.core.data.asisten

import kotlinx.coroutines.flow.toList
import kotlinx.coroutines.test.runTest
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

class AsistenRepositoryTest {
    private val palsu = FakeAsistenRepository(jedaMs = 0)

    private suspend fun jawab(tanya: String): List<PotonganAsisten> =
        palsu.alirkan(listOf(PesanAsisten(PesanAsisten.PENGGUNA, tanya))).toList()

    private fun List<PotonganAsisten>.program(): String =
        filterIsInstance<PotonganAsisten.Teks>().joinToString("") { it.isi }

    @Test
    fun `ringkasan kasir memberi status dulu lalu angka dari data contoh tutup kasir`() = runTest {
        val hasil = jawab("Ringkasan kasir hari ini")
        assertEquals(PotonganAsisten.Status("Mengambil data kasir…"), hasil.first())
        val program = hasil.program()
        assertTrue(program.startsWith("root = Screen("))
        assertTrue("Rp 305.000" in program)
        assertTrue("-Rp 1.000" in program)
        assertTrue("Data contoh" in program)
    }

    @Test
    fun `pertanyaan pesanan memakai indikator kasir contoh`() = runTest {
        val program = jawab("Pesanan siap diambil").program()
        assertTrue("Siap diambil" in program)
        assertTrue("""Table(["Nomor"""" in program)
    }

    @Test
    fun `pencarian internet tanpa server menjelaskan batasnya, bukan mengarang harga`() = runTest {
        val program = jawab("Cari harga bahan di internet").program()
        assertTrue("hanya bisa saat aplikasi tersambung ke server" in program)
        assertTrue("Rp" !in program)
    }

    @Test
    fun `teks untuk OpenUI Lang di-escape`() {
        assertEquals(""""Toko \"Maju\""""", FakeAsistenRepository.lang("""Toko "Maju""""))
        assertEquals("-Rp 1.000", FakeAsistenRepository.rupiah(-1000))
        assertEquals("Rp 0", FakeAsistenRepository.rupiah(0))
    }

    @Test
    fun `baris NDJSON server diurai sesuai jenis`() {
        assertEquals(PotonganAsisten.Teks("root"), ApiAsistenRepository.uraiBaris("""{"jenis":"teks","isi":"root"}"""))
        assertEquals(
            PotonganAsisten.Status("Mencari di internet…"),
            ApiAsistenRepository.uraiBaris("""{"jenis":"status","isi":"Mencari di internet…"}""")
        )
        assertEquals(
            PotonganAsisten.Galat("Batas model gratis habis."),
            ApiAsistenRepository.uraiBaris("""{"jenis":"galat","pesan":"Batas model gratis habis."}""")
        )
        assertNull(ApiAsistenRepository.uraiBaris(""))
        assertNull(ApiAsistenRepository.uraiBaris("bukan json"))
        assertNull(ApiAsistenRepository.uraiBaris("""{"jenis":"lain"}"""))
    }

    @Test
    fun `permintaan Android menandai klien android`() {
        val json = id.desainajadulu.core.jaringan.KlienApi.json.encodeToString(
            PermintaanAsisten.serializer(),
            PermintaanAsisten(listOf(PesanAsisten(PesanAsisten.PENGGUNA, "Halo")), KLIEN_ANDROID)
        )
        assertTrue(""""klien":"android"""" in json)
    }
}
