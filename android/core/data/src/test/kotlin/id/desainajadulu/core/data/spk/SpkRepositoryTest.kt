package id.desainajadulu.core.data.spk

import id.desainajadulu.core.data.HasilData
import id.desainajadulu.core.data.contoh.JenisContoh
import id.desainajadulu.core.data.contoh.PembacaContoh
import id.desainajadulu.core.data.pembayaran.AntreanBukti
import id.desainajadulu.core.data.pembayaran.HasilPutaran
import id.desainajadulu.core.data.pembayaran.JenisBukti
import id.desainajadulu.core.data.pembayaran.PengirimBukti
import id.desainajadulu.core.data.pembayaran.PenyimpananAntreanBuktiMemori
import kotlinx.coroutines.test.runTest
import kotlinx.serialization.json.Json
import kotlinx.serialization.json.JsonArray
import kotlinx.serialization.json.JsonElement
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.jsonObject
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

class SpkRepositoryTest {
    private val pembaca = PembacaContoh()
    private var nomorId = 0

    private fun repo(peran: String? = "KEPALA_PRODUKSI", skenario: Map<String, String> = emptyMap()) =
        FakeSpkRepository(pembaca, peran, skenario, sekarang = { "2026-12-15T12:00:00+07:00" }, buatId = {
            "id${++nomorId}"
        })

    private fun <T> berhasil(h: HasilData<T>): T = (h as HasilData.Berhasil).data

    private fun kodeGalat(h: HasilData<*>): String = (h as HasilData.Galat).kode

    private fun kunci(n: Int) = "00000000-0000-4000-8000-00000000000$n"

    private fun contoh(endpoint: String, nama: String?) =
        berhasil(pembaca.jawab("spk", endpoint, nama, ResponsSpk.serializer())).spk

    // Tes kontrak sisi Android: setiap contoh SPK harus bisa dibaca model Kotlin tanpa galat.
    @Test
    fun `semua contoh SPK dari kontrak cocok dengan model Kotlin`() {
        val respons = mapOf(
            "antreanSpk" to ResponsAntreanSpk.serializer(),
            "detailSpk" to ResponsSpk.serializer(),
            "tahapSpk" to ResponsSpk.serializer(),
            "kendalaSpk" to ResponsSpk.serializer(),
            "fotoSpk" to ResponsSpk.serializer(),
            "klarifikasiSpk" to ResponsSpk.serializer(),
            "jawabKlarifikasiSpk" to ResponsSpk.serializer()
        )
        respons.forEach { (endpoint, serializer) ->
            val semua = pembaca.daftar("spk", endpoint).filter { it.jenis != JenisContoh.PERMINTAAN }
            assertTrue(endpoint, semua.isNotEmpty())
            semua.forEach { pembaca.jawab("spk", endpoint, it.nama, serializer) }
        }
        pembaca.bacaPermintaan("spk", "tahapSpk", "permintaan", PermintaanTahapSpk.serializer())
        pembaca.bacaPermintaan("spk", "kendalaSpk", "permintaan", PermintaanKendalaSpk.serializer())
        pembaca.bacaPermintaan("spk", "klarifikasiSpk", "permintaan", PermintaanKlarifikasiSpk.serializer())
        pembaca.bacaPermintaan("spk", "jawabKlarifikasiSpk", "permintaan", PermintaanJawabKlarifikasiSpk.serializer())
    }

    @Test
    fun `tindakan yang dihitung repositori palsu sama dengan data contoh kontrak`() {
        listOf("berhasil", "siap", "tertahan").forEach { nama ->
            val d = contoh("detailSpk", nama)
            assertEquals(nama, d.tindakan, FakeSpkRepository.hitungTindakan(d, "KEPALA_PRODUKSI"))
        }
        val cetak = contoh("detailSpk", "cetak")
        assertEquals(cetak.tindakan, FakeSpkRepository.hitungTindakan(cetak, "DESAINER"))
        assertEquals(emptyList<TindakanSpk>(), contoh("detailSpk", "lihat-saja").tindakan)
        listOf("tahapSpk", "kendalaSpk", "fotoSpk", "klarifikasiSpk", "jawabKlarifikasiSpk").forEach { endpoint ->
            val d = contoh(endpoint, null)
            assertEquals(endpoint, d.tindakan, FakeSpkRepository.hitungTindakan(d, "KEPALA_PRODUKSI"))
        }
    }

