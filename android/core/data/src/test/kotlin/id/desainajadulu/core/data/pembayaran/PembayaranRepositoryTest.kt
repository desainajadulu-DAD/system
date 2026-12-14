package id.desainajadulu.core.data.pembayaran

import id.desainajadulu.core.data.HasilData
import id.desainajadulu.core.data.contoh.JenisContoh
import id.desainajadulu.core.data.contoh.PembacaContoh
import kotlinx.coroutines.test.runTest
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertSame
import org.junit.Assert.assertTrue
import org.junit.Test

class PembayaranRepositoryTest {
    private val pembaca = PembacaContoh()
    private var nomorId = 0

    private fun repo(peran: String? = "MANAGER", skenario: Map<String, String> = emptyMap()) =
        FakePembayaranRepository(pembaca, peran, skenario, sekarang = {
            "2026-12-14T12:00:00+07:00"
        }, buatId = { "id${++nomorId}" })

    private fun <T> berhasil(h: HasilData<T>): T = (h as HasilData.Berhasil).data

    private fun kodeGalat(h: HasilData<*>): String = (h as HasilData.Galat).kode

    private fun kunci(n: Int) = "00000000-0000-4000-8000-00000000000$n"

    private fun catatQris(k: String, nominal: Long = 500_000) = PermintaanCatatPembayaran(
        kunciIdempotensi = k,
        metode = MetodeBayar.QRIS,
        nominalRp = nominal,
        tanggalBayar = "2026-12-14",
        rekeningTujuanId = "qris-demo-1",
        namaPengirim = null,
        catatan = null,
        jumlahBuktiDirencanakan = 1
    )

    // Tes kontrak sisi Android: setiap contoh pembayaran harus bisa dibaca model Kotlin tanpa galat.
    @Test
    fun `semua contoh pembayaran dari kontrak cocok dengan model Kotlin`() {
        val respons = mapOf(
            "keuanganPesanan" to ResponsKeuanganPesanan.serializer(),
            "catatPembayaran" to ResponsPembayaran.serializer(),
            "unggahBuktiPembayaran" to ResponsPembayaran.serializer(),
            "daftarPembayaran" to ResponsDaftarPembayaran.serializer(),
            "detailPembayaran" to ResponsPembayaran.serializer(),
            "verifikasiPembayaran" to ResponsPembayaran.serializer(),
            "balikPembayaran" to ResponsPembayaran.serializer(),
            "ajukanRefund" to ResponsRefund.serializer(),
            "detailRefund" to ResponsRefund.serializer(),
            "catatTransferRefund" to ResponsRefund.serializer(),
            "unggahBuktiRefund" to ResponsRefund.serializer()
        )
        respons.forEach { (endpoint, serializer) ->
            val semua = pembaca.daftar("pembayaran", endpoint).filter { it.jenis != JenisContoh.PERMINTAAN }
            assertTrue(endpoint, semua.isNotEmpty())
            semua.forEach { entri ->
                val hasil = pembaca.jawab("pembayaran", endpoint, entri.nama, serializer)
                assertEquals(
                    "$endpoint/${entri.nama}",
                    entri.jenis == JenisContoh.BERHASIL,
                    hasil is HasilData.Berhasil
                )
            }
        }
        pembaca.bacaPermintaan("pembayaran", "catatPembayaran", "permintaan", PermintaanCatatPembayaran.serializer())
        pembaca.bacaPermintaan("pembayaran", "verifikasiPembayaran", "permintaan", PermintaanVerifikasi.serializer())
        pembaca.bacaPermintaan("pembayaran", "verifikasiPembayaran", "tolak", PermintaanVerifikasi.serializer())
        pembaca.bacaPermintaan("pembayaran", "balikPembayaran", "permintaan", PermintaanBalik.serializer())
        pembaca.bacaPermintaan("pembayaran", "ajukanRefund", "permintaan", PermintaanAjukanRefund.serializer())
        pembaca.bacaPermintaan(
            "pembayaran",
            "catatTransferRefund",
            "permintaan",
            PermintaanCatatTransferRefund.serializer()
        )
    }

    @Test
    fun `ketukan ganda dengan kunci sama hanya mencatat satu pembayaran`() = runTest {
        val r = repo("ADMIN")
        val pertama = r.catat("psn-demo-0003", catatQris(kunci(1)))
        val kedua = r.catat("psn-demo-0003", catatQris(kunci(1)))
        assertSame(pertama, kedua)
        val k = berhasil(r.keuangan("psn-demo-0003")).keuangan
        assertEquals(3, k.pembayaran.size)
        assertEquals("menunggu bertambah, terverifikasi tetap", 1_500_000L, k.menungguVerifikasiRp)
        assertEquals(3_525_000L, k.terverifikasiRp)
        assertEquals(StatusPembayaran.MENUNGGU, berhasil(pertama).pembayaran.status)
    }

    @Test
    fun `metode yang belum diatur ditolak`() = runTest {
        assertEquals("METODE_TIDAK_TERSEDIA", kodeGalat(repo("ADMIN").catat("psn-demo-0005", catatQris(kunci(2)))))
    }

    @Test
    fun `pencatat tidak boleh memverifikasi pembayarannya sendiri`() = runTest {
        val r = repo("MANAGER")
        val d = berhasil(r.detail("byr-demo-0006-1")).pembayaran
        assertTrue(d.tindakan.none { it.boleh })
        val hasil = r.verifikasi(
            d.id,
            PermintaanVerifikasi(
                kunci(3),
                d.versiData,
                StatusPembayaran.TERVERIFIKASI,
                SumberCocok.MUTASI_REKENING,
                null
            )
        )
        assertEquals("PENCATAT_TIDAK_BOLEH_VERIFIKASI", kodeGalat(hasil))
    }

