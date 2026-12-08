package id.desainajadulu.internal

import androidx.compose.ui.test.assertIsDisplayed
import androidx.compose.ui.test.junit4.v2.createAndroidComposeRule
import androidx.compose.ui.test.onNodeWithText
import org.junit.Assert.assertEquals
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner

@RunWith(RobolectricTestRunner::class)
class AktivitasUtamaTest {
    @get:Rule
    val aturanCompose = createAndroidComposeRule<AktivitasUtama>()

    @Test
    fun `aplikasi dibuka langsung ke layar sambutan berbahasa Indonesia`() {
        aturanCompose.onNodeWithText("Selamat datang di DAD Tim").assertIsDisplayed()
        aturanCompose.onNodeWithText(
            "Aplikasi kerja tim Desain Aja Dulu. Fitur akan hadir bertahap."
        ).assertIsDisplayed()
    }

    @Test
    fun `nama aplikasi berbahasa Indonesia dari strings xml`() {
        val nama = aturanCompose.activity.getString(R.string.app_name)
        assertEquals("DAD Tim", nama)
    }
}