    @Test
    fun `antrean per peran sama dengan contoh kontrak`() = runTest {
        fun antreanContoh(nama: String) =
            berhasil(pembaca.jawab("spk", "antreanSpk", nama, ResponsAntreanSpk.serializer()))
        val proyek = berhasil(repo().antrean(null, hanyaSaya = false, kursor = null))
        assertEquals(antreanContoh("proyek"), proyek)
        assertEquals(antreanContoh("proyek").spk.map { it.id }, proyek.spk.map { it.id })
        val tertahan = berhasil(repo().antrean(TabAntreanSpk.TERTAHAN, false, null))
        assertEquals(antreanContoh("tertahan").spk.map { it.id }, tertahan.spk.map { it.id })
        // Desainer (Bima) hanya melihat Jalur Cetak; tab yang tidak tersedia diganti tab pertamanya.
        val cetak = berhasil(repo("DESAINER").antrean(TabAntreanSpk.PROYEK, false, null))
        assertEquals(antreanContoh("cetak").tabTersedia, cetak.tabTersedia)
        assertEquals(antreanContoh("cetak").spk.map { it.id }, cetak.spk.map { it.id })
        assertEquals(antreanContoh("cetak").jumlahPerTab, cetak.jumlahPerTab)
        // Owner melihat ketiga tab.
        assertEquals(TabAntreanSpk.entries, berhasil(repo("OWNER").antrean(null, false, null)).tabTersedia)
        // Hanya tugas saya: Andi (Produksi) penanggung jawab SPK-DEMO-0007 saja di tab Proyek.
        val andi = berhasil(repo("PRODUKSI").antrean(TabAntreanSpk.PROYEK, hanyaSaya = true, kursor = null))
        assertEquals(listOf("spk-demo-0007"), andi.spk.map { it.id })
    }

    @Test
    fun `peran tanpa hak SPK ditolak dan Manager hanya melihat`() = runTest {
        assertEquals("AKSES_DITOLAK", kodeGalat(repo("KASIR").antrean(null, false, null)))
        val manager = berhasil(repo("MANAGER").detail("spk-demo-0007")).spk
        assertTrue(manager.tindakan.isEmpty())
        val galat = repo("MANAGER").kendala("spk-demo-0007", PermintaanKendalaSpk(kunci(1), "Kendala lapangan"))
        assertEquals("AKSES_DITOLAK", kodeGalat(galat))
    }

    // Pelaksana produksi tidak melihat harga atau pembayaran (PRD bagian 2).
    @Test
    fun `jawaban SPK tidak memuat data uang`() {
        val kunciUang = Regex("Rp$|^harga|^nominal|^pembayaran|^biaya|^hpp", RegexOption.IGNORE_CASE)
        fun periksa(e: JsonElement) {
            when (e) {
                is JsonObject -> e.forEach { (k, v) ->
                    assertFalse("kunci uang $k", kunciUang.containsMatchIn(k))
                    periksa(v)
                }
                is JsonArray -> e.forEach { periksa(it) }
                else -> Unit
            }
        }
        listOf("berhasil", "siap", "tertahan", "cetak").forEach { nama ->
            periksa(Json.encodeToJsonElement(ResponsSpk.serializer(), ResponsSpk(contoh("detailSpk", nama))).jsonObject)
        }
    }

    @Test
    fun `tahap dikerjakan berurutan dengan penguncian optimis dan idempotensi`() = runTest {
        val r = repo()
        val id = "spk-demo-0007"
        val salahTahap = r.tahap(id, PermintaanTahapSpk(kunci(1), 5, "thp-demo-0007-3", AksiTahap.MULAI))
        assertEquals("TRANSISI_TIDAK_SAH", kodeGalat(salahTahap))
        val selesai = berhasil(r.tahap(id, PermintaanTahapSpk(kunci(2), 5, "thp-demo-0007-2", AksiTahap.SELESAI))).spk
        assertEquals(TahapAktif(3, "Finishing cat"), selesai.tahapAktif)
        assertEquals(2, selesai.tahapSelesai)
        assertEquals(6, selesai.versiData)
        assertEquals(KodeTindakanSpk.MULAI_TAHAP, selesai.tindakan.first().kode)
        // Kirim ulang dengan kunci sama: jawaban pertama, tidak berubah lagi.
        val ulang = berhasil(r.tahap(id, PermintaanTahapSpk(kunci(2), 5, "thp-demo-0007-2", AksiTahap.SELESAI))).spk
        assertEquals(6, ulang.versiData)
        val usang = r.tahap(id, PermintaanTahapSpk(kunci(3), 5, "thp-demo-0007-3", AksiTahap.MULAI))
        assertEquals("SPK_SUDAH_DIUBAH", kodeGalat(usang))
    }

    @Test
    fun `tahap terakhir selesai berarti SPK selesai dan keluar dari antrean`() = runTest {
        val r = repo()
        val id = "spk-demo-0012"
        var versi = 1
        val tahap = berhasil(r.detail(id)).spk.tahap
        tahap.forEachIndexed { i, t ->
            listOf(AksiTahap.MULAI, AksiTahap.SELESAI).forEachIndexed { j, aksi ->
                val kunciIni = "00000000-0000-4000-8000-0000000001${i}$j"
                versi = berhasil(r.tahap(id, PermintaanTahapSpk(kunciIni, versi, t.id, aksi))).spk.versiData
            }
        }
        val akhir = berhasil(r.detail(id)).spk
        assertEquals(StatusSpk.SELESAI, akhir.status)
        assertNull(akhir.tahapAktif)
        assertTrue(akhir.tindakan.isEmpty())
        assertFalse(berhasil(r.antrean(TabAntreanSpk.PROYEK, false, null)).spk.any { it.id == id })
    }

