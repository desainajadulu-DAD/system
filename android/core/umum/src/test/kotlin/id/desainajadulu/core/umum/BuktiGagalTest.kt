package id.desainajadulu.core.umum

import org.junit.Assert.assertEquals
import org.junit.Test

// SENGAJA GAGAL (bukti TASK-004, akan dihapus).
class BuktiGagalTest {
    @Test
    fun `sengaja gagal`() {
        assertEquals("Rp1", formatRupiah(0L))
    }
}
