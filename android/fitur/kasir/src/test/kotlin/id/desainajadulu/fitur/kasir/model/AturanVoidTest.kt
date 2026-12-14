package id.desainajadulu.fitur.kasir.model

import id.desainajadulu.core.data.kasir.OrangKasir
import id.desainajadulu.core.data.kasir.TransaksiSesi
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

private val KASIR = OrangKasir("usr-ayura", "Ayura")
private val MANAGER = OrangKasir("usr-ananda", "Ananda")
private const val PADA = "2026-12-14T10:00:00+07:00"

private fun transaksi(id: String, metode: String = "TUNAI", totalRp: Long = 24_000) = TransaksiSesi(
    id = id,
    nomor = "PSN-2026-000$id",
    dibuatPada = PADA,
    pelanggan = null,
    ringkasanBarang = "Stiker × 2",
    totalRp = totalRp,
    metode = metode,
    dibatalkan = false,
    pengajuanVoid = null,
    bolehDiajukanVoid = true
)

class AturanVoidTest {
    @Test
    fun `alasan wajib diisi dan paling banyak 500 huruf`() {
        assertFalse(AturanVoid.alasanSah("   "))
        assertTrue(AturanVoid.alasanSah("Salah pilih varian"))
        assertTrue(AturanVoid.alasanSah("a".repeat(500)))
        assertFalse(AturanVoid.alasanSah("a".repeat(501)))
    }

    @Test
    fun `penyetuju mengikuti N21 - pengajuan Manager ke Owner, lainnya ke Manager`() {
        val t = transaksi("1")
        assertEquals("MANAGER", AturanVoid.pengajuanContoh(t, "x", KASIR, "ADMIN", PADA).peranPenyetuju)
        assertEquals("OWNER", AturanVoid.pengajuanContoh(t, "x", MANAGER, "MANAGER", PADA).peranPenyetuju)
        assertEquals("MANAGER", AturanVoid.pengajuanContoh(t, "x", KASIR, "OWNER", PADA).peranPenyetuju)
    }

    @Test
    fun `pengajuan menunggu mengunci tombol void tanpa mengubah transaksi`() {
        val daftar = listOf(transaksi("1"), transaksi("2"))
        val v = AturanVoid.pengajuanContoh(daftar[0], "  Salah input  ", KASIR, "ADMIN", PADA)
        val hasil = AturanVoid.terapkan(daftar, v)
        assertEquals("Salah input", hasil[0].pengajuanVoid?.alasan)
        assertFalse(hasil[0].bolehDiajukanVoid)
        assertFalse(hasil[0].dibatalkan)
        assertEquals(daftar[1], hasil[1])
    }

    @Test
    fun `disetujui menandai dibatalkan dan mengembalikan tunai sebesar total`() {
        val t = transaksi("1")
        val v = AturanVoid.pengajuanContoh(t, "x", KASIR, "ADMIN", PADA)
        val setuju = AturanVoid.putuskanContoh(v, setuju = true, catatan = null, pemutus = MANAGER, pada = PADA)
        assertEquals(24_000L, setuju.uangDikembalikanRp)
        val hasil = AturanVoid.terapkan(listOf(t), setuju).single()
        assertTrue(hasil.dibatalkan)
        assertFalse(hasil.bolehDiajukanVoid)
    }

    @Test
    fun `void QRIS yang disetujui tidak mengambil uang dari laci`() {
        val v = AturanVoid.pengajuanContoh(transaksi("1", metode = "QRIS"), "x", KASIR, "ADMIN", PADA)
        assertNull(
            AturanVoid.putuskanContoh(
                v,
                setuju = true,
                catatan = null,
                pemutus = MANAGER,
                pada = PADA
            ).uangDikembalikanRp
        )
    }

    @Test
    fun `ditolak tetap berlaku dan boleh diajukan ulang`() {
        val t = transaksi("1")
        val v = AturanVoid.pengajuanContoh(t, "x", KASIR, "ADMIN", PADA)
        val tolak = AturanVoid.putuskanContoh(
            v,
            setuju = false,
            catatan = " Barang sudah dibuat ",
            pemutus = MANAGER,
            pada = PADA
        )
        assertEquals("Barang sudah dibuat", tolak.keputusan?.catatan)
        val hasil = AturanVoid.terapkan(listOf(t), tolak).single()
        assertFalse(hasil.dibatalkan)
        assertTrue(hasil.bolehDiajukanVoid)
    }

    @Test
    fun `antrean persetujuan hanya berisi yang menunggu, terbaru di atas`() {
        val a = AturanVoid.pengajuanContoh(transaksi("1"), "x", KASIR, "ADMIN", PADA)
        val b = AturanVoid.pengajuanContoh(transaksi("2"), "y", KASIR, "ADMIN", "2026-12-14T11:00:00+07:00")
        val menunggu = AturanVoid.gantiMenunggu(AturanVoid.gantiMenunggu(emptyList(), a), b)
        assertEquals(listOf(b.id, a.id), menunggu.map { it.id })
        val setuju = AturanVoid.putuskanContoh(a, setuju = true, catatan = null, pemutus = MANAGER, pada = PADA)
        assertEquals(listOf(b.id), AturanVoid.gantiMenunggu(menunggu, setuju).map { it.id })
    }
}
