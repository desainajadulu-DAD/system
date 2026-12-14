package id.desainajadulu.fitur.kasir.model

import id.desainajadulu.core.data.kasir.BarisAntrean
import id.desainajadulu.core.data.kasir.OrangKasir
import id.desainajadulu.core.data.kasir.PelangganAntrean
import id.desainajadulu.core.data.kasir.PesananAntrean
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

private val STAF = OrangKasir("usr-9", "Rina")
private const val PADA = "2026-12-14T10:00:00+07:00"

private fun pesanan(
    tahap: TahapAntrean,
    nomorAmbil: String = "11",
    dibuatPada: String = "2026-12-14T09:00:00+07:00",
    pelanggan: PelangganAntrean? = null
) = PesananAntrean(
    id = "psn-$nomorAmbil",
    nomor = "PSN-2026-" + nomorAmbil.padStart(5, '0'),
    nomorAmbil = nomorAmbil,
    versi = 1,
    tahap = tahap.name,
    perluDikerjakan = true,
    metode = "TUNAI",
    pelanggan = pelanggan,
    dibuatPada = dibuatPada,
    baris = listOf(BarisAntrean("Stempel", "Persegi", 2, "pcs", "Nama: Toko Maju")),
    alasanPerbaikan = null,
    riwayat = emptyList(),
    aksi = AturanAntrean.aksiPerTahap.getValue(tahap).map { it.name }
)

class AntreanKasirTest {
    @Test
    fun `alur lengkap dari antre sampai diserahkan`() {
        var p = pesanan(TahapAntrean.ANTRE)
        val langkah =
            listOf(
                AksiAntrean.MULAI to TahapAntrean.DIKERJAKAN,
                AksiAntrean.SELESAI_DIKERJAKAN to TahapAntrean.DIPERIKSA,
                AksiAntrean.LULUS_PERIKSA to TahapAntrean.SIAP_DIAMBIL,
                AksiAntrean.SERAHKAN to TahapAntrean.DISERAHKAN
            )
        langkah.forEachIndexed { i, (aksi, tahap) ->
            p = checkNotNull(AturanAntrean.terapkan(p, aksi, null, STAF, PADA))
            assertEquals(tahap.name, p.tahap)
            assertEquals(i + 2, p.versi)
            assertEquals(aksi.name, p.riwayat.last().aksi)
            assertEquals(STAF, p.riwayat.last().oleh)
            assertEquals(AturanAntrean.aksiPerTahap.getValue(tahap).map { it.name }, p.aksi)
        }
        assertTrue(p.aksi.isEmpty())
    }

    @Test
    fun `menunggu verifikasi terkunci dan tidak bisa dimulai`() {
        val p = pesanan(TahapAntrean.MENUNGGU_VERIFIKASI)
        assertTrue(p.aksi.isEmpty())
        AksiAntrean.entries.forEach { assertNull(AturanAntrean.terapkan(p, it, "alasan", STAF, PADA)) }
    }

    @Test
    fun `aksi yang bukan milik tahapnya ditolak`() {
        assertNull(AturanAntrean.terapkan(pesanan(TahapAntrean.ANTRE), AksiAntrean.SERAHKAN, null, STAF, PADA))
        assertNull(
            AturanAntrean.terapkan(pesanan(TahapAntrean.DIKERJAKAN), AksiAntrean.LULUS_PERIKSA, null, STAF, PADA)
        )
        assertNull(AturanAntrean.terapkan(pesanan(TahapAntrean.DISERAHKAN), AksiAntrean.MULAI, null, STAF, PADA))
    }

