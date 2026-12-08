package id.desainajadulu.core.desain.komponen

import id.desainajadulu.core.desain.WarnaStatusDad
import org.junit.Assert.assertEquals
import org.junit.Test

/** Warna chip harus sama dengan kolom "Warna chip" di docs/PRD.md bagian 5.2. */
class StatusPesananTest {
    private val abu = WarnaStatusDad.draf
    private val oranye = WarnaStatusDad.menunggu
    private val teal = WarnaStatusDad.dikerjakan
    private val merah = WarnaStatusDad.bermasalah
    private val hijau = WarnaStatusDad.selesai

    private val tabelPrd =
        mapOf(
            StatusPesanan.INQUIRY to abu,
            StatusPesanan.PENAWARAN_TERKIRIM to oranye,
            StatusPesanan.MENUNGGU_DP to oranye,
            StatusPesanan.PROSES_DESAIN to teal,
            StatusPesanan.MENUNGGU_PERSETUJUAN_DESAIN to oranye,
            StatusPesanan.PRODUKSI to teal,
            StatusPesanan.QC to teal,
            StatusPesanan.PERBAIKAN to merah,
            StatusPesanan.MENUNGGU_PELUNASAN to oranye,
            StatusPesanan.SIAP_DISERAHKAN to hijau,
            StatusPesanan.SELESAI to hijau,
            StatusPesanan.DIBATALKAN to abu
        )

    @Test
    fun `ada tepat 12 status sesuai PRD`() {
        assertEquals(12, StatusPesanan.entries.size)
        assertEquals(tabelPrd.keys, StatusPesanan.entries.toSet())
    }

    @Test
    fun `setiap status memakai warna sesuai PRD 5_2`() {
        StatusPesanan.entries.forEach { status ->
            assertEquals("Warna $status", tabelPrd.getValue(status), status.warna)
        }
    }
}
