package id.desainajadulu.core.data.desain

import id.desainajadulu.core.data.HasilData
import id.desainajadulu.core.data.contoh.JenisContoh
import id.desainajadulu.core.data.contoh.PembacaContoh
import kotlinx.coroutines.test.runTest
import kotlinx.serialization.json.Json
import kotlinx.serialization.json.JsonElement
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.jsonObject
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertSame
import org.junit.Assert.assertTrue
import org.junit.Test

class DesainRepositoryTest {
    private val pembaca = PembacaContoh()
    private var nomorId = 0

    private fun repo(peran: String? = "DESAINER", skenario: Map<String, String> = emptyMap()) =
        FakeDesainRepository(pembaca, peran, skenario, sekarang = { "2026-12-14T12:00:00+07:00" }, buatId = {
            "id${++nomorId}"
        })

    private fun <T> berhasil(h: HasilData<T>): T = (h as HasilData.Berhasil).data

    private fun kodeGalat(h: HasilData<*>): String = (h as HasilData.Galat).kode

    private fun kunci(n: Int) = "00000000-0000-4000-8000-00000000000$n"

    // Tes kontrak sisi Android: setiap contoh desain harus bisa dibaca model Kotlin tanpa galat.
    @Test
    fun `semua contoh desain dari kontrak cocok dengan model Kotlin`() {
        val respons = mapOf(
            "antreanDesain" to ResponsAntreanDesain.serializer(),
            "detailDesain" to ResponsDesain.serializer(),
            "buatVersiDesain" to ResponsDesain.serializer(),
            "unggahBerkasDesain" to ResponsDesain.serializer(),
            "tindakanDesain" to ResponsDesain.serializer(),
            "siapCetakDesain" to ResponsDesain.serializer()
        )
        respons.forEach { (endpoint, serializer) ->
            val semua = pembaca.daftar("desain", endpoint).filter { it.jenis != JenisContoh.PERMINTAAN }
            assertTrue(endpoint, semua.isNotEmpty())
            semua.forEach { pembaca.jawab("desain", endpoint, it.nama, serializer) }
        }
        pembaca.bacaPermintaan("desain", "buatVersiDesain", "permintaan", PermintaanVersiDesain.serializer())
        pembaca.bacaPermintaan("desain", "tindakanDesain", "permintaan", PermintaanTindakanDesain.serializer())
        pembaca.bacaPermintaan("desain", "siapCetakDesain", "permintaan", PermintaanSiapCetak.serializer())
    }

    @Test
    fun `tindakan yang dihitung repositori palsu sama dengan data contoh kontrak`() {
        listOf("berhasil", "baru", "melebihi-jatah", "siap-cetak", "final").forEach { nama ->
            val d = berhasil(pembaca.jawab("desain", "detailDesain", nama, ResponsDesain.serializer())).desain
            assertEquals(nama, d.tindakan, FakeDesainRepository.hitungTindakan(d))
        }
        listOf("buatVersiDesain", "unggahBerkasDesain").forEach { endpoint ->
            val d = berhasil(pembaca.jawab("desain", endpoint, null, ResponsDesain.serializer())).desain
            assertEquals(endpoint, d.tindakan, FakeDesainRepository.hitungTindakan(d))
        }
    }

    @Test
    fun `antrean memisahkan pekerjaan per tab seperti contoh kontrak`() = runTest {
        val contoh = berhasil(pembaca.jawab("desain", "antreanDesain", "berhasil", ResponsAntreanDesain.serializer()))
        val hasil = berhasil(repo().antrean(TabAntreanDesain.DIKERJAKAN, hanyaSaya = false, kursor = null))
        assertEquals(contoh.pekerjaan.map { it.id }, hasil.pekerjaan.map { it.id })
        assertEquals(contoh.jumlahPerTab, hasil.jumlahPerTab)
        val revisi = berhasil(repo().antrean(TabAntreanDesain.REVISI_MASUK, hanyaSaya = true, kursor = null))
        assertEquals(listOf("dsn-demo-0009-cetak"), revisi.pekerjaan.map { it.id })
    }

    @Test
    fun `peran tanpa hak desain ditolak dan peran lihat saja tanpa tindakan`() = runTest {
        assertEquals("AKSES_DITOLAK", kodeGalat(repo("PRODUKSI").antrean(TabAntreanDesain.DIKERJAKAN, false, null)))
        val admin = berhasil(repo("ADMIN").detail("dsn-demo-0004-cetak")).desain
        assertTrue(admin.tindakan.isEmpty())
        val galat = repo("ADMIN").buatVersi("dsn-demo-0004-cetak", PermintaanVersiDesain(kunci(1), 3, null, 1))
        assertEquals("AKSES_DITOLAK", kodeGalat(galat))
    }

