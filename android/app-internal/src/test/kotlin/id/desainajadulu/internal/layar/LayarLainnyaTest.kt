package id.desainajadulu.internal.layar

import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.ui.test.assertCountEquals
import androidx.compose.ui.test.assertIsDisplayed
import androidx.compose.ui.test.hasTestTag
import androidx.compose.ui.test.hasText
import androidx.compose.ui.test.isHeading
import androidx.compose.ui.test.junit4.v2.createComposeRule
import androidx.compose.ui.test.onAllNodesWithText
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.performScrollTo
import id.desainajadulu.core.data.akses.Pengguna
import id.desainajadulu.core.desain.TemaDad
import id.desainajadulu.internal.navigasi.PeranInternal
import org.junit.Assert.assertTrue
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner

/** Uji tata letak layar Lainnya sesuai keputusan I11: nama dan peran pengguna dalam satu kartu akun. */
@RunWith(RobolectricTestRunner::class)
class LayarLainnyaTest {
    @get:Rule
    val aturan = createComposeRule()

    @Test
    fun `avatar, nama, dan peran pengguna tampil di kepala profil`() {
        val pengguna = Pengguna(id = "u-1", nama = "Surya Contoh", peran = "OWNER")
        aturan.setContent { TemaDad { LayarLainnya(pengguna, PeranInternal.OWNER, onKeluarAkun = {}) } }

        // Kepala profil dibacakan sebagai satu kesatuan: nama dan peran dalam satu simpul.
        aturan.onNode(hasTestTag(TAG_KARTU_AKUN) and hasText("Surya Contoh") and hasText("Peran: Owner"))
            .assertIsDisplayed()
        aturan.onNodeWithTag(TAG_AVATAR_PROFIL, useUnmergedTree = true).assertIsDisplayed()
    }

    @Test
    fun `judul bagian Akun ditandai sebagai judul untuk pembaca layar`() {
        val pengguna = Pengguna(id = "u-1", nama = "Surya Contoh", peran = "OWNER")
        aturan.setContent { TemaDad { LayarLainnya(pengguna, PeranInternal.OWNER, onKeluarAkun = {}) } }
        // Menu Lainnya Owner makin panjang (Data, Alat Owner), jadi judul Akun digulir dulu ke layar.
        aturan.onNode(hasText("Akun") and isHeading()).performScrollTo().assertIsDisplayed()
    }

    @Test
    fun `Owner, Manager, dan Admin melihat menu Pelanggan (keputusan N33)`() {
        var peran by mutableStateOf(PeranInternal.MANAGER)
        var dibuka = false
        val pengguna = Pengguna(id = "u-2", nama = "Ananda Contoh", peran = "MANAGER")
        aturan.setContent {
            TemaDad { LayarLainnya(pengguna, peran, onKeluarAkun = {}, onBukaPelanggan = { dibuka = true }) }
        }
        listOf(PeranInternal.MANAGER, PeranInternal.ADMIN, PeranInternal.OWNER).forEach {
            peran = it
            aturan.onNodeWithText("Pelanggan").assertIsDisplayed()
        }
        aturan.onNodeWithText("Pelanggan").performClick()
        assertTrue(dibuka)
    }

    @Test
    fun `Desainer dan Produksi tidak melihat menu Pelanggan`() {
        var peran by mutableStateOf(PeranInternal.DESAINER)
        val pengguna = Pengguna(id = "u-3", nama = "Budi Contoh", peran = "DESAINER")
        aturan.setContent { TemaDad { LayarLainnya(pengguna, peran, onKeluarAkun = {}) } }
        listOf(PeranInternal.DESAINER, PeranInternal.PRODUKSI, PeranInternal.KEPALA_PRODUKSI).forEach {
            peran = it
            aturan.onAllNodesWithText("Pelanggan").assertCountEquals(0)
        }
    }

    @Test
    fun `Periklanan melihat Katalog tetapi tidak melihat Pelanggan`() {
        var dibuka = false
        val pengguna = Pengguna(id = "u-4", nama = "Citra Contoh", peran = "PERIKLANAN")
        aturan.setContent {
            TemaDad {
                LayarLainnya(pengguna, PeranInternal.PERIKLANAN, onKeluarAkun = {}, onBukaKatalog = { dibuka = true })
            }
        }
        aturan.onAllNodesWithText("Pelanggan").assertCountEquals(0)
        aturan.onNodeWithText("Katalog & harga").performClick()
        assertTrue(dibuka)
    }

    @Test
    fun `Desainer dan Produksi tidak melihat menu Katalog`() {
        var peran by mutableStateOf(PeranInternal.DESAINER)
        val pengguna = Pengguna(id = "u-5", nama = "Budi Contoh", peran = "DESAINER")
        aturan.setContent { TemaDad { LayarLainnya(pengguna, peran, onKeluarAkun = {}) } }
        listOf(PeranInternal.DESAINER, PeranInternal.PRODUKSI, PeranInternal.KEPALA_PRODUKSI).forEach {
            peran = it
            aturan.onAllNodesWithText("Katalog & harga").assertCountEquals(0)
            aturan.onAllNodesWithText("Data").assertCountEquals(0)
        }
    }
}
