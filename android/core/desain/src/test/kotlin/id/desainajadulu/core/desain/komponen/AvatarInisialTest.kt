package id.desainajadulu.core.desain.komponen

import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.semantics.SemanticsProperties
import androidx.compose.ui.test.SemanticsMatcher
import androidx.compose.ui.test.assert
import androidx.compose.ui.test.assertCountEquals
import androidx.compose.ui.test.assertIsDisplayed
import androidx.compose.ui.test.junit4.v2.createComposeRule
import androidx.compose.ui.test.onAllNodesWithContentDescription
import androidx.compose.ui.test.onAllNodesWithText
import androidx.compose.ui.test.onNodeWithTag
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
    fun `avatar hanya hiasan dan tidak dibacakan karena nama selalu tertulis di sebelahnya`() {
        aturan.setContent { TemaDad { AvatarInisial(nama = "Admin Contoh", modifier = Modifier.testTag("avatar")) } }
        aturan.onNodeWithTag("avatar").assertIsDisplayed()
            .assert(SemanticsMatcher.keyIsDefined(SemanticsProperties.HideFromAccessibility))
        aturan.onAllNodesWithText("AC").assertCountEquals(0)
        aturan.onAllNodesWithContentDescription("Admin Contoh").assertCountEquals(0)
    }
}
