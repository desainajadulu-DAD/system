package id.desainajadulu.core.desain.komponen

import androidx.compose.ui.test.assertIsDisplayed
import androidx.compose.ui.test.junit4.v2.createComposeRule
import androidx.compose.ui.test.onNodeWithContentDescription
import id.desainajadulu.core.desain.TemaDad
import org.junit.Assert.assertEquals
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner

/** Avatar inisial untuk layar kunci dan kartu akun (pola profil Jetchat, compose-samples). */
@RunWith(RobolectricTestRunner::class)
class AvatarInisialTest {
    @get:Rule
    val aturan = createComposeRule()

    @Test
    fun `inisial diambil dari huruf pertama dua kata pertama`() {
        assertEquals("AC", inisialNama("Admin Contoh"))
        assertEquals("SA", inisialNama("  surya   adi  pratama "))
    }

    @Test
    fun `nama satu kata memberi satu huruf`() {
        assertEquals("S", inisialNama("Surya"))
    }

    @Test
    fun `nama kosong memberi tanda tanya agar avatar tidak kosong`() {
        assertEquals("?", inisialNama("   "))
    }

    @Test
    fun `avatar dibacakan sebagai nama lengkap, bukan inisial`() {
        aturan.setContent { TemaDad { AvatarInisial(nama = "Admin Contoh") } }
        aturan.onNodeWithContentDescription("Admin Contoh").assertIsDisplayed()
    }
}
