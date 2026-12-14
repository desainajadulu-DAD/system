package id.desainajadulu.core.data.pesanan

import id.desainajadulu.core.data.HasilData
import id.desainajadulu.core.data.contoh.JenisContoh
import id.desainajadulu.core.data.contoh.PembacaContoh
import java.time.LocalDate
import kotlinx.coroutines.test.runTest
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertSame
import org.junit.Assert.assertTrue
import org.junit.Test

class PesananRepositoryTest {
    private val pembaca = PembacaContoh()
    private val hariIni = LocalDate.parse("2026-12-14")

    private fun repo(peran: String? = "ADMIN", skenario: Map<String, String> = emptyMap()) =
        FakePesananRepository(pembaca, peran, skenario, hariIni = {
            hariIni
        }, sekarang = { "2026-12-14T12:00:00+07:00" })

    private fun <T> berhasil(h: HasilData<T>): T = (h as HasilData.Berhasil).data

    private suspend fun FakePesananRepository.nomor(kueri: KueriDaftarPesanan = KueriDaftarPesanan()) =
        berhasil(daftar(kueri)).pesanan.map { it.nomor }

    private fun kunci(n: Int) = "00000000-0000-4000-8000-00000000000$n"

    // Tes kontrak sisi Android: setiap contoh pesanan harus bisa dibaca model Kotlin tanpa galat.
    @Test
    fun `semua contoh pesanan dari kontrak cocok dengan model Kotlin`() {
        listOf(
            "daftarPesanan" to ResponsDaftarPesanan.serializer(),
            "detailPesanan" to ResponsPesanan.serializer(),
            "tindakanPesanan" to ResponsPesanan.serializer(),
            "ubahCatatanPesanan" to ResponsPesanan.serializer()
        ).forEach { (endpoint, serializer) ->
            val semua = pembaca.daftar("pesanan", endpoint).filter { it.jenis != JenisContoh.PERMINTAAN }
            assertTrue(endpoint, semua.isNotEmpty())
            semua.forEach { entri ->
                val hasil = pembaca.jawab("pesanan", endpoint, entri.nama, serializer)
                assertEquals(
                    "$endpoint/${entri.nama}",
                    entri.jenis == JenisContoh.BERHASIL,
                    hasil is HasilData.Berhasil
                )
            }
        }
        pembaca.bacaPermintaan("pesanan", "tindakanPesanan", "permintaan", PermintaanTindakanPesanan.serializer())
        pembaca.bacaPermintaan("pesanan", "ubahCatatanPesanan", "permintaan", PermintaanUbahCatatan.serializer())
    }

    @Test
    fun `saringan PSN-09 menyaring status, jalur, penanggung jawab, tenggat, terlambat, dan kata`() = runTest {
        val r = repo()
        val aktif = r.nomor()
        assertFalse("tanpa saringan status tidak memuat yang ditutup", aktif.isEmpty())
        assertEquals(listOf("PSN-DEMO-0001", "PSN-DEMO-0002"), r.nomor(KueriDaftarPesanan(terlambat = true)).sorted())
        assertTrue(r.nomor(KueriDaftarPesanan(jalur = JalurPesanan.PROYEK)).contains("PSN-DEMO-0003"))
        assertEquals(listOf("PSN-DEMO-0005"), r.nomor(KueriDaftarPesanan(status = "MENUNGGU_DP")))
        assertEquals(listOf("PSN-DEMO-0006"), r.nomor(KueriDaftarPesanan(tenggat = SaringanTenggat.HARI_INI)))
        assertTrue(
            r.nomor(KueriDaftarPesanan(penanggungJawab = "pgn-demo-bima")).all {
                it in
                    setOf("PSN-DEMO-0002", "PSN-DEMO-0004")
            }
        )
        assertEquals(listOf("PSN-DEMO-0002"), r.nomor(KueriDaftarPesanan(cari = "putri")))
    }

    @Test
    fun `Desainer tidak menerima angka uang dan tindakan`() = runTest {
        val r = repo("DESAINER")
        assertTrue(berhasil(r.daftar(KueriDaftarPesanan())).pesanan.all { it.pembayaran == null })
        val d = berhasil(r.detail("psn-demo-0003")).pesanan
        assertNull(d.pembayaran)
        assertTrue(d.pekerjaan.flatMap { it.item }.all { it.subtotalRp == null })
        assertTrue(d.tindakan.isEmpty())
        assertFalse(d.bolehUbahCatatan)
    }

