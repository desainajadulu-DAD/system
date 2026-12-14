package id.desainajadulu.core.data.pesanan

import id.desainajadulu.core.data.HasilData
import id.desainajadulu.core.data.contoh.PembacaContoh
import kotlinx.coroutines.test.runTest
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

class PesananRepositoryTest {
    private val pembaca = PembacaContoh()
    private val waktu = "2026-12-14T09:15:00+07:00"

    private fun repo(skenario: Map<String, String> = emptyMap()) = FakePesananRepository(pembaca, skenario) { waktu }

    private fun <T> berhasil(hasil: HasilData<T>): T = (hasil as HasilData.Berhasil).data

    private suspend fun FakePesananRepository.nomor(saringan: SaringanPesanan) =
        berhasil(daftar(saringan)).pesanan.map { it.nomor }

    // Tes kontrak sisi Android: setiap contoh pesanan harus bisa dibaca model Kotlin tanpa galat.
    @Test
    fun `semua contoh pesanan dari kontrak cocok dengan model Kotlin`() {
        val modul = "pesanan"
        pembaca.bacaPermintaan(modul, "ubahStatusPesanan", "permintaan", PermintaanUbahStatusPesanan.serializer())
        pembaca.bacaPermintaan(modul, "ubahCatatanPesanan", "permintaan", PermintaanUbahCatatanPesanan.serializer())
        listOf(
            "daftarPesanan" to ResponsDaftarPesanan.serializer(),
            "detailPesanan" to ResponsPesanan.serializer(),
            "ubahStatusPesanan" to ResponsPesanan.serializer(),
            "ubahCatatanPesanan" to ResponsPesanan.serializer()
        ).forEach { (endpoint, serializer) ->
            pembaca.daftar(modul, endpoint).filter { it.jenis.name != "PERMINTAAN" }.forEach {
                pembaca.jawab(modul, endpoint, it.nama, serializer)
            }
        }
    }

    @Test
    fun `saringan PSN-09 menyaring status, jalur, penanggung jawab, tenggat, terlambat, dan kata`() = runTest {
        val r = repo()
        assertEquals(30, r.nomor(SaringanPesanan()).size)
        assertEquals(listOf("PSN-2026-0004", "PSN-2026-0014", "PSN-2026-0024"), r.nomor(SaringanPesanan(status = "QC")))
        assertEquals(10, r.nomor(SaringanPesanan(jalur = JalurPesanan.GABUNGAN)).size)
        assertTrue(r.nomor(SaringanPesanan(penanggungJawabId = "stf-rina")).contains("PSN-2026-0001"))
        assertEquals(listOf("PSN-2026-0004"), r.nomor(SaringanPesanan(tenggat = SaringanTenggat.HARI_INI)))
        assertEquals(7, r.nomor(SaringanPesanan(tenggat = SaringanTenggat.MINGGU_INI)).size)
        assertEquals(
            listOf("PSN-2026-0001", "PSN-2026-0002", "PSN-2026-0003"),
            r.nomor(SaringanPesanan(hanyaTerlambat = true))
        )
        assertEquals(listOf("PSN-2026-0003"), r.nomor(SaringanPesanan(jalur = "GABUNGAN", hanyaTerlambat = true)))
        assertEquals(listOf("PSN-2026-0029"), r.nomor(SaringanPesanan(cari = "0029")))
    }

    @Test
    fun `detail contoh lengkap dan detail tersusun untuk pesanan lain`() = runTest {
        val r = repo()
        val kaya = berhasil(r.detail("psn-0003")).pesanan
        assertEquals(2, kaya.pekerjaan.size)
        assertEquals("QC", kaya.tindakan.first().statusTujuan)

        val lain = berhasil(r.detail("psn-0006")).pesanan
        assertEquals("PERBAIKAN", lain.riwayat.last().status)
        assertEquals(2, lain.pekerjaan.size)
        assertEquals(listOf("QC", null), lain.tindakan.map { it.statusTujuan })

        val selesai = berhasil(r.detail("psn-0009")).pesanan
        assertTrue(selesai.tindakan.isEmpty())
        assertEquals(0L, selesai.pembayaran?.sisaRp)
    }

    @Test
    fun `ubah status mengikuti tindakan, menaikkan versi, dan mencatat riwayat`() = runTest {
        val r = repo()
        val awal = berhasil(r.detail("psn-0003")).pesanan
        val baru = berhasil(r.ubahStatus("psn-0003", PermintaanUbahStatusPesanan("k-1", "QC", awal.versi))).pesanan
        assertEquals("QC", baru.status)
        assertEquals(awal.versi + 1, baru.versi)
        assertEquals(waktu, baru.riwayat.last().pada)
        // Sisa belum nol, jadi lulus QC menuju menunggu pelunasan.
        assertEquals(listOf("MENUNGGU_PELUNASAN", "PERBAIKAN", null), baru.tindakan.map { it.statusTujuan })
        assertEquals("QC", berhasil(r.daftar(SaringanPesanan(cari = "0003"))).pesanan.single().status)
    }

    @Test
    fun `transisi di luar tindakan dan versi lama ditolak`() = runTest {
        val r = repo()
        val versi = berhasil(r.detail("psn-0003")).pesanan.versi
        val lompat = r.ubahStatus("psn-0003", PermintaanUbahStatusPesanan("k-2", "SELESAI", versi))
        assertEquals("TRANSISI_STATUS_DITOLAK", (lompat as HasilData.Galat).kode)
        val usang = r.ubahStatus("psn-0003", PermintaanUbahStatusPesanan("k-3", "QC", versi - 1))
        assertEquals("PESANAN_SUDAH_BERUBAH", (usang as HasilData.Galat).kode)
    }

    @Test
    fun `catatan tersimpan dan skenario peran tanpa pembayaran`() = runTest {
        val r = repo()
        val versi = berhasil(r.detail("psn-0001")).pesanan.versi
        val baru = berhasil(r.ubahCatatan("psn-0001", PermintaanUbahCatatanPesanan("  Kirim sore  ", versi))).pesanan
        assertEquals("Kirim sore", baru.catatan)

        val desainer = berhasil(repo(mapOf("detailPesanan" to "tanpa-pembayaran")).detail("psn-0003")).pesanan
        assertNull(desainer.pembayaran)
        assertNull(desainer.totalRp)
        assertTrue(desainer.tindakan.isEmpty())
        val ditolak = repo(mapOf("ubahStatusPesanan" to "akses-ditolak")).ubahStatus(
            "psn-0003",
            PermintaanUbahStatusPesanan("k-4", "QC", versi)
        )
        assertEquals("AKSES_DITOLAK", (ditolak as HasilData.Galat).kode)
    }
}
