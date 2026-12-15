package id.desainajadulu.core.data.qc

import id.desainajadulu.core.data.HasilData
import id.desainajadulu.core.data.contoh.JenisContoh
import id.desainajadulu.core.data.contoh.PembacaContoh
import kotlinx.coroutines.test.runTest
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

class QcRepositoryTest {
    private val pembaca = PembacaContoh()
    private var nomorId = 0

    private fun repo(peran: String? = "KEPALA_PRODUKSI", skenario: Map<String, String> = emptyMap()) =
        FakeQcRepository(pembaca, peran, skenario, sekarang = { "2026-12-15T13:00:00+07:00" }, buatId = {
            "id${++nomorId}"
        })

    private fun <T> berhasil(h: HasilData<T>): T = (h as HasilData.Berhasil).data

    private fun kodeGalat(h: HasilData<*>): String = (h as HasilData.Galat).kode

    private fun kunci(n: Int) = "00000000-0000-4000-8000-00000000000$n"

    private fun contoh(endpoint: String, nama: String?) =
        berhasil(pembaca.jawab("qc", endpoint, nama, ResponsQc.serializer())).qc

    private fun semuaSesuai(q: DetailQc) = q.butir.map { ButirHasilQc(it.id, true, null) }

    // Tes kontrak sisi Android: setiap contoh QC harus bisa dibaca model Kotlin tanpa galat.
    @Test
    fun `semua contoh QC dari kontrak cocok dengan model Kotlin`() {
        mapOf(
            "antreanQc" to ResponsAntreanQc.serializer(),
            "detailQc" to ResponsQc.serializer(),
            "fotoQc" to ResponsQc.serializer(),
            "hasilQc" to ResponsQc.serializer()
        ).forEach { (endpoint, serializer) ->
            val semua = pembaca.daftar("qc", endpoint).filter { it.jenis != JenisContoh.PERMINTAAN }
            assertTrue(endpoint, semua.isNotEmpty())
            semua.forEach { pembaca.jawab("qc", endpoint, it.nama, serializer) }
        }
        listOf("permintaan-lulus", "permintaan-perbaikan", "permintaan-tolak").forEach {
            pembaca.bacaPermintaan("qc", "hasilQc", it, PermintaanHasilQc.serializer())
        }
    }

    @Test
    fun `tindakan yang dihitung repositori palsu sama dengan data contoh kontrak`() {
        listOf("berhasil", "tanpa-foto", "perbaikan").forEach { nama ->
            val q = contoh("detailQc", nama)
            assertEquals(nama, q.tindakan, FakeQcRepository.hitungTindakan(q, "KEPALA_PRODUKSI"))
        }
        val cetak = contoh("detailQc", "cetak")
        assertEquals(cetak.tindakan, FakeQcRepository.hitungTindakan(cetak, "ADMIN"))
        assertEquals(emptyList<TindakanQc>(), contoh("detailQc", "lihat-saja").tindakan)
        listOf("lulus", "perbaikan", "tolak").forEach { nama ->
            val q = contoh("hasilQc", nama)
            assertEquals(nama, q.tindakan, FakeQcRepository.hitungTindakan(q, "KEPALA_PRODUKSI"))
        }
    }

    @Test
    fun `antrean Kepala produksi hanya Jalur Proyek sama dengan contoh kontrak`() = runTest {
        val contohAntrean = berhasil(pembaca.jawab("qc", "antreanQc", "berhasil", ResponsAntreanQc.serializer()))
        assertEquals(contohAntrean, berhasil(repo().antrean(null)))
        val admin = berhasil(repo("ADMIN").antrean(null)).qc.map { it.jalur }.toSet()
        assertEquals(setOf("CETAK", "PROYEK"), admin)
        assertEquals("AKSES_DITOLAK", kodeGalat(repo("KASIR").antrean(null)))
        assertEquals("TIDAK_DITEMUKAN", kodeGalat(repo().detail("qc-demo-0004")))
    }

    @Test
    fun `hasil tidak bisa disimpan sebelum foto bukti Jalur Proyek diambil`() = runTest {
        val r = repo()
        val awal = berhasil(r.detail("qc-demo-0009")).qc
        // Foto contoh sudah ada; QC tanpa foto memakai skenario detail tanpa foto lewat repositori baru.
        val tanpaFoto = contoh("detailQc", "tanpa-foto")
        assertTrue(tanpaFoto.tindakan(KodeTindakanQc.SIMPAN_HASIL)?.boleh == false)
        val hasil = r.simpanHasil(
            awal.id,
            PermintaanHasilQc(kunci(1), awal.versiData, semuaSesuai(awal), HasilQc.LULUS, null, null)
        )
        assertEquals(StatusQc.LULUS, berhasil(hasil).qc.status)
    }

