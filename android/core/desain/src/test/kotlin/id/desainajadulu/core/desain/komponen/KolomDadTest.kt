package id.desainajadulu.core.desain.komponen

import androidx.compose.foundation.text.input.rememberTextFieldState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.semantics.SemanticsProperties
import androidx.compose.ui.test.SemanticsMatcher
import androidx.compose.ui.test.assert
import androidx.compose.ui.test.assertIsDisplayed
import androidx.compose.ui.test.assertIsNotEnabled
import androidx.compose.ui.test.assertTextEquals
import androidx.compose.ui.test.hasText
import androidx.compose.ui.test.junit4.v2.createComposeRule
import androidx.compose.ui.test.onNodeWithContentDescription
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.performTextInput
import androidx.compose.ui.test.performTextReplacement
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner

@RunWith(RobolectricTestRunner::class)
class KolomDadTest {
    @get:Rule
    val aturan = createComposeRule()

    private fun kolom(label: String) = aturan.onNodeWithContentDescription(label)

    @Test
    fun `kosong menampilkan petunjuk dan label untuk pembaca layar`() {
        aturan.pasang {
            KolomTeks(status = rememberTextFieldState(), label = "Nama pelanggan", petunjuk = "Contoh: Budi")
        }

        kolom("Nama pelanggan").assert(keadaan(KeadaanKomponen.KOSONG)).assertAreaSentuhMinimal()
        aturan.onNodeWithText("Nama pelanggan", useUnmergedTree = true).assertIsDisplayed()
        aturan.onNodeWithText("Contoh: Budi", useUnmergedTree = true).assertExists()
    }

    @Test
    fun `normal menerima ketikan`() {
        aturan.pasang {
            KolomTeks(status = rememberTextFieldState(), label = "Nama pelanggan")
        }

        kolom("Nama pelanggan").performTextInput("Budi")

        kolom(
            "Nama pelanggan"
        ).assert(keadaan(KeadaanKomponen.FOKUS)).assertTextEquals("Budi", includeEditableText = true)
    }

    @Test
    fun `terisi tanpa fokus Normal lalu fokus berubah ke keadaan Fokus`() {
        val pengelola = aturan.pasang { KolomTeks(status = rememberTextFieldState("Budi"), label = "Nama") }

        kolom("Nama").assert(keadaan(KeadaanKomponen.NORMAL))

        kolom("Nama").fokuskanDenganKeyboard(aturan, pengelola).assert(keadaan(KeadaanKomponen.FOKUS))
    }

    @Test
    fun `galat menampilkan pesan dan ditandai untuk pembaca layar`() {
        aturan.pasang {
            KolomTeks(status = rememberTextFieldState("x"), label = "Nama", pesanGalat = "Nama wajib diisi")
        }

        kolom("Nama")
            .assert(keadaan(KeadaanKomponen.GALAT))
            .assert(SemanticsMatcher.keyIsDefined(SemanticsProperties.Error))
        aturan.onNodeWithText("Nama wajib diisi", useUnmergedTree = true).assertIsDisplayed()
    }

    @Test
    fun `nonaktif tidak bisa diisi dan menampilkan alasan`() {
        aturan.pasang {
            KolomTeks(
                status = rememberTextFieldState("Budi"),
                label = "Nama",
                aktif = false,
                alasanNonaktif = "Pesanan sudah dikunci"
            )
        }

        kolom("Nama").assert(keadaan(KeadaanKomponen.NONAKTIF)).assertIsNotEnabled()
        aturan.onNodeWithText("Pesanan sudah dikunci", useUnmergedTree = true).assertIsDisplayed()
    }

    @Test
    fun `memuat dan berhasil menampilkan penanda`() {
        aturan.pasang {
            KolomTeks(status = rememberTextFieldState("Budi"), label = "Memuat nama", memuat = true)
            KolomTeks(status = rememberTextFieldState("Budi"), label = "Nama tersimpan", berhasil = true)
        }

        kolom("Memuat nama").assert(keadaan(KeadaanKomponen.MEMUAT))
        kolom("Nama tersimpan").assert(keadaan(KeadaanKomponen.BERHASIL))
        aturan.onNodeWithContentDescription("Berhasil", useUnmergedTree = true).assertExists()
    }

    @Test
    fun `kolom rupiah menyimpan Long dan menampilkan pemisah ribuan`() {
        var tersimpan: Long? = null
        aturan.pasang {
            var nilai by remember { mutableStateOf<Long?>(null) }
            KolomRupiah(nilai = nilai, onNilaiBerubah = {
                nilai = it
                tersimpan = it
            }, label = "Harga")
        }

        kolom("Harga").performTextInput("1250000")

        aturan.runOnIdle { assertEquals(1_250_000L, tersimpan) }
        kolom("Harga").assert(hasText("1.250.000"))
    }

    @Test
    fun `kolom rupiah menolak pecahan dan menerima tempelan berformat`() {
        var tersimpan: Long? = 7L
        aturan.pasang {
            var nilai by remember { mutableStateOf<Long?>(7L) }
            KolomRupiah(nilai = nilai, onNilaiBerubah = {
                nilai = it
                tersimpan = it
            }, label = "Harga")
        }

        kolom("Harga").performTextReplacement("1.250,50")
        aturan.runOnIdle { assertEquals(7L, tersimpan) }

        kolom("Harga").performTextReplacement("Rp 2.000.000")
        aturan.runOnIdle { assertEquals(2_000_000L, tersimpan) }

        kolom("Harga").performTextReplacement("")
        aturan.runOnIdle { assertNull(tersimpan) }
    }
}
