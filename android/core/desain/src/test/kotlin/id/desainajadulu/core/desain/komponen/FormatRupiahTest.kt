package id.desainajadulu.core.desain.komponen

import org.junit.Assert.assertEquals
import org.junit.Test

class FormatRupiahTest {
    @Test
    fun `ribuan memberi titik setiap tiga angka`() {
        assertEquals("0", FormatRupiah.ribuan(0))
        assertEquals("999", FormatRupiah.ribuan(999))
        assertEquals("1.000", FormatRupiah.ribuan(1_000))
        assertEquals("1.250.000", FormatRupiah.ribuan(1_250_000))
        assertEquals("999.999.999.999.999", FormatRupiah.ribuan(999_999_999_999_999))
    }

    @Test
    fun `teks rupiah memakai awalan Rp`() {
        assertEquals("Rp 1.250.000", FormatRupiah.teks(1_250_000))
    }

    @Test
    fun `masukan angka biasa diterima sebagai Long`() {
        assertEquals(MasukanRupiah.Diterima(1_250_000L), FormatRupiah.baca("1250000"))
    }

    @Test
    fun `masukan kosong berarti nilai belum diisi`() {
        assertEquals(MasukanRupiah.Diterima(null), FormatRupiah.baca(""))
        assertEquals(MasukanRupiah.Diterima(null), FormatRupiah.baca("   "))
    }

    @Test
    fun `nol di depan dibuang`() {
        assertEquals(MasukanRupiah.Diterima(5L), FormatRupiah.baca("005"))
        assertEquals(MasukanRupiah.Diterima(0L), FormatRupiah.baca("0"))
    }

    @Test
    fun `tempelan berformat rupiah dibaca angkanya`() {
        assertEquals(MasukanRupiah.Diterima(1_250_000L), FormatRupiah.baca("Rp 1.250.000"))
        assertEquals(MasukanRupiah.Diterima(1_250_000L), FormatRupiah.baca("rp1.250.000"))
    }

    @Test
    fun `pecahan dengan koma ditolak karena uang hanya bilangan bulat`() {
        assertEquals(MasukanRupiah.Ditolak, FormatRupiah.baca("1.250,50"))
    }

    @Test
    fun `huruf dan tanda minus ditolak`() {
        assertEquals(MasukanRupiah.Ditolak, FormatRupiah.baca("12a"))
        assertEquals(MasukanRupiah.Ditolak, FormatRupiah.baca("-5000"))
    }

    @Test
    fun `lebih dari batas digit ditolak agar tidak meluap`() {
        assertEquals(MasukanRupiah.Diterima(999_999_999_999_999L), FormatRupiah.baca("999999999999999"))
        assertEquals(MasukanRupiah.Ditolak, FormatRupiah.baca("1000000000000000"))
    }
}