    @Test
    fun `perbaikan wajib beralasan lalu kembali diperiksa`() {
        val diperiksa = pesanan(TahapAntrean.DIPERIKSA)
        assertNull(AturanAntrean.terapkan(diperiksa, AksiAntrean.PERLU_PERBAIKAN, null, STAF, PADA))
        assertNull(AturanAntrean.terapkan(diperiksa, AksiAntrean.PERLU_PERBAIKAN, "   ", STAF, PADA))
        // Aksi selain perbaikan tidak boleh membawa alasan, sama dengan server.
        assertNull(AturanAntrean.terapkan(diperiksa, AksiAntrean.LULUS_PERIKSA, "bagus", STAF, PADA))

        val perbaikan = checkNotNull(
            AturanAntrean.terapkan(diperiksa, AksiAntrean.PERLU_PERBAIKAN, "  Warna pudar  ", STAF, PADA)
        )
        assertEquals(TahapAntrean.PERBAIKAN.name, perbaikan.tahap)
        assertEquals("Warna pudar", perbaikan.alasanPerbaikan)
        assertEquals("Warna pudar", perbaikan.riwayat.last().alasan)

        val ulang = checkNotNull(AturanAntrean.terapkan(perbaikan, AksiAntrean.SELESAI_DIPERBAIKI, null, STAF, PADA))
        assertEquals(TahapAntrean.DIPERIKSA.name, ulang.tahap)
        assertNull(ulang.alasanPerbaikan)
    }

    @Test
    fun `urutan tampil mendahulukan yang siap diambil lalu yang paling lama`() {
        val daftar =
            listOf(
                pesanan(TahapAntrean.ANTRE, "3", "2026-12-14T08:00:00+07:00"),
                pesanan(TahapAntrean.SIAP_DIAMBIL, "5", "2026-12-14T09:30:00+07:00"),
                pesanan(TahapAntrean.ANTRE, "2", "2026-12-14T07:00:00+07:00"),
                pesanan(TahapAntrean.MENUNGGU_VERIFIKASI, "1"),
                pesanan(TahapAntrean.PERBAIKAN, "4")
            )
        assertEquals(listOf("5", "4", "2", "3", "1"), AturanAntrean.urutkan(daftar).map { it.nomorAmbil })
    }

    @Test
    fun `cari angka sebagai nomor ambil persis, teks sebagai nomor pesanan atau nama`() {
        val p = pesanan(TahapAntrean.ANTRE, "12", pelanggan = PelangganAntrean("Andi Pratama", null))
        assertTrue(AturanAntrean.cocok(p, "12"))
        assertTrue(AturanAntrean.cocok(p, "0012"))
        // Angka saja hanya nomor ambil: "2" tidak ikut cocok lewat tahun di nomor pesanan.
        assertFalse(AturanAntrean.cocok(p, "2"))
        assertFalse(AturanAntrean.cocok(p, "1"))
        assertTrue(AturanAntrean.cocok(p, "psn-2026-00012"))
        assertTrue(AturanAntrean.cocok(p, " andi "))
        assertTrue(AturanAntrean.cocok(p, ""))
        assertFalse(AturanAntrean.cocok(p, "Budi"))
    }

    @Test
    fun `saringan dikerjakan mencakup antre, dikerjakan, dan perbaikan`() {
        assertEquals(
            setOf(TahapAntrean.ANTRE, TahapAntrean.DIKERJAKAN, TahapAntrean.PERBAIKAN),
            SaringanAntrean.DIKERJAKAN.tahap
        )
    }

    @Test
    fun `pesan siap diambil memuat nomor ambil tanpa harga`() {
        val p = pesanan(TahapAntrean.SIAP_DIAMBIL, "7", pelanggan = PelangganAntrean("Andi", "6281200001006"))
        val pesan = pesanSiapDiambil(p, "Desain Aja Dulu")
        assertTrue(pesan.startsWith("Halo Kak Andi,"))
        assertTrue("Nomor ambil: 7" in pesan)
        assertTrue("PSN-2026-00007" in pesan)
        assertTrue("- Stempel Persegi (2 pcs)" in pesan)
        assertFalse("Rp" in pesan)
        assertTrue(pesanSiapDiambil(p.copy(pelanggan = null), "DAD").startsWith("Halo Kak,"))
    }
}
