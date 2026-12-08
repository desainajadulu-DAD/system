package id.desainajadulu.internal.layar

import androidx.compose.ui.test.assertIsDisplayed
import androidx.compose.ui.test.hasTestTag
import androidx.compose.ui.test.hasText
import androidx.compose.ui.test.isHeading
import androidx.compose.ui.test.junit4.v2.createComposeRule
import androidx.compose.ui.test.onNodeWithTag
import id.desainajadulu.core.data.akses.Pengguna
import id.desainajadulu.core.desain.TemaDad
import id.desainajadulu.internal.navigasi.PeranInternal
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
        aturan.onNode(hasText("Akun") and isHeading()).assertIsDisplayed()
    }
}