    @Test
    fun `lulus QC memindahkan pekerjaan cetak dan daftar ikut berubah`() = runTest {
        val r = repo()
        val lama = berhasil(r.detail("psn-demo-0003")).pesanan
        val p = PermintaanTindakanPesanan(kunci(1), lama.versiData, "LULUS_QC", "pkj-demo-0003-cetak", null)

        val baru = berhasil(r.tindakan(lama.id, p)).pesanan

        assertEquals("MENUNGGU_PELUNASAN", baru.pekerjaan.first { it.jalur == "CETAK" }.status)
        assertEquals("PRODUKSI", baru.status)
        assertEquals(lama.versiData + 1, baru.versiData)
        assertTrue(baru.tindakan.none { it.kode == "LULUS_QC" })
        val ringkas = berhasil(r.daftar(KueriDaftarPesanan())).pesanan.first { it.id == lama.id }
        assertEquals("MENUNGGU_PELUNASAN", ringkas.pekerjaan.first { it.jalur == "CETAK" }.status)
    }

    @Test
    fun `ketukan ganda dengan kunci sama hanya dijalankan sekali`() = runTest {
        val r = repo()
        val lama = berhasil(r.detail("psn-demo-0003")).pesanan
        val p = PermintaanTindakanPesanan(kunci(2), lama.versiData, "LULUS_QC", "pkj-demo-0003-cetak", null)

        val pertama = r.tindakan(lama.id, p)
        val kedua = r.tindakan(lama.id, p)

        assertSame(pertama, kedua)
        assertEquals(lama.versiData + 1, berhasil(r.detail(lama.id)).pesanan.versiData)
    }

    @Test
    fun `tindakan ditolak bila DP belum terverifikasi, versi lama, atau bukan transisi sah`() = runTest {
        val r = repo()
        val dp = berhasil(r.detail("psn-demo-0005")).pesanan
        val mulai = PermintaanTindakanPesanan(kunci(3), dp.versiData, "MULAI_DESAIN", null, null)
        assertEquals("DP_BELUM_TERVERIFIKASI", (r.tindakan(dp.id, mulai) as HasilData.Galat).kode)
        val usang = mulai.copy(kunciIdempotensi = kunci(4), versiData = dp.versiData - 1)
        assertEquals("PESANAN_SUDAH_DIUBAH", (r.tindakan(dp.id, usang) as HasilData.Galat).kode)
        val tutup = mulai.copy(kunciIdempotensi = kunci(5), kode = "TUTUP_PESANAN")
        assertEquals("TRANSISI_TIDAK_SAH", (r.tindakan(dp.id, tutup) as HasilData.Galat).kode)
        val batalTanpaAlasan = mulai.copy(kunciIdempotensi = kunci(6), kode = "AJUKAN_PEMBATALAN", alasan = " ")
        assertEquals("VALIDASI_GAGAL", (r.tindakan(dp.id, batalTanpaAlasan) as HasilData.Galat).kode)
    }

    @Test
    fun `peran tanpa hak tindakan ditolak walau memanggil langsung`() = runTest {
        val r = repo("MANAGER")
        val d = berhasil(r.detail("psn-demo-0003")).pesanan
        assertTrue(d.tindakan.isEmpty())
        val p = PermintaanTindakanPesanan(kunci(7), d.versiData, "LULUS_QC", "pkj-demo-0003-cetak", null)
        assertEquals("AKSES_DITOLAK", (r.tindakan(d.id, p) as HasilData.Galat).kode)
    }

    @Test
    fun `ubah catatan menyimpan teks dan menaikkan versi`() = runTest {
        val r = repo()
        val d = berhasil(r.detail("psn-demo-0005")).pesanan
        val baru = berhasil(r.ubahCatatan(d.id, PermintaanUbahCatatan(kunci(8), d.versiData, "  Kirim sore "))).pesanan
        assertEquals("Kirim sore", baru.catatan)
        assertEquals(d.versiData + 1, baru.versiData)
        assertEquals("Kirim sore", berhasil(r.detail(d.id)).pesanan.catatan)
    }

    @Test
    fun `pesanan tanpa berkas detail dirakit dari ringkasannya`() = runTest {
        val d = berhasil(repo().detail("psn-demo-0001")).pesanan
        assertEquals("PSN-DEMO-0001", d.nomor)
        assertEquals(d.pembayaran?.totalRp, d.pekerjaan.flatMap { it.item }.sumOf { it.subtotalRp ?: 0 })
        assertEquals("TIDAK_DITEMUKAN", (repo().detail("tidak-ada") as HasilData.Galat).kode)
    }
}
