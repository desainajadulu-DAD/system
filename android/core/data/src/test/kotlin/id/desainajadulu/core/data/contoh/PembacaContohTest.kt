package id.desainajadulu.core.data.contoh

import id.desainajadulu.core.data.HasilData
import kotlinx.serialization.Serializable
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

class PembacaContohTest {
    @Serializable
    private data class Benda(val id: String)

    private val indeks =
        """
        {
          "catatan": "uji",
          "modul": {
            "uji": {
              "ambil": [
                { "nama": "ada", "jenis": "berhasil", "status": 200, "berkas": "uji/ada.json" },
                { "nama": "bidang-lebih", "jenis": "berhasil", "status": 200, "berkas": "uji/lebih.json" },
                { "nama": "tidak-boleh", "jenis": "galat", "status": 403, "berkas": "uji/galat.json" }
              ]
            }
          }
        }
        """.trimIndent()

    private val berkas =
        mapOf(
            "indeks-contoh.json" to indeks,
            "uji/ada.json" to """{ "id": "A-1" }""",
            "uji/lebih.json" to """{ "id": "A-1", "lain": 1 }""",
            "uji/galat.json" to """{ "kode": "AKSES_DITOLAK", "pesan": "Tidak boleh." }"""
        )

    private val pembaca = PembacaContoh { jalur -> berkas[jalur] }

    @Test
    fun `tanpa skenario memakai contoh berhasil pertama`() {
        assertEquals(HasilData.Berhasil(Benda("A-1")), pembaca.jawab("uji", "ambil", null, Benda.serializer()))
    }

    @Test
    fun `skenario galat menjadi HasilData Galat dengan status dari indeks`() {
        assertEquals(
            HasilData.Galat(status = 403, kode = "AKSES_DITOLAK", pesan = "Tidak boleh."),
            pembaca.jawab("uji", "ambil", "tidak-boleh", Benda.serializer())
        )
    }

    @Test(expected = IllegalStateException::class)
    fun `data contoh dengan bidang yang tidak ada di model Kotlin membuat tes gagal`() {
        pembaca.jawab("uji", "ambil", "bidang-lebih", Benda.serializer())
    }

    @Test
    fun `skenario yang tidak ada ditolak dengan pesan jelas`() {
        val galat =
            runCatching { pembaca.jawab("uji", "ambil", "hilang", Benda.serializer()) }.exceptionOrNull()
        assertTrue(galat is IllegalStateException)
        assertEquals("Skenario 'hilang' tidak ada di contoh uji/ambil.", galat?.message)
    }

    @Test
    fun `indeks yang tidak ada meminta menjalankan ekspor kontrak`() {
        val kosong = PembacaContoh { null }
        val galat = runCatching { kosong.daftar("uji", "ambil") }.exceptionOrNull()
        assertEquals(
            "Data contoh indeks-contoh.json tidak ditemukan. Jalankan `npm run kontrak:ekspor` di folder server.",
            galat?.message
        )
    }

    @Test
    fun `pembaca bawaan membaca indeks hasil ekspor kontrak dari sumber daya`() {
        val daftar = PembacaContoh().daftar("kesehatan", "periksaKesehatan")
        assertEquals(listOf("sehat", "basis-data-mati"), daftar.map { it.nama })
    }
}
