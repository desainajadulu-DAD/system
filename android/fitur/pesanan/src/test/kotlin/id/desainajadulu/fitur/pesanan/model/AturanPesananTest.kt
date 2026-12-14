package id.desainajadulu.fitur.pesanan.model

import id.desainajadulu.core.data.pesanan.KueriDaftarPesanan
import id.desainajadulu.core.data.pesanan.OrangPesanan
import id.desainajadulu.core.data.pesanan.RiwayatStatus
import id.desainajadulu.core.desain.komponen.StatusPesanan
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test

class AturanPesananTest {
    @Test
    fun `saringan menjadi kueri, kata cari kosong tidak dikirim`() {
        val s = SaringanPesanan(StatusPesanan.QC, "CETAK", "pgn-demo-bima", "HARI_INI", terlambat = true)
        assertEquals(
            KueriDaftarPesanan("QC", "CETAK", "pgn-demo-bima", "HARI_INI", terlambat = true, cari = "spanduk"),
            s.keKueri("  spanduk ")
        )
        assertNull(SaringanPesanan().keKueri("   ").cari)
        assertEquals(5, s.jumlahAktif)
        assertEquals(0, SaringanPesanan().jumlahAktif)
    }

    @Test
    fun `kode status dikenali, kode baru dari server tidak membuat aplikasi galat`() {
        assertEquals(StatusPesanan.MENUNGGU_DP, statusDariKode("MENUNGGU_DP"))
        assertNull(statusDariKode("STATUS_BARU"))
    }

    @Test
    fun `tanggal dan waktu ditulis gaya Indonesia dalam WIB tanpa titik`() {
        assertEquals("18 Des", tanggalPendek("2026-12-18"))
        assertEquals("18 Des 2026", tanggalPanjang("2026-12-18"))
        // 08.10 UTC = 15.10 WIB.
        assertEquals("13 Des, 15.10", waktuRiwayat("2026-12-13T08:10:00Z"))
        assertEquals("13 Des, 15.10", waktuRiwayat("2026-12-13T15:10:00+07:00"))
        assertEquals("bukan-tanggal", tanggalPendek("bukan-tanggal"))
    }

    @Test
    fun `garis waktu terbaru di atas menurut waktunya, bukan teksnya`() {
        val oleh = OrangPesanan("pgn-1", "Ayura")
        val riwayat = listOf(
            RiwayatStatus("MENUNGGU_DP", null, "2026-12-13T09:00:00+07:00", oleh, null),
            // 03.00Z = 10.00 WIB: lebih baru walau teksnya terurut lebih awal.
            RiwayatStatus("PROSES_DESAIN", null, "2026-12-13T03:00:00Z", oleh, null),
            RiwayatStatus("PRODUKSI", "CETAK", "2026-12-13T10:00:00+07:00", oleh, null)
        )
        // Waktu sama: yang dicatat belakangan tampil lebih atas.
        assertEquals(listOf("PRODUKSI", "PROSES_DESAIN", "MENUNGGU_DP"), garisWaktu(riwayat).map { it.status })
    }
}
