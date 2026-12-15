package id.desainajadulu.fitur.kasir.model

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

private val SIAP = IsianPelunasan(
    adaSesi = true,
    bolehBayar = true,
    bolehKelebihan = true,
    sisaRp = 1_500_000,
    metode = MetodeBayar.TUNAI,
    nominalRp = 1_500_000,
    diterimaRp = 1_600_000
)

class AturanPelunasanTest {
    @Test
    fun `kata cari minimal dua huruf setelah spasi dibuang`() {
        assertFalse(AturanPelunasan.bolehCari(" 4 "))
        assertTrue(AturanPelunasan.bolehCari("42"))
    }

    @Test
    fun `isian lengkap siap dikirim`() {
        assertNull(AturanPelunasan.masalah(SIAP))
    }

    @Test
    fun `tanpa sesi kasir atau pesanan yang ditolak server tidak bisa dibayar`() {
        assertEquals(MasalahPelunasan.KASIR_BELUM_DIBUKA, AturanPelunasan.masalah(SIAP.copy(adaSesi = false)))
        assertEquals(MasalahPelunasan.TIDAK_MENERIMA, AturanPelunasan.masalah(SIAP.copy(bolehBayar = false)))
    }

    @Test
    fun `nominal wajib lebih dari nol`() {
        assertEquals(MasalahPelunasan.NOMINAL_KOSONG, AturanPelunasan.masalah(SIAP.copy(nominalRp = null)))
        assertEquals(MasalahPelunasan.NOMINAL_KOSONG, AturanPelunasan.masalah(SIAP.copy(nominalRp = 0)))
    }

    @Test
    fun `kelebihan hanya untuk pelanggan terdaftar`() {
        val lebih = SIAP.copy(nominalRp = 1_600_000, diterimaRp = 1_600_000)
        assertNull(AturanPelunasan.masalah(lebih))
        assertEquals(
            MasalahPelunasan.KELEBIHAN_TANPA_PELANGGAN,
            AturanPelunasan.masalah(lebih.copy(bolehKelebihan = false))
        )
        assertEquals(100_000L, AturanPelunasan.kelebihan(1_600_000, 1_500_000))
        assertEquals(0L, AturanPelunasan.kelebihan(1_000_000, 1_500_000))
    }

    @Test
    fun `tunai wajib uang diterima yang cukup, non-tunai tidak`() {
        assertEquals(MasalahPelunasan.DITERIMA_KOSONG, AturanPelunasan.masalah(SIAP.copy(diterimaRp = null)))
        assertEquals(MasalahPelunasan.DITERIMA_KURANG, AturanPelunasan.masalah(SIAP.copy(diterimaRp = 1_000_000)))
        assertNull(AturanPelunasan.masalah(SIAP.copy(metode = MetodeBayar.QRIS, diterimaRp = null)))
    }

    @Test
    fun `kembalian dari uang diterima dikurangi nominal`() {
        assertEquals(100_000L, AturanPelunasan.kembalian(1_500_000, 1_600_000))
        assertNull(AturanPelunasan.kembalian(1_500_000, 1_000_000))
        assertNull(AturanPelunasan.kembalian(null, 1_000_000))
    }
}
