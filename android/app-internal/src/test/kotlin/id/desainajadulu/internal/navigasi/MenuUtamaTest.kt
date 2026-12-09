package id.desainajadulu.internal.navigasi

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

/** Isi menu bawah per peran mengikuti PRD bagian 2 (prinsip akses seminimal mungkin). */
class MenuUtamaTest {
    @Test
    fun `owner melihat kelima menu sesuai urutan`() {
        assertEquals(MenuUtama.entries.toList(), menuUntukPeran(PeranInternal.OWNER))
    }

    @Test
    fun `setiap peran diawali Beranda dan diakhiri Lainnya`() {
        PeranInternal.entries.forEach { peran ->
            val menu = menuUntukPeran(peran)
            assertEquals(peran.name, MenuUtama.BERANDA, menu.first())
            assertEquals(peran.name, MenuUtama.LAINNYA, menu.last())
        }
    }

    @Test
    fun `peran tanpa urusan pembayaran tidak melihat Kasir`() {
        listOf(
            PeranInternal.DESAINER,
            PeranInternal.PERIKLANAN,
            PeranInternal.KEPALA_PRODUKSI,
            PeranInternal.PRODUKSI
        ).forEach { peran ->
            assertFalse(peran.name, MenuUtama.KASIR in menuUntukPeran(peran))
        }
    }

    @Test
    fun `periklanan tidak melihat pesanan dan produksi`() {
        assertEquals(listOf(MenuUtama.BERANDA, MenuUtama.LAINNYA), menuUntukPeran(PeranInternal.PERIKLANAN))
    }

    @Test
    fun `admin dan manager memegang pesanan dan kasir`() {
        listOf(PeranInternal.ADMIN, PeranInternal.MANAGER).forEach { peran ->
            assertTrue(peran.name, MenuUtama.PESANAN in menuUntukPeran(peran))
            assertTrue(peran.name, MenuUtama.KASIR in menuUntukPeran(peran))
        }
    }

    @Test
    fun `katalog dan harga hanya untuk peran yang punya izin lihat MST`() {
        // Sama dengan migrasi 0005: OWNER, MANAGER, ADMIN, dan PERIKLANAN boleh melihat master data (MST).
        val boleh = PeranInternal.entries.filter { bolehBukaKatalog(it) }
        assertEquals(
            listOf(PeranInternal.OWNER, PeranInternal.MANAGER, PeranInternal.ADMIN, PeranInternal.PERIKLANAN),
            boleh
        )
        assertFalse(bolehBukaKatalog(null))
    }
}
