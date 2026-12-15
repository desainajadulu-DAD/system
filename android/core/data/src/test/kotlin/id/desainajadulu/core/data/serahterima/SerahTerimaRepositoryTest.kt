package id.desainajadulu.core.data.serahterima

import id.desainajadulu.core.data.HasilData
import id.desainajadulu.core.data.contoh.JenisContoh
import id.desainajadulu.core.data.contoh.PembacaContoh
import kotlinx.coroutines.test.runTest
import kotlinx.serialization.json.Json
import kotlinx.serialization.json.JsonElement
import kotlinx.serialization.json.JsonObject
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class SerahTerimaRepositoryTest {
    private val pembaca = PembacaContoh()
    private var nomorId = 0

    private fun repo(peran: String? = "ADMIN", skenario: Map<String, String> = emptyMap()) =
        FakeSerahTerimaRepository(pembaca, peran, skenario, sekarang = { "2026-12-20T12:00:00+07:00" }, buatId = {
            "id${++nomorId}"
        })

    private fun <T> berhasil(h: HasilData<T>): T = (h as HasilData.Berhasil).data

    private fun kodeGalat(h: HasilData<*>): String = (h as HasilData.Galat).kode

    private fun kunci(n: Int) = "00000000-0000-4000-8000-00000000000$n"

    private fun contoh(endpoint: String, nama: String?) =
        berhasil(pembaca.jawab("serah-terima", endpoint, nama, ResponsSerahTerima.serializer())).serahTerima

    private fun permintaan(s: DetailSerahTerima, n: Int, cara: String = CaraSerahTerima.AMBIL_DI_TOKO) =
        PermintaanSerahkan(
            kunciIdempotensi = kunci(n),
            versiData = s.versiData,
            cara = cara,
            nomorResi = null,
            kurir = null,
            jumlah = listOf(JumlahItem(s.item.first().id, s.item.first().sisa)),
            kondisi = KondisiBarang.BAIK,
            catatanKondisi = null,
            namaPenerima = "Rina (DEMO)",
            tandaTanganPng = TANDA_TANGAN,
            fotoId = emptyList()
        )

    @Test
    fun `semua contoh serah terima dari kontrak cocok dengan model Kotlin`() {
        mapOf(
            "antreanSerahTerima" to ResponsAntreanSerahTerima.serializer(),
            "detailSerahTerima" to ResponsSerahTerima.serializer(),
            "fotoSerahTerima" to ResponsSerahTerima.serializer(),
            "serahkan" to ResponsSerahTerima.serializer()
        ).forEach { (endpoint, serializer) ->
            val semua = pembaca.daftar("serah-terima", endpoint).filter { it.jenis != JenisContoh.PERMINTAAN }
            assertTrue(endpoint, semua.isNotEmpty())
            semua.forEach { pembaca.jawab("serah-terima", endpoint, it.nama, serializer) }
        }
        listOf("permintaan", "permintaan-instalasi").forEach {
            pembaca.bacaPermintaan("serah-terima", "serahkan", it, PermintaanSerahkan.serializer())
        }
    }

    @Test
    fun `tindakan dan antrean palsu sama dengan data contoh kontrak`() = runTest {
        listOf("berhasil", "terkunci", "tempo").forEach { nama ->
            val s = contoh("detailSerahTerima", nama)
            assertEquals(nama, s.tindakan, FakeSerahTerimaRepository.hitungTindakan(s, "ADMIN"))
        }
        val instalasi = contoh("detailSerahTerima", "instalasi")
        assertEquals(instalasi.tindakan, FakeSerahTerimaRepository.hitungTindakan(instalasi, "KEPALA_PRODUKSI"))
        assertTrue(contoh("detailSerahTerima", "lihat-saja").tindakan.isEmpty())
        val antrean =
            berhasil(
                pembaca.jawab("serah-terima", "antreanSerahTerima", "berhasil", ResponsAntreanSerahTerima.serializer())
            )
        assertEquals(antrean, berhasil(repo().antrean(null)))
        assertEquals(listOf("PROYEK"), berhasil(repo("KEPALA_PRODUKSI").antrean(null)).serahTerima.map { it.jalur })
        assertEquals("AKSES_DITOLAK", kodeGalat(repo("DESAINER").antrean(null)))
    }

    // Kriteria TASK-057: tombol serah terima nonaktif dengan alasan saat saldo belum nol.
    @Test
    fun `serah terima terkunci saat saldo belum nol dan server menolak bila dipanggil langsung`() = runTest {
        val r = repo()
        val s = berhasil(r.detail("srt-demo-0005")).serahTerima
        assertTrue(s.terkunci)
        val tombol = s.tindakan(KodeTindakanSerahTerima.SERAHKAN)
        assertFalse(tombol?.boleh ?: true)
        assertEquals(FakeSerahTerimaRepository.ALASAN_TERKUNCI, tombol?.alasanTidakBoleh)
        assertEquals("SERAH_TERIMA_TERKUNCI", kodeGalat(r.serahkan(s.id, permintaan(s, 1))))
        // Tempo yang disetujui Owner membuka kunci walau belum lunas.
        val tempo = berhasil(r.detail("srt-demo-0006")).serahTerima
        assertEquals(StatusSerahTerima.SELESAI, berhasil(r.serahkan(tempo.id, permintaan(tempo, 2))).serahTerima.status)
    }

    @Test
    fun `penyerahan bertahap per item lalu selesai`() = runTest {
        val r = repo()
        val s = berhasil(r.detail("srt-demo-0003")).serahTerima
        val sebagian = berhasil(r.serahkan(s.id, permintaan(s, 1))).serahTerima
        assertEquals(StatusSerahTerima.SEBAGIAN, sebagian.status)
        assertEquals(0, sebagian.item.first().sisa)
        val kedua = permintaan(sebagian, 2, CaraSerahTerima.EKSPEDISI).copy(
            jumlah = listOf(JumlahItem(sebagian.item[1].id, 1)),
            nomorResi = null
        )
        assertEquals("VALIDASI_GAGAL", kodeGalat(r.serahkan(s.id, kedua)))
        val selesai = berhasil(
            r.serahkan(s.id, kedua.copy(kunciIdempotensi = kunci(3), nomorResi = "JNE123456", kurir = "JNE"))
        ).serahTerima
        assertEquals(StatusSerahTerima.SELESAI, selesai.status)
        assertEquals(2, selesai.penyerahan.size)
        assertTrue(selesai.tindakan.isEmpty())
        assertFalse(berhasil(r.antrean(null)).serahTerima.any { it.id == s.id })
    }

    @Test
    fun `instalasi wajib foto sesudah dan mencatat mulai garansi`() = runTest {
        val r = repo("KEPALA_PRODUKSI")
        val s = berhasil(r.detail("srt-demo-0007")).serahTerima
        val tanpaFoto = permintaan(s, 1, CaraSerahTerima.INSTALASI)
        assertEquals("VALIDASI_GAGAL", kodeGalat(r.serahkan(s.id, tanpaFoto)))
        val denganFoto = berhasil(
            r.unggahFoto(s.id, JenisFotoSerahTerima.SESUDAH, byteArrayOf(9, 8, 7), "image/jpeg")
        ).serahTerima
        val fotoId = denganFoto.fotoBaru.first { it.jenis == JenisFotoSerahTerima.SESUDAH }.id
        val selesai = berhasil(
            r.serahkan(
                s.id,
                tanpaFoto.copy(kunciIdempotensi = kunci(2), versiData = denganFoto.versiData, fotoId = listOf(fotoId))
            )
        ).serahTerima
        assertEquals("2026-12-20", selesai.penyerahan.first().garansiMulai)
        assertTrue(selesai.foto.first { it.id == fotoId }.penyerahanId != null)
        // Jalur Cetak tidak boleh memakai instalasi atau foto sebelum/sesudah.
        val cetak = berhasil(repo().detail("srt-demo-0003")).serahTerima
        assertFalse(CaraSerahTerima.INSTALASI in cetak.caraTersedia)
        assertEquals(
            "VALIDASI_GAGAL",
            kodeGalat(repo().unggahFoto(cetak.id, JenisFotoSerahTerima.SEBELUM, byteArrayOf(1), "image/jpeg"))
        )
    }

    @Test
    fun `serah terima tidak memuat nominal uang`() {
        val kunciTerlarang = Regex("Rp$|^harga|^nominal|^saldo|^biaya", RegexOption.IGNORE_CASE)
        fun kumpulkan(e: JsonElement, hasil: MutableSet<String>) {
            when (e) {
                is JsonObject -> e.forEach { (k, v) ->
                    hasil += k
                    kumpulkan(v, hasil)
                }
                is kotlinx.serialization.json.JsonArray -> e.forEach { kumpulkan(it, hasil) }
                else -> Unit
            }
        }
        val semua = mutableSetOf<String>()
        listOf("berhasil", "terkunci", "tempo", "instalasi").forEach {
            kumpulkan(Json.encodeToJsonElement(DetailSerahTerima.serializer(), contoh("detailSerahTerima", it)), semua)
        }
        assertEquals(emptyList<String>(), semua.filter { kunciTerlarang.containsMatchIn(it) })
    }

    private companion object {
        // PNG 1×1 piksel transparan dalam base64.
        const val TANDA_TANGAN =
            "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg=="
    }
}