    // Desainer tidak melihat data pembayaran (F-051): tidak ada kunci uang di jawaban mana pun.
    @Test
    fun `jawaban desain tidak memuat data uang`() {
        val kunciUang = Regex("Rp$|^harga|^nominal|^pembayaran|^biaya", RegexOption.IGNORE_CASE)
        fun periksa(e: JsonElement) {
            when (e) {
                is JsonObject -> e.forEach { (k, v) ->
                    assertFalse("kunci uang $k", kunciUang.containsMatchIn(k))
                    periksa(v)
                }
                is kotlinx.serialization.json.JsonArray -> e.forEach { periksa(it) }
                else -> Unit
            }
        }
        val json = Json { ignoreUnknownKeys = false }
        listOf("berhasil", "melebihi-jatah", "siap-cetak", "final").forEach { nama ->
            val d = berhasil(pembaca.jawab("desain", "detailDesain", nama, ResponsDesain.serializer()))
            periksa(json.encodeToJsonElement(ResponsDesain.serializer(), d).jsonObject)
        }
    }

    @Test
    fun `alur draf, unggah, lalu kirim ke pelanggan`() = runTest {
        val r = repo()
        val id = "dsn-demo-0004-cetak"
        val versi = berhasil(r.buatVersi(id, PermintaanVersiDesain(kunci(1), 3, " Logo lebih gelap ", 1))).desain
        assertEquals(2, versi.versiTerakhir)
        assertEquals(StatusVersi.DRAF, versi.versi.first().status)
        assertEquals("Logo lebih gelap", versi.versi.first().catatanDesainer)
        assertFalse(versi.tindakan(KodeTindakanDesain.KIRIM_KE_PELANGGAN)!!.boleh)

        val ulang = r.buatVersi(id, PermintaanVersiDesain(kunci(1), 3, " Logo lebih gelap ", 1))
        assertEquals(2, berhasil(ulang).desain.versiTerakhir)

        val unggah = berhasil(r.unggahBerkas(id, 2, "v2.jpg", ByteArray(10), "image/jpeg")).desain
        assertEquals(1, unggah.versi.first().berkas.size)
        assertTrue(unggah.tindakan(KodeTindakanDesain.KIRIM_KE_PELANGGAN)!!.boleh)

        val kirim = r.tindakan(id, PermintaanTindakanDesain(kunci(2), unggah.versiData, "KIRIM_KE_PELANGGAN"))
        val d = berhasil(kirim).desain
        assertEquals(StatusDesain.MENUNGGU_PERSETUJUAN, d.status)
        assertTrue(d.tindakan.isEmpty())
    }

    @Test
    fun `unggah menolak tipe asing dan berkas terlalu besar`() = runTest {
        val r = repo()
        val id = "dsn-demo-0011-cetak"
        berhasil(r.buatVersi(id, PermintaanVersiDesain(kunci(1), 1, null, 1)))
        assertEquals(
            "BERKAS_TIDAK_DIDUKUNG",
            kodeGalat(r.unggahBerkas(id, 1, "a.zip", ByteArray(1), "application/zip"))
        )
        val besar = ByteArray(FakeDesainRepository.BATAS_UKURAN_BYTE + 1)
        assertEquals("BERKAS_TERLALU_BESAR", kodeGalat(r.unggahBerkas(id, 1, "a.jpg", besar, "image/jpeg")))
    }

    @Test
    fun `versi data lama ditolak dan revisi di atas jatah tidak bisa dimulai`() = runTest {
        val r = repo()
        val lama = r.buatVersi("dsn-demo-0004-cetak", PermintaanVersiDesain(kunci(1), 1, null, 1))
        assertEquals("DESAIN_SUDAH_DIUBAH", kodeGalat(lama))
        val jatah = r.tindakan("dsn-demo-0009-cetak", PermintaanTindakanDesain(kunci(2), 9, "MULAI_REVISI"))
        assertEquals("REVISI_MELEBIHI_JATAH", kodeGalat(jatah))
    }

    @Test
    fun `siap cetak butuh semua butir lalu menjadikan desain final`() = runTest {
        val r = repo()
        val id = "dsn-demo-0010-cetak"
        val kurang = r.siapCetak(id, PermintaanSiapCetak(kunci(1), 6, listOf("UKURAN")))
        assertEquals("CEK_SIAP_CETAK_BELUM_LENGKAP", kodeGalat(kurang))
        val semua = listOf("UKURAN", "RESOLUSI", "MODE_WARNA", "BATAS_POTONG")
        val d = berhasil(r.siapCetak(id, PermintaanSiapCetak(kunci(2), 6, semua))).desain
        assertEquals(StatusDesain.FINAL, d.status)
        assertEquals(2, d.fileFinal!!.versi)
        assertTrue(d.cekSiapCetak!!.butir.all { it.dicentang })
        assertNull(tabUntukStatus(d.status))
    }

    @Test
    fun `skenario mengunci jawaban endpoint untuk tes layar`() = runTest {
        val r = repo(skenario = mapOf("antreanDesain" to "kosong"))
        assertTrue(berhasil(r.antrean(TabAntreanDesain.DIKERJAKAN, false, null)).pekerjaan.isEmpty())
        val galat = repo(skenario = mapOf("detailDesain" to "tidak-ditemukan")).detail("x")
        assertSame(HasilData.Galat::class.java, galat::class.java)
    }
}
