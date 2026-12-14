package id.desainajadulu.core.printer

import org.junit.Assert.assertArrayEquals
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class StrukTest {
    private fun bytes(vararg b: Int) = ByteArray(b.size) { b[it].toByte() }

    private val struk = Struk(
        kepala = KepalaStruk(
            nama = "Desain Aja Dulu",
            alamat = "Jl. P. Sumatera Lk 02, Kel. Tualang, Kec. Padang Hulu, Kota Tebing Tinggi 20624",
            whatsapp = "0812-3491-5936",
            tautanMaps = "https://goo.gl/maps/xfe6G7URBT4vQNRB8"
        ),
        nomor = "KSR-CONTOH-0001",
        waktu = "10 Des 2026 09.12",
        kasir = "Ayura",
        belanja = listOf(
            BarisBelanja("Stempel Flash", "Persegi 3×5 cm", 1, "pcs", 75_000, 75_000),
            BarisBelanja("ID Card Instan", "PVC 0,76 mm, 1 sisi", 2, "pcs", 15_000, 30_000)
        ),
        totalRp = 105_000,
        bayar = listOf(BarisBayar("Tunai", 150_000), BarisBayar("Kembalian", 45_000)),
        status = "LUNAS",
        penutup = "Terima kasih. Simpan struk ini sebagai bukti pembayaran."
    )

    @Test
    fun `perintah dasar ESC POS menghasilkan byte baku`() {
        val hasil = PerintahEscPos().inisialisasi().rata(Rata.TENGAH).tebal(true).besar(true).teks("A").baris()
            .umpan(3).potong().hasil()
        assertArrayEquals(
            bytes(
                0x1B, 0x40, 0x1B, 0x61, 1, 0x1B, 0x45, 1, 0x1D, 0x21, 0x11,
                0x41, 0x0A, 0x1B, 0x64, 3, 0x1D, 0x56, 0x42, 0
            ),
            hasil
        )
    }

    @Test
    fun `kode QR memakai urutan GS ( k dengan panjang data yang benar`() {
        val hasil = PerintahEscPos().kodeQr("abc", ukuranModul = 5).hasil()
        assertArrayEquals(
            bytes(
                0x1D, 0x28, 0x6B, 4, 0, 0x31, 0x41, 0x32, 0,
                0x1D, 0x28, 0x6B, 3, 0, 0x31, 0x43, 5,
                0x1D, 0x28, 0x6B, 3, 0, 0x31, 0x45, 0x31,
                0x1D, 0x28, 0x6B, 6, 0, 0x31, 0x50, 0x30, 0x61, 0x62, 0x63,
                0x1D, 0x28, 0x6B, 3, 0, 0x31, 0x51, 0x30
            ),
            hasil
        )
    }

    @Test
    fun `teks diubah ke ASCII yang bisa dicetak`() {
        assertEquals(
            "Persegi 3x5 cm - Cafe 2 m2 ?",
            PerintahEscPos.keAscii("Persegi 3×5 cm – Café 2 m² 😀").replace("??", "?")
        )
    }

    @Test
    fun `setiap baris struk muat di kertas 58 dan 80 mm`() {
        LebarKertas.entries.forEach { lebar ->
            val baris = TataLetakStruk.susun(struk, lebar)
            baris.filterIsInstance<BarisCetak.Teks>().forEach {
                val batas = if (it.besar) lebar.kolom / 2 else lebar.kolom
                assertTrue("'${it.isi}' melebihi $batas kolom", it.isi.length <= batas)
            }
        }
    }

    @Test
    fun `struk memuat total, pembayaran, status, dan tautan Maps`() {
        val teks = TataLetakStruk.keTeks(TataLetakStruk.susun(struk, LebarKertas.MM58), LebarKertas.MM58)
        assertTrue(teks.contains("TOTAL                  Rp105.000"))
        assertTrue(teks.contains("Kembalian"))
        assertTrue(teks.contains("Rp45.000"))
        assertTrue(teks.contains("LUNAS"))
        assertTrue(teks.contains("Lokasi kami di Google Maps: https://goo.gl/maps/xfe6G7URBT4vQNRB8"))
    }

    @Test
    fun `nomor ambil tercetak besar di atas nomor pesanan dan tidak ada bila kosong`() {
        assertTrue(TataLetakStruk.susun(struk, LebarKertas.MM58).none { it is BarisCetak.Teks && "AMBIL" in it.isi })
        val baris = TataLetakStruk.susun(struk.copy(nomorAmbil = "12"), LebarKertas.MM58)
        val ambil = baris.indexOfFirst { it is BarisCetak.Teks && it.isi == "NO. AMBIL 12" }
        val nomor = baris.indexOfFirst { it is BarisCetak.Teks && it.isi.startsWith("No ") }
        assertTrue(ambil in 0 until nomor)
        assertTrue((baris[ambil] as BarisCetak.Teks).besar)
        val panjang = TataLetakStruk.susun(struk.copy(nomorAmbil = "123456789"), LebarKertas.MM58)
        assertFalse(panjang.filterIsInstance<BarisCetak.Teks>().first { "AMBIL" in it.isi }.besar)
    }

    @Test
    fun `nama pelanggan tercetak bila ada dan tidak ada baris untuk pelanggan umum`() {
        val umum = TataLetakStruk.keTeks(TataLetakStruk.susun(struk, LebarKertas.MM58), LebarKertas.MM58)
        assertFalse(umum.contains("Pelanggan"))
        val berpelanggan = struk.copy(pelanggan = "Andi Pratama")
        val teks = TataLetakStruk.keTeks(TataLetakStruk.susun(berpelanggan, LebarKertas.MM58), LebarKertas.MM58)
        assertTrue(teks.contains("Pelanggan") && teks.contains("Andi Pratama"))
    }

    @Test
    fun `catatan baris tercetak menjorok per baris dan tetap muat di kertas 58 mm`() {
        val catatan = "CV MAJU JAYA SENTOSA ABADI SEJAHTERA\nHuruf 14 pt, tinta biru"
        val bercatatan = struk.copy(belanja = listOf(struk.belanja.first().copy(catatan = catatan)))
        val baris = TataLetakStruk.susun(bercatatan, LebarKertas.MM58).filterIsInstance<BarisCetak.Teks>().map {
            it.isi
        }
        val awal = baris.indexOf("  Catatan:")
        assertTrue(awal > 0)
        assertEquals("    CV MAJU JAYA SENTOSA ABADI", baris[awal + 1])
        assertTrue(baris.drop(awal + 1).take(3).contains("    Huruf 14 pt, tinta biru"))
        assertTrue(baris.all { it.length <= LebarKertas.MM58.kolom })
        val tanpa = TataLetakStruk.keTeks(TataLetakStruk.susun(struk, LebarKertas.MM58), LebarKertas.MM58)
        assertFalse(tanpa.contains("Catatan"))
    }

    @Test
    fun `byte struk diawali inisialisasi dan diakhiri potong kertas`() {
        val hasil = TataLetakStruk.keEscPos(TataLetakStruk.susun(struk, LebarKertas.MM80), LebarKertas.MM80)
        assertArrayEquals(bytes(0x1B, 0x40), hasil.copyOfRange(0, 2))
        assertArrayEquals(bytes(0x1D, 0x56, 0x42, 0), hasil.copyOfRange(hasil.size - 4, hasil.size))
        assertTrue(hasil.all { it >= 0 }) // Semua byte ASCII atau perintah; tidak ada byte di atas 0x7F.
    }

    @Test
    fun `rupiah, kiri-kanan, dan bungkus kata`() {
        assertEquals("Rp1.250.000", TataLetakStruk.rupiah(1_250_000))
        assertEquals("Rp0", TataLetakStruk.rupiah(0))
        assertEquals("Total    Rp1.000", TataLetakStruk.kiriKanan("Total", "Rp1.000", 16))
        assertEquals("Label-sangat Rp1", TataLetakStruk.kiriKanan("Label-sangat-panjang", "Rp1", 16))
        assertEquals(listOf("satu dua", "tiga"), TataLetakStruk.bungkus("satu dua tiga", 8))
        assertEquals(listOf("abcdefgh", "ij"), TataLetakStruk.bungkus("abcdefghij", 8))
    }
}