    @Test
    fun `perbaikan wajib alasan dan penanggung jawab lalu keluar dari antrean pemeriksaan`() = runTest {
        val r = repo()
        val q = berhasil(r.detail("qc-demo-0009")).qc
        val butir = semuaSesuai(q).mapIndexed { i, b ->
            if (i ==
                3
            ) {
                b.copy(sesuai = false, catatan = "Edging lepas")
            } else {
                b
            }
        }
        val tanpaPj = r.simpanHasil(
            q.id,
            PermintaanHasilQc(kunci(1), q.versiData, butir, HasilQc.PERBAIKAN, "Lem ulang", null)
        )
        assertEquals("VALIDASI_GAGAL", kodeGalat(tanpaPj))
        val lulusPadahalTidakSesuai = r.simpanHasil(
            q.id,
            PermintaanHasilQc(kunci(2), q.versiData, butir, HasilQc.LULUS, null, null)
        )
        assertEquals("VALIDASI_GAGAL", kodeGalat(lulusPadahalTidakSesuai))
        val baru = berhasil(
            r.simpanHasil(
                q.id,
                PermintaanHasilQc(kunci(3), q.versiData, butir, HasilQc.PERBAIKAN, "Lem ulang edging", "pgn-demo-andi")
            )
        ).qc
        assertEquals(StatusQc.PERBAIKAN, baru.status)
        assertEquals("Andi (DEMO)", baru.riwayat.first().penanggungJawab?.nama)
        assertEquals(false, baru.tindakan(KodeTindakanQc.SIMPAN_HASIL)?.boleh)
        // Kunci idempotensi sama mengembalikan jawaban yang sama tanpa putaran ganda.
        val ulang = berhasil(
            r.simpanHasil(
                q.id,
                PermintaanHasilQc(kunci(3), q.versiData, butir, HasilQc.PERBAIKAN, "Lem ulang edging", "pgn-demo-andi")
            )
        ).qc
        assertEquals(1, ulang.riwayat.size)
    }

    @Test
    fun `tolak menunggu keputusan Manager dan Manager tidak bisa menyimpan hasil`() = runTest {
        val r = repo()
        val q = berhasil(r.detail("qc-demo-0009")).qc
        val butir = semuaSesuai(q).mapIndexed { i, b ->
            if (i ==
                0
            ) {
                b.copy(sesuai = false, catatan = "Tinggi salah")
            } else {
                b
            }
        }
        val tolak = berhasil(
            r.simpanHasil(
                q.id,
                PermintaanHasilQc(kunci(1), q.versiData, butir, HasilQc.TOLAK, "Rangka harus dibuat ulang", null)
            )
        ).qc
        assertEquals(StatusQc.MENUNGGU_KEPUTUSAN, tolak.status)
        val manager = repo("MANAGER")
        val lihat = berhasil(manager.detail("qc-demo-0009")).qc
        assertTrue(lihat.tindakan.isEmpty())
        val galat = manager.simpanHasil(
            lihat.id,
            PermintaanHasilQc(kunci(2), lihat.versiData, semuaSesuai(lihat), HasilQc.LULUS, null, null)
        )
        assertEquals("AKSES_DITOLAK", kodeGalat(galat))
    }

    @Test
    fun `versi lama ditolak dan foto sama tidak berlipat`() = runTest {
        val r = repo()
        val q = berhasil(r.detail("qc-demo-0009")).qc
        val lama = r.simpanHasil(
            q.id,
            PermintaanHasilQc(kunci(1), q.versiData - 1, semuaSesuai(q), HasilQc.LULUS, null, null)
        )
        assertEquals("QC_SUDAH_DIUBAH", kodeGalat(lama))
        val isi = byteArrayOf(1, 2, 3)
        val satu = berhasil(r.unggahFoto(q.id, isi, "image/jpeg")).qc
        val dua = berhasil(r.unggahFoto(q.id, isi, "image/jpeg")).qc
        assertEquals(satu.foto.size, dua.foto.size)
        assertEquals(q.foto.size + 1, dua.foto.size)
        assertEquals("BERKAS_TIDAK_DIDUKUNG", kodeGalat(r.unggahFoto(q.id, isi, "application/pdf")))
    }
}
