package id.desainajadulu.fitur.pembayaran.model

import id.desainajadulu.core.data.HasilData
import id.desainajadulu.core.data.pembayaran.FakePembayaranRepository
import id.desainajadulu.core.data.pembayaran.KeuanganPesanan
import id.desainajadulu.core.data.pembayaran.MetodeBayar
import id.desainajadulu.core.desain.WarnaStatusDad
import id.desainajadulu.fitur.pembayaran.R
import java.time.LocalDate
import kotlinx.coroutines.runBlocking
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

class AturanPembayaranTest {
    private val hariIni = LocalDate.parse("2026-12-14")
    private val keuangan: KeuanganPesanan = runBlocking {
        (FakePembayaranRepository().keuangan("psn-demo-0003") as HasilData.Berhasil).data.keuangan
    }
    private val foto = FotoBukti("content://foto/1", "image/jpeg")

    private fun formulir(
        metode: String? = MetodeBayar.TRANSFER,
        nominal: Long? = 500_000,
        tanggal: LocalDate = hariIni,
        rekening: String? = "rek-demo-1",
        daftarFoto: List<FotoBukti> = listOf(foto)
    ) = FormulirCatat(metode, nominal, tanggal, rekening, foto = daftarFoto)

    @Test
    fun formulir_transfer_lengkap_lolos() {
        assertNull(AturanPembayaran.periksaCatat(formulir(), keuangan, hariIni))
    }

    @Test
    fun formulir_menolak_isian_kosong_dan_salah() {
        assertEquals(
            GalatCatat.METODE_KOSONG,
            AturanPembayaran.periksaCatat(formulir(metode = null), keuangan, hariIni)
        )
        assertEquals(
            GalatCatat.NOMINAL_KOSONG,
            AturanPembayaran.periksaCatat(formulir(nominal = null), keuangan, hariIni)
        )
        assertEquals(GalatCatat.NOMINAL_KOSONG, AturanPembayaran.periksaCatat(formulir(nominal = 0), keuangan, hariIni))
        assertEquals(
            GalatCatat.TANGGAL_MASA_DEPAN,
            AturanPembayaran.periksaCatat(formulir(tanggal = hariIni.plusDays(1)), keuangan, hariIni)
        )
        assertEquals(
            GalatCatat.REKENING_KOSONG,
            AturanPembayaran.periksaCatat(formulir(rekening = null), keuangan, hariIni)
        )
        // Rekening yang tidak dikirim server (misalnya data lama) ditolak.
        assertEquals(
            GalatCatat.REKENING_KOSONG,
            AturanPembayaran.periksaCatat(formulir(rekening = "rek-lain"), keuangan, hariIni)
        )
        assertEquals(
            GalatCatat.FOTO_KOSONG,
            AturanPembayaran.periksaCatat(formulir(daftarFoto = emptyList()), keuangan, hariIni)
        )
        val enam = List(6) { FotoBukti("content://foto/$it", "image/jpeg") }
        assertEquals(
            GalatCatat.FOTO_TERLALU_BANYAK,
            AturanPembayaran.periksaCatat(formulir(daftarFoto = enam), keuangan, hariIni)
        )
    }

    @Test
    fun tunai_ditolak_bila_server_menandainya_tidak_tersedia() {
        val f = formulir(metode = MetodeBayar.TUNAI, rekening = null, daftarFoto = emptyList())
        assertEquals(GalatCatat.METODE_TIDAK_TERSEDIA, AturanPembayaran.periksaCatat(f, keuangan, hariIni))
        val tersedia = keuangan.copy(
            metode = keuangan.metode.map {
                it.copy(tersedia = true, alasanTidakTersedia = null)
            }
        )
        // Tunai tidak butuh rekening dan foto: buktinya struk dan tutup kasir.
        assertNull(AturanPembayaran.periksaCatat(f, tersedia, hariIni))
        assertTrue(AturanPembayaran.rekeningUntuk(tersedia, MetodeBayar.TUNAI).isEmpty())
    }

    @Test
    fun metode_yang_tidak_dikenal_server_ditolak() {
        assertEquals(
            GalatCatat.METODE_TIDAK_TERSEDIA,
            AturanPembayaran.periksaCatat(formulir(metode = "KARTU_KREDIT"), keuangan, hariIni)
        )
    }

    @Test
    fun refund_dibatasi_dana_bersih_dan_butuh_alasan() {
        val batas = keuangan.batasRefundRp
        assertNull(AturanPembayaran.periksaRefund(batas, "Pesanan dibatalkan", batas))
        assertEquals(GalatRefund.MELEBIHI_BATAS, AturanPembayaran.periksaRefund(batas + 1, "Pesanan dibatalkan", batas))
        assertEquals(GalatRefund.NOMINAL_KOSONG, AturanPembayaran.periksaRefund(null, "Pesanan dibatalkan", batas))
        assertEquals(GalatRefund.ALASAN_PENDEK, AturanPembayaran.periksaRefund(1, "  ok  ", batas))
    }

    @Test
    fun transfer_refund_butuh_foto_dan_tanggal_wajar() {
        assertNull(AturanPembayaran.periksaTransfer(hariIni, listOf(foto), hariIni))
        assertEquals(GalatCatat.FOTO_KOSONG, AturanPembayaran.periksaTransfer(hariIni, emptyList(), hariIni))
        assertEquals(
            GalatCatat.TANGGAL_MASA_DEPAN,
            AturanPembayaran.periksaTransfer(hariIni.plusDays(1), listOf(foto), hariIni)
        )
    }

    @Test
    fun nominal_cepat_hanya_dari_angka_server() {
        // DP contoh sudah terverifikasi: hanya sisa tagihan yang ditawarkan.
        assertEquals(listOf(R.string.bayar_cepat_sisa to keuangan.sisaRp), AturanPembayaran.nominalCepat(keuangan))
        val belumDp = keuangan.copy(
            terverifikasiRp = 0,
            menungguVerifikasiRp = 0,
            dpTerverifikasi = false,
            sisaRp = keuangan.totalRp
        )
        assertEquals(
            listOf(R.string.bayar_cepat_sisa to keuangan.totalRp, R.string.bayar_cepat_dp to keuangan.dpSyaratRp),
            AturanPembayaran.nominalCepat(belumDp)
        )
        assertTrue(AturanPembayaran.nominalCepat(keuangan.copy(sisaRp = 0)).isEmpty())
    }

    @Test
    fun status_dan_warna_pembayaran() {
        assertEquals(R.string.bayar_status_menunggu, namaStatusBayar("MENUNGGU_VERIFIKASI"))
        assertEquals(R.string.bayar_status_dibalik, namaStatusBayar("TERVERIFIKASI", dibalik = true))
        assertEquals(WarnaStatusDad.selesai, warnaStatusBayar("TERVERIFIKASI"))
        assertEquals(WarnaStatusDad.bermasalah, warnaStatusBayar("DITOLAK"))
        assertEquals(R.string.bayar_tidak_dikenal, namaMetode("KARTU_KREDIT"))
    }

    @Test
    fun format_tanggal_dan_ukuran() {
        assertEquals("13 Des 2026", tanggalBayar("2026-12-13"))
        assertEquals("bukan-tanggal", tanggalBayar("bukan-tanggal"))
        assertEquals("13 Des 2026, 15.10", waktuBayar("2026-12-13T08:10:00Z"))
        assertEquals("240 KB", ukuranBerkas(240L * 1024))
        assertEquals("1,5 MB", ukuranBerkas(1536L * 1024))
    }
}
