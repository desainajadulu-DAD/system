package id.desainajadulu.core.data.absensi

import id.desainajadulu.core.data.HasilData
import id.desainajadulu.core.data.contoh.JenisContoh
import id.desainajadulu.core.data.contoh.PembacaContoh
import java.time.OffsetDateTime
import kotlinx.coroutines.test.runTest
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

class AbsensiRepositoryTest {
    private val pembaca = PembacaContoh()
    private val jam = OffsetDateTime.parse("2026-12-15T08:12:30+07:00")

    private fun repo(skenario: Map<String, String> = emptyMap()) = FakeAbsensiRepository(pembaca, skenario) { jam }

    private fun <T> berhasil(h: HasilData<T>): T = (h as HasilData.Berhasil).data

    private fun kodeGalat(h: HasilData<*>): String = (h as HasilData.Galat).kode

    private fun kunci(n: Int) = "00000000-0000-4000-8000-00000000000$n"

    private fun absen(n: Int, jenis: String = JenisAbsen.MASUK, akurasi: Double = 10.0, spkId: String? = null) =
        PermintaanAbsen(kunci(n), jenis, LokasiPerangkat(-6.2, 106.8, akurasi), spkId, "a".repeat(200))

    @Test
    fun `semua contoh absensi dari kontrak cocok dengan model Kotlin`() {
        mapOf(
            "hariIniAbsensi" to ResponsAbsensi.serializer(),
            "privasiAbsensi" to ResponsAbsensi.serializer(),
            "absen" to ResponsAbsensi.serializer(),
            "riwayatAbsensi" to ResponsRiwayatAbsensi.serializer()
        ).forEach { (endpoint, serializer) ->
            val semua = pembaca.daftar("absensi", endpoint).filter { it.jenis != JenisContoh.PERMINTAAN }
            assertTrue(endpoint, semua.isNotEmpty())
            semua.forEach { pembaca.jawab("absensi", endpoint, it.nama, serializer) }
        }
        listOf("permintaan", "permintaan-proyek").forEach {
            pembaca.bacaPermintaan("absensi", "absen", it, PermintaanAbsen.serializer())
        }
        pembaca.bacaPermintaan("absensi", "privasiAbsensi", "permintaan", PermintaanPrivasiAbsensi.serializer())
    }

    @Test
    fun `tindakan palsu sama dengan tindakan di data contoh kontrak`() {
        listOf("belum-setuju", "belum-absen", "sudah-masuk", "libur").forEach { nama ->
            val h = berhasil(pembaca.jawab("absensi", "hariIniAbsensi", nama, ResponsAbsensi.serializer())).absensi
            assertEquals(nama, h.tindakan, FakeAbsensiRepository.susunTindakan(h).tindakan)
        }
    }

    @Test
    fun `absen terkunci sampai pemberitahuan privasi disetujui`() = runTest {
        val r = repo()
        val awal = berhasil(r.hariIni()).absensi
        assertFalse(awal.privasi.disetujui)
        assertNull(awal.absenBerikutnya)
        assertEquals("PRIVASI_ABSENSI_BELUM_DISETUJUI", kodeGalat(r.absen(absen(1))))
        val setuju = berhasil(r.setujuiPrivasi(PermintaanPrivasiAbsensi(kunci(2), awal.privasi.versi))).absensi
        assertTrue(setuju.privasi.disetujui)
        assertEquals(JenisAbsen.MASUK, setuju.absenBerikutnya)
        assertEquals("VALIDASI_GAGAL", kodeGalat(r.setujuiPrivasi(PermintaanPrivasiAbsensi(kunci(3), "lama"))))
    }

    @Test
    fun `masuk lalu pulang, masing-masing sekali, terlambat dihitung dari jam masuk`() = runTest {
        val r = repo()
        r.setujuiPrivasi(PermintaanPrivasiAbsensi(kunci(1), berhasil(r.hariIni()).absensi.privasi.versi))
        assertEquals("TRANSISI_TIDAK_SAH", kodeGalat(r.absen(absen(2, JenisAbsen.PULANG))))
        val masuk = berhasil(r.absen(absen(3))).absensi
        assertEquals(12, masuk.masuk?.terlambatMenit)
        assertEquals(JenisAbsen.PULANG, masuk.absenBerikutnya)
        assertEquals(masuk, berhasil(r.absen(absen(3))).absensi)
        assertEquals("ABSEN_SUDAH_TERCATAT", kodeGalat(r.absen(absen(4))))
        val pulang = berhasil(r.absen(absen(5, JenisAbsen.PULANG))).absensi
        assertNull(pulang.pulang?.terlambatMenit)
        assertNull(pulang.absenBerikutnya)
    }

    @Test
    fun `lokasi kurang akurat, SPK asing, dan di luar area ditolak`() = runTest {
        val r = repo()
        r.setujuiPrivasi(PermintaanPrivasiAbsensi(kunci(1), berhasil(r.hariIni()).absensi.privasi.versi))
        assertEquals("VALIDASI_GAGAL", kodeGalat(r.absen(absen(2, akurasi = AKURASI_MAKS_METER + 1))))
        assertEquals("VALIDASI_GAGAL", kodeGalat(r.absen(absen(3, spkId = "spk-lain"))))
        val proyek = berhasil(r.absen(absen(4, spkId = "spk-demo-0007"))).absensi
        assertEquals(JenisLokasiAbsen.PROYEK, proyek.masuk?.lokasi?.jenis)
        assertEquals("SPK-DEMO-0007", proyek.masuk?.lokasi?.spkNomor)
        assertEquals("ABSEN_DI_LUAR_AREA", kodeGalat(repo(mapOf("absen" to "di-luar-area")).absen(absen(5))))
    }

    @Test
    fun `riwayat bulan contoh, bulan lain kosong, format salah ditolak`() = runTest {
        val r = repo()
        val desember = berhasil(r.riwayat(null))
        assertEquals("2026-12", desember.bulan)
        assertTrue(desember.hari.any { it.status == StatusHariAbsen.TERLAMBAT && (it.terlambatMenit ?: 0) > 0 })
        assertEquals("2026-10", berhasil(r.riwayat("2026-10")).bulan)
        assertTrue(berhasil(r.riwayat("2026-10")).hari.isEmpty())
        assertEquals("VALIDASI_GAGAL", kodeGalat(r.riwayat("2026-13")))
    }

    @Test
    fun `hari libur menutup kedua tombol absen`() = runTest {
        val libur = berhasil(repo(mapOf("hariIniAbsensi" to "libur")).hariIni()).absensi
        assertTrue(libur.libur)
        assertNull(libur.absenBerikutnya)
    }
}
