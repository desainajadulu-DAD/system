package id.desainajadulu.core.data.penawaran

import id.desainajadulu.core.data.HasilData
import id.desainajadulu.core.data.contoh.JenisContoh
import id.desainajadulu.core.data.contoh.PembacaContoh
import kotlinx.coroutines.test.runTest
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

class PenawaranRepositoryTest {
    private val pembaca = PembacaContoh()
    private val kunci = "6f1c1f3e-2a0b-4c8e-9d65-0d7a3b1e9a10"

    private fun permintaanInquiry() =
        pembaca.bacaPermintaan("penawaran", "buatInquiry", "permintaan", PermintaanBuatInquiry.serializer())

    private fun isiContoh() =
        pembaca.bacaPermintaan("penawaran", "buatPenawaran", "permintaan", PermintaanBuatPenawaran.serializer()).isi

    private fun <T> berhasil(h: HasilData<T>): T = (h as HasilData.Berhasil).data

    // Tes kontrak sisi Android: setiap contoh penawaran harus bisa dibaca model Kotlin tanpa galat.
    @Test
    fun `semua contoh penawaran dari kontrak cocok dengan model Kotlin`() {
        listOf(
            "buatInquiry" to ResponsInquiry.serializer(),
            "detailInquiry" to ResponsInquiry.serializer(),
            "buatPenawaran" to ResponsPenawaran.serializer(),
            "detailPenawaran" to ResponsPenawaran.serializer(),
            "ubahPenawaran" to ResponsPenawaran.serializer(),
            "kirimPenawaran" to ResponsPenawaran.serializer(),
            "versiBaruPenawaran" to ResponsPenawaran.serializer(),
            "tautanBaruPenawaran" to ResponsPenawaran.serializer()
        ).forEach { (endpoint, serializer) ->
            val semua = pembaca.daftar("penawaran", endpoint).filter { it.jenis != JenisContoh.PERMINTAAN }
            assertTrue(endpoint, semua.isNotEmpty())
            semua.forEach { entri ->
                val hasil = pembaca.jawab("penawaran", endpoint, entri.nama, serializer)
                assertEquals(
                    "$endpoint/${entri.nama}",
                    entri.jenis == JenisContoh.BERHASIL,
                    hasil is HasilData.Berhasil
                )
            }
        }
        isiContoh()
        permintaanInquiry()
    }

    @Test
    fun `hitungan pratinjau sama dengan angka contoh dari server`() {
        val contoh = berhasil(pembaca.jawab("penawaran", "detailPenawaran", null, ResponsPenawaran.serializer()))
        val hitung = hitungPenawaran(isiContoh())
        assertEquals(contoh.penawaran.subtotalRp, hitung.subtotalRp)
        assertEquals(contoh.penawaran.totalRp, hitung.totalRp)
        assertEquals(contoh.penawaran.termin.map { it.nominalRp }, hitung.terminRp)
        assertEquals("pnw-PNW-2026-0012", contoh.penawaran.penawaranId)
    }

    @Test
    fun `termin dibulatkan ke bawah dan sisanya masuk termin terakhir`() {
        assertEquals(listOf(3_333L, 3_333L, 3_334L), bagiTermin(10_000, listOf(3_333, 3_333, 3_334)))
        assertEquals(listOf(33L, 67L), bagiTermin(100, listOf(3_333, 6_667)))
        assertEquals(listOf(100L), bagiTermin(100, listOf(SERATUS_PERSEN_BP)))
    }

    @Test
    fun `termin yang belum 100 persen tidak dibagi`() {
        val isi = isiContoh().let { it.copy(termin = it.termin.dropLast(1)) }
        assertTrue(hitungPenawaran(isi).terminRp.isEmpty())
    }

    @Test
    fun `alur inquiry, penawaran berdiskon, lalu kirim ditolak sampai disetujui`() = runTest {
        val repo = FakePenawaranRepository(sekarang = { "2026-12-14T10:00:00+07:00" })
        val inq = berhasil(repo.buatInquiry(permintaanInquiry())).inquiry
        assertEquals("Sari Wulandari", inq.pelanggan.nama)
        assertEquals(3, inq.item.size)

        val pnw = berhasil(repo.buatPenawaran(PermintaanBuatPenawaran(kunci, inq.id, isiContoh()))).penawaran
        assertEquals(StatusPenawaran.MENUNGGU_PERSETUJUAN_INTERNAL, pnw.status)
        assertFalse(pnw.bolehDikirim)
        assertEquals("DITAWARKAN", berhasil(repo.detailInquiry(inq.id)).inquiry.status)

        val kirim = repo.kirim(pnw.id, PermintaanTanpaIsi(kunci))
        assertEquals("PERSETUJUAN_BELUM_DISETUJUI", (kirim as HasilData.Galat).kode)
    }