    @Test
    fun `hentikan dan minta klarifikasi menahan tahap sampai Kepala produksi menjawab`() = runTest {
        val produksi = repo("PRODUKSI")
        val id = "spk-demo-0007"
        val pendek = produksi.mintaKlarifikasi(id, PermintaanKlarifikasiSpk(kunci(1), 5, "beda"))
        assertEquals("VALIDASI_GAGAL", kodeGalat(pendek))
        val tahan = berhasil(produksi.mintaKlarifikasi(id, PermintaanKlarifikasiSpk(kunci(2), 5, "Warna beda"))).spk
        assertEquals(StatusSpk.TERTAHAN, tahan.status)
        assertFalse(tahan.tindakan(KodeTindakanSpk.SELESAIKAN_TAHAP)!!.boleh)
        assertFalse(tahan.tindakan(KodeTindakanSpk.JAWAB_KLARIFIKASI)!!.boleh)
        val tahap = produksi.tahap(id, PermintaanTahapSpk(kunci(3), 6, "thp-demo-0007-2", AksiTahap.SELESAI))
        assertEquals("SPK_TERTAHAN", kodeGalat(tahap))
        val jawabProduksi = produksi.jawabKlarifikasi(id, PermintaanJawabKlarifikasiSpk(kunci(4), 6, "Lanjut saja"))
        assertEquals("AKSES_DITOLAK", kodeGalat(jawabProduksi))
        // Kendala dan foto tetap bisa dicatat selama tertahan.
        assertTrue(tahan.tindakan(KodeTindakanSpk.CATAT_KENDALA)!!.boleh)

        // Heru (repositori lain, data sendiri) menjawab klarifikasi pada SPK yang memang tertahan.
        val heru = repo()
        val jawab = heru.jawabKlarifikasi(
            "spk-demo-0014",
            PermintaanJawabKlarifikasiSpk(kunci(5), 4, "Pakai ukuran di spesifikasi SPK.")
        )
        val lanjut = berhasil(jawab).spk
        assertEquals(StatusSpk.DIKERJAKAN, lanjut.status)
        assertNull(lanjut.klarifikasiTerbuka)
        assertEquals("Heru", lanjut.klarifikasi.first().dijawabOleh?.nama)
    }

    @Test
    fun `kendala ditambah di atas dan foto yang sama tidak berlipat`() = runTest {
        val r = repo()
        val id = "spk-demo-0007"
        assertEquals("VALIDASI_GAGAL", kodeGalat(r.kendala(id, PermintaanKendalaSpk(kunci(1), " ok "))))
        val kendala = berhasil(r.kendala(id, PermintaanKendalaSpk(kunci(2), " Listrik padam satu jam "))).spk
        assertEquals("Listrik padam satu jam", kendala.kendala.first().catatan)
        assertEquals(2, kendala.kendala.size)

        val foto = byteArrayOf(9, 8, 7)
        val satu = berhasil(r.unggahFoto(id, "thp-demo-0007-2", foto, "image/jpeg")).spk
        val dua = berhasil(r.unggahFoto(id, "thp-demo-0007-2", foto, "image/jpeg")).spk
        assertEquals(3, satu.jumlahFoto)
        assertEquals(3, dua.jumlahFoto)
        assertEquals("BERKAS_TIDAK_DIDUKUNG", kodeGalat(r.unggahFoto(id, null, foto, "application/pdf")))
        assertEquals("TRANSISI_TIDAK_SAH", kodeGalat(r.unggahFoto(id, "thp-lain", byteArrayOf(1), "image/jpeg")))
    }

    // Kriteria TASK-056: foto tetap terkirim setelah koneksi pulih.
    @Test
    fun `foto progres di antrean unggah terkirim setelah koneksi pulih`() = runTest {
        val r = repo()
        var daring = false
        val pengirim = PengirimBukti { bukti, isi ->
            if (!daring) {
                HasilData.Galat(0, "JARINGAN_GAGAL", null)
            } else {
                when (val h = r.unggahFoto(bukti.targetId, bukti.tahapId, isi, bukti.tipe)) {
                    is HasilData.Berhasil -> HasilData.Berhasil(Unit)
                    is HasilData.Galat -> h
                }
            }
        }
        val antrean = AntreanBukti(PenyimpananAntreanBuktiMemori(), pengirim) { "lokal-1" }
        antrean.tambah(JenisBukti.PROGRES_SPK, "spk-demo-0007", byteArrayOf(4, 5, 6), "image/jpeg", "thp-demo-0007-2")

        assertEquals(HasilPutaran.ULANGI, antrean.kirimSemua())
        assertEquals(2, berhasil(r.detail("spk-demo-0007")).spk.jumlahFoto)
        assertEquals(1, antrean.tertundaUntuk("spk-demo-0007").size)

        daring = true
        assertEquals(HasilPutaran.SELESAI, antrean.kirimSemua())
        val spk = berhasil(r.detail("spk-demo-0007")).spk
        assertEquals(3, spk.jumlahFoto)
        assertEquals("thp-demo-0007-2", spk.foto.first().tahapId)
        assertTrue(antrean.daftar().isEmpty())
    }
}
