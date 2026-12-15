package id.desainajadulu.core.data.pesanan

import id.desainajadulu.core.data.HasilData
import id.desainajadulu.core.data.contoh.JenisContoh
import id.desainajadulu.core.data.contoh.PembacaContoh
import kotlinx.coroutines.test.runTest
import kotlinx.serialization.json.Json
import kotlinx.serialization.json.jsonObject
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

class PerubahanOrderRepositoryTest {
    private val pembaca = PembacaContoh()

    private fun <T> berhasil(h: HasilData<T>): T = (h as HasilData.Berhasil).data

    // Tes kontrak sisi Android: setiap contoh perubahan order harus bisa dibaca model Kotlin tanpa galat.
    @Test
    fun `semua contoh perubahan order dari kontrak cocok dengan model Kotlin`() {
        listOf("bacaPerubahanOrder", "catatPerubahanOrder", "tindakanPerubahanOrder").forEach { endpoint ->
            val semua = pembaca.daftar(MODUL, endpoint).filter { it.jenis != JenisContoh.PERMINTAAN }
            assertTrue(endpoint, semua.isNotEmpty())
            semua.forEach { entri ->
                val hasil = pembaca.jawab(MODUL, endpoint, entri.nama, ResponsPerubahanOrder.serializer())
                assertEquals(
                    "$endpoint/${entri.nama}",
                    entri.jenis == JenisContoh.BERHASIL,
                    hasil is HasilData.Berhasil
                )
            }
        }
        pembaca.bacaPermintaan(MODUL, "catatPerubahanOrder", "permintaan", PermintaanCatatPerubahan.serializer())
        val nilai = pembaca.bacaPermintaan(
            MODUL,
            "tindakanPerubahanOrder",
            "nilai",
            PermintaanTindakanPerubahan.serializer()
        )
        assertEquals(TindakanPerubahan.NILAI_DAMPAK, nilai.tindakan)
        pembaca.bacaPermintaan(MODUL, "tindakanPerubahanOrder", "terapkan", PermintaanTindakanPerubahan.serializer())
    }

    @Test
    fun `kolom tindakan yang tidak dipakai tidak ikut terkirim`() {
        val teks = Json.encodeToString(
            PermintaanTindakanPerubahan.serializer(),
            PermintaanTindakanPerubahan(KUNCI, "prb-demo-0001", 4, TindakanPerubahan.TERAPKAN)
        )
        val kunci = Json.parseToJsonElement(teks).jsonObject.keys
        assertEquals(setOf("kunciIdempotensi", "perubahanId", "versiData", "tindakan"), kunci)
    }

    @Test
    fun `peran tanpa hak lihat pembayaran tidak menerima uang`() = runTest {
        val repo = FakePerubahanOrderRepository(pembaca, mapOf("bacaPerubahanOrder" to "tanpa-uang"))
        val data = berhasil(repo.baca(ID))
        assertNull(data.aktif?.revisi?.uang)
    }

    @Test
    fun `repositori palsu mengingat jawaban terakhir`() = runTest {
        val repo = FakePerubahanOrderRepository(pembaca)
        val awal = berhasil(repo.baca(ID))
        assertEquals(StatusPerubahan.DISETUJUI_PELANGGAN, awal.aktif?.status)
        assertFalse(awal.bolehDicatat)

        repo.tindakan(ID, PermintaanTindakanPerubahan(KUNCI, "prb-demo-0001", 4, TindakanPerubahan.TERAPKAN))
        val akhir = berhasil(repo.baca(ID))
        assertNull(akhir.aktif)
        assertEquals(StatusPerubahan.DITERAPKAN, akhir.riwayat.first().status)
    }

    @Test
    fun `skenario galat diteruskan apa adanya`() = runTest {
        val repo = FakePerubahanOrderRepository(pembaca, mapOf("tindakanPerubahanOrder" to "belum-disetujui"))
        val galat = repo.tindakan(
            ID,
            PermintaanTindakanPerubahan(KUNCI, "prb-demo-0001", 4, TindakanPerubahan.TERAPKAN)
        )
        assertEquals("PERSETUJUAN_BELUM_DISETUJUI", (galat as HasilData.Galat).kode)
        assertEquals(StatusPerubahan.DISETUJUI_PELANGGAN, berhasil(repo.baca(ID)).aktif?.status)
    }

    private companion object {
        const val MODUL = "perubahan-order"
        const val ID = "psn-demo-0001"
        const val KUNCI = "00000000-0000-4000-8000-000000000001"
    }
}