    @Test
    fun `penawaran tanpa diskon bisa dikirim lalu terkunci dan punya versi baru`() = runTest {
        val repo = FakePenawaranRepository()
        val inq = berhasil(repo.buatInquiry(permintaanInquiry())).inquiry
        val isi = isiContoh().copy(diskon = null)
        val pnw = berhasil(repo.buatPenawaran(PermintaanBuatPenawaran(kunci, inq.id, isi))).penawaran
        assertTrue(pnw.bolehDikirim)
        assertNull(pnw.alasanTidakBisaDikirim)

        val terkirim = berhasil(repo.kirim(pnw.id, PermintaanTanpaIsi(kunci))).penawaran
        assertEquals(StatusPenawaran.TERKIRIM, terkirim.status)
        assertNotNull(terkirim.tautan)

        val ubah = repo.ubah(pnw.id, PermintaanUbahPenawaran(terkirim.versiData, isi))
        assertEquals("PENAWARAN_TERKUNCI", (ubah as HasilData.Galat).kode)

        val tautanBaru = berhasil(repo.tautanBaru(pnw.id, PermintaanTautanBaru(kunci, "Tautan bocor."))).penawaran
        assertNotNull(tautanBaru.tautan)
        assertTrue(tautanBaru.tautan?.url != terkirim.tautan?.url)

        val v2 = berhasil(repo.versiBaru(pnw.id, PermintaanTanpaIsi(kunci))).penawaran
        assertEquals(2, v2.versi)
        assertEquals(StatusPenawaran.DRAF, v2.status)
        assertEquals(terkirim.totalRp, v2.totalRp)
        // Id versi berganti, id penawaran tetap: dipakai saat membuat pesanan dan invoice (T-G2-01).
        assertTrue(v2.id != pnw.id)
        assertEquals(pnw.penawaranId, v2.penawaranId)
    }

    @Test
    fun `ubah dengan versi data lama ditolak`() = runTest {
        val repo = FakePenawaranRepository()
        val lama = berhasil(repo.detail("pnw-contoh-12")).penawaran
        val baru = berhasil(
            repo.ubah(lama.id, PermintaanUbahPenawaran(lama.versiData, isiDariPenawaran(lama)))
        ).penawaran
        assertEquals(lama.versiData + 1, baru.versiData)
        // Diskon tidak berubah, jadi persetujuannya tetap yang lama.
        assertEquals(lama.persetujuan, baru.persetujuan)
        val basi = repo.ubah(lama.id, PermintaanUbahPenawaran(lama.versiData, isiDariPenawaran(lama)))
        assertEquals("PENAWARAN_SUDAH_DIUBAH", (basi as HasilData.Galat).kode)
    }

    @Test
    fun `masa berlaku kosong menahan kiriman dengan alasan`() = runTest {
        val repo = FakePenawaranRepository()
        val inq = berhasil(repo.buatInquiry(permintaanInquiry())).inquiry
        val isi = isiContoh().copy(diskon = null, berlakuSampai = null)
        val pnw = berhasil(repo.buatPenawaran(PermintaanBuatPenawaran(kunci, inq.id, isi))).penawaran
        assertFalse(pnw.bolehDikirim)
        assertEquals("Isi masa berlaku penawaran dulu.", pnw.alasanTidakBisaDikirim)
    }

    @Test
    fun `draf inquiry kosong dikenali dan penyimpan memori menyimpan lalu menghapus`() {
        assertTrue(DrafInquiry().kosong)
        assertTrue(DrafInquiry(langkah = 2, kunciIdempotensi = "x").kosong)
        assertFalse(DrafInquiry(kebutuhan = "Neon box").kosong)
        val penyimpan = PenyimpanDrafMemori()
        penyimpan.simpan(DrafInquiry(kebutuhan = "Neon box"))
        assertEquals("Neon box", penyimpan.baca()?.kebutuhan)
        penyimpan.hapus()
        assertNull(penyimpan.baca())
    }
}
