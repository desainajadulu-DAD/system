package id.desainajadulu.internal.layar

import androidx.compose.ui.test.assertIsDisplayed
import androidx.compose.ui.test.hasAnyAncestor
import androidx.compose.ui.test.hasContentDescription
import androidx.compose.ui.test.hasTestTag
import androidx.compose.ui.test.hasText
import androidx.compose.ui.test.junit4.v2.createComposeRule
import id.desainajadulu.core.data.akses.Pengguna
import id.desainajadulu.core.desain.TemaDad
import id.desainajadulu.internal.navigasi.PeranInternal
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner

/** Uji tata letak layar Lainnya sesuai keputusan I9: nama dan peran pengguna dalam satu kartu akun. */
@RunWith(RobolectricTestRunner::class)
class LayarLainnyaTest {
    @get:Rule
    val aturan = createComposeRule()

    @Test
    fun `avatar, nama, dan peran pengguna tampil di kepala profil`() {
        val pengguna = Pengguna(id = "u-1", nama = "Surya Contoh", peran = "OWNER")
        aturan.setContent { TemaDad { LayarLainnya(pengguna, PeranInternal.OWNER, onKeluarAkun = {}) } }

        val diKartu = hasAnyAncestor(hasTestTag(TAG_KARTU_AKUN))
        aturan.onNode(hasText("Surya Contoh") and diKartu).assertIsDisplayed()
        aturan.onNode(hasText("Peran: Owner") and diKartu).assertIsDisplayed()
        aturan.onNode(hasContentDescription("Surya Contoh") and diKartu).assertIsDisplayed()
    }
}
