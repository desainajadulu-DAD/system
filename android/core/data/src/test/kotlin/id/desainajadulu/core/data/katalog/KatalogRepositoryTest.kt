package id.desainajadulu.core.data.katalog

import id.desainajadulu.core.data.HasilData
import id.desainajadulu.core.data.contoh.JenisContoh
import id.desainajadulu.core.data.contoh.PembacaContoh
import kotlinx.coroutines.test.runTest
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

class KatalogRepositoryTest {
    private val pembaca = PembacaContoh()

    private fun permintaan(nama: String): PermintaanHitungHarga =
        pembaca.bacaPermintaan(MODUL, "hitungHarga", nama, PermintaanHitungHarga.serializer())

    private fun contohServer(skenario: String): HasilData<ResponsHitungHarga> =
        pembaca.jawab(MODUL, "hitungHarga", skenario, ResponsHitungHarga.serializer())

    // Tes kontrak sisi Android: setiap contoh di indeks harus bisa dibaca model Kotlin tanpa galat.
    @Test
    fun `semua contoh katalog dari kontrak cocok dengan model Kotlin`() = runTest {
        pembaca.daftar(MODUL, "daftarProduk").forEach { FakeKatalogRepository(skenarioDaftar = it.nama).daftarProduk() }
        pembaca.daftar(MODUL, "detailProduk").forEach {
            pembaca.jawab(MODUL, "detailProduk", it.nama, ResponsDetailProduk.serializer())
        }
        pembaca.daftar(MODUL, "hitungHarga").forEach {
            if (it.jenis == JenisContoh.PERMINTAAN) permintaan(it.nama) else contohServer(it.nama)
        }
    }

    @Test
    fun `daftar contoh memuat 18 produk dua jalur`() = runTest {
        val produk = (FakeKatalogRepository().daftarProduk() as HasilData.Berhasil).data.produk
        assertEquals(18, produk.size)
        assertEquals(12, produk.count { it.jalur == Jalur.CETAK })
        assertEquals(6, produk.count { it.jalur == Jalur.PROYEK })
    }

    @Test
    fun `detail palsu sama dengan contoh detail dan produk yang sama di daftar`() = runTest {
        val contoh = pembaca.jawab(MODUL, "detailProduk", null, ResponsDetailProduk.serializer())
        val detail = FakeKatalogRepository().detailProduk((contoh as HasilData.Berhasil).data.produk.id)
        assertEquals(contoh, detail)
    }

    @Test
    fun `detail produk yang tidak ada dijawab seperti contoh tidak ditemukan`() = runTest {
        val contoh = pembaca.jawab(MODUL, "detailProduk", "tidak-ditemukan", ResponsDetailProduk.serializer())
        assertEquals(contoh, FakeKatalogRepository().detailProduk("prd-tidak-ada"))
    }

    @Test
    fun `skenario akses ditolak membawa pesan dari server`() = runTest {
        val hasil = FakeKatalogRepository(skenarioDaftar = "akses-ditolak").daftarProduk() as HasilData.Galat
        assertEquals(403, hasil.status)
        assertEquals("AKSES_DITOLAK", hasil.kode)
    }

    // Kriteria TASK-022: harga yang tampil sama dengan hasil server untuk tabel contoh TASK-021.
    @Test
    fun `hitungan palsu sama persis dengan contoh server untuk tabel contoh TASK-021`() = runTest {
        val pasangan =
            mapOf(
                "permintaan-banner" to "banner",
                "permintaan-stiker" to "stiker",
                "permintaan-nota" to "nota",
                "permintaan-kaos-dtf" to "kaos-dtf-di-bawah-moq",
                "permintaan-paperbag" to "paperbag-lewat-penawaran",
                "permintaan-banner-tanpa-ukuran" to "banner-tanpa-ukuran"
            )
        pasangan.forEach { (namaPermintaan, namaHasil) ->
            val hasil = FakeKatalogRepository().hitungHarga(permintaan(namaPermintaan))
            assertEquals("$namaPermintaan → $namaHasil", contohServer(namaHasil), hasil)
        }
    }

    @Test
    fun `setiap contoh hasil hitungan punya contoh permintaannya`() {
        val hasil = pembaca.daftar(MODUL, "hitungHarga").filter { it.jenis != JenisContoh.PERMINTAAN }
        val permintaan = pembaca.daftar(MODUL, "hitungHarga").filter { it.jenis == JenisContoh.PERMINTAAN }
        assertEquals(hasil.size, permintaan.size)
        assertTrue(hasil.isNotEmpty())
    }

    @Test
    fun `skenario hitung mengunci jawaban untuk tinjauan layar`() = runTest {
        val hasil = FakeKatalogRepository(skenarioHitung = "nota").hitungHarga(permintaan("permintaan-banner"))
        assertEquals(contohServer("nota"), hasil)
    }

    private companion object {
        const val MODUL = "katalog"
    }
}