    @Test
    fun `admin tidak melihat tindakan verifikasi dan server palsu menolak`() = runTest {
        val r = repo("ADMIN")
        val d = berhasil(r.detail("byr-demo-0003-2")).pembayaran
        assertTrue(d.tindakan.isEmpty())
        val hasil = r.verifikasi(
            d.id,
            PermintaanVerifikasi(
                kunci(4),
                d.versiData,
                StatusPembayaran.TERVERIFIKASI,
                SumberCocok.MUTASI_REKENING,
                null
            )
        )
        assertEquals("AKSES_DITOLAK", kodeGalat(hasil))
    }

    @Test
    fun `verifikasi menaikkan dana terverifikasi dan menurunkan sisa`() = runTest {
        val r = repo("MANAGER")
        val d = berhasil(r.detail("byr-demo-0003-2")).pembayaran
        val baru = berhasil(
            r.verifikasi(
                d.id,
                PermintaanVerifikasi(
                    kunci(5),
                    d.versiData,
                    StatusPembayaran.TERVERIFIKASI,
                    SumberCocok.MUTASI_REKENING,
                    null
                )
            )
        ).pembayaran
        assertEquals(StatusPembayaran.TERVERIFIKASI, baru.status)
        assertEquals(listOf("BALIK"), baru.tindakan.map { it.kode })
        val k = berhasil(r.keuangan("psn-demo-0003")).keuangan
        assertEquals(4_525_000L, k.terverifikasiRp)
        assertEquals(0L, k.menungguVerifikasiRp)
        assertEquals(2_525_000L, k.sisaRp)
        // Keputusan tidak bisa diulang; koreksi lewat pembalik.
        val ulang = r.verifikasi(
            d.id,
            PermintaanVerifikasi(kunci(6), baru.versiData, StatusPembayaran.DITOLAK, null, "Salah verifikasi")
        )
        assertEquals("PEMBAYARAN_SUDAH_DIPUTUSKAN", kodeGalat(ulang))
    }

    @Test
    fun `tolak wajib beralasan dan versi lama ditolak`() = runTest {
        val r = repo("MANAGER")
        val d = berhasil(r.detail("byr-demo-0003-2")).pembayaran
        assertEquals(
            "VALIDASI_GAGAL",
            kodeGalat(
                r.verifikasi(d.id, PermintaanVerifikasi(kunci(7), d.versiData, StatusPembayaran.DITOLAK, null, "ok"))
            )
        )
        assertEquals(
            "PEMBAYARAN_SUDAH_DIUBAH",
            kodeGalat(
                r.verifikasi(
                    d.id,
                    PermintaanVerifikasi(
                        kunci(8),
                        d.versiData + 1,
                        StatusPembayaran.TERVERIFIKASI,
                        SumberCocok.MUTASI_REKENING,
                        null
                    )
                )
            )
        )
    }

    @Test
    fun `pembalik membuat dana tidak dihitung tetapi catatan asal tetap ada`() = runTest {
        val r = repo("MANAGER")
        val d = berhasil(r.detail("byr-demo-0003-1")).pembayaran
        val baru = berhasil(r.balik(d.id, PermintaanBalik(kunci(9), d.versiData, "Salah catat nominal DP"))).pembayaran
        assertNotNull(baru.pembalik)
        assertEquals(StatusPembayaran.TERVERIFIKASI, baru.status)
        val k = berhasil(r.keuangan("psn-demo-0003")).keuangan
        assertEquals(0L, k.terverifikasiRp)
        assertFalse(k.dpTerverifikasi)
        assertTrue(k.pembayaran.single { it.id == d.id }.dibalik)
    }

    @Test
    fun `refund melebihi batas ditolak dan transfer hanya setelah disetujui`() = runTest {
        val r = repo("MANAGER")
        val batas = berhasil(r.keuangan("psn-demo-0003")).keuangan.batasRefundRp
        assertEquals(
            "REFUND_MELEBIHI_DANA",
            kodeGalat(
                r.ajukanRefund(
                    "psn-demo-0003",
                    PermintaanAjukanRefund(
                        kunci(1),
                        batas + 1,
                        "Pelanggan membatalkan"
                    )
                )
            )
        )
        val diajukan = berhasil(
            r.ajukanRefund("psn-demo-0003", PermintaanAjukanRefund(kunci(2), 100_000, "Pelanggan membatalkan"))
        ).refund
        assertEquals(StatusRefund.MENUNGGU, diajukan.refund.status)
        val transferDini = r.catatTransferRefund(
            diajukan.refund.id,
            PermintaanCatatTransferRefund(kunci(3), diajukan.versiData, "2026-12-14", null, 1)
        )
        assertEquals("REFUND_BELUM_DISETUJUI", kodeGalat(transferDini))
        assertEquals(batas - 100_000, berhasil(r.keuangan("psn-demo-0003")).keuangan.batasRefundRp)
    }

    @Test
    fun `transfer refund yang disetujui mengurangi dana bersih`() = runTest {
        val r = repo("MANAGER")
        val d = berhasil(r.detailRefund("rfd-demo-0003-1")).refund
        assertEquals(listOf("CATAT_TRANSFER"), d.tindakan.map { it.kode })
        val baru = berhasil(
            r.catatTransferRefund(
                d.refund.id,
                PermintaanCatatTransferRefund(kunci(4), d.versiData, "2026-12-14", null, 1)
            )
        ).refund
        assertEquals(StatusRefund.DITRANSFER, baru.refund.status)
        val k = berhasil(r.keuangan("psn-demo-0003")).keuangan
        assertEquals(150_000L, k.direfundRp)
        assertEquals(3_525_000L + 150_000L, k.sisaRp)
    }
}
