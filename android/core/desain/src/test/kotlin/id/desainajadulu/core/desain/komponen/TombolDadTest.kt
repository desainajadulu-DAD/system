package id.desainajadulu.core.desain.komponen

import androidx.compose.foundation.layout.width
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalUriHandler
import androidx.compose.ui.platform.UriHandler
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.test.assert
import androidx.compose.ui.test.assertHasClickAction
import androidx.compose.ui.test.assertIsDisplayed
import androidx.compose.ui.test.assertIsEnabled
import androidx.compose.ui.test.assertIsNotEnabled
import androidx.compose.ui.test.assertWidthIsEqualTo
import androidx.compose.ui.test.getUnclippedBoundsInRoot
import androidx.compose.ui.test.junit4.v2.createComposeRule
import androidx.compose.ui.test.onNodeWithContentDescription
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.performTouchInput
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.width
import id.desainajadulu.core.desain.R
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner

@RunWith(RobolectricTestRunner::class)
class TombolDadTest {
    @get:Rule
    val aturan = createComposeRule()

    @Test
    fun `normal bisa ditekan dan area sentuh minimal 48 dp`() {
        var jumlahKlik = 0
        aturan.pasang { TombolUtama(teks = "Simpan", onKlik = { jumlahKlik++ }) }

        aturan.onNodeWithText("Simpan")
            .assert(keadaan(KeadaanKomponen.NORMAL))
            .assertHasClickAction()
            .assertAreaSentuhMinimal()
            .performClick()

        assertEquals(1, jumlahKlik)
    }

    @Test
    fun `lebar dari modifier dipakai tombol, tanpa lebar tombol selebar isinya`() {
        aturan.pasang {
            TombolUtama(teks = "Lebar", onKlik = {}, modifier = Modifier.width(300.dp))
            TombolKedua(teks = "Pas", onKlik = {})
        }

        aturan.onNodeWithText("Lebar").assertWidthIsEqualTo(300.dp)
        val lebarPas = aturan.onNodeWithText("Pas").getUnclippedBoundsInRoot().width
        assertTrue("Tombol tanpa lebar harus selebar isinya, bukan $lebarPas", lebarPas < 300.dp)
    }

    @Test
    fun `ditekan berubah ke keadaan Ditekan`() {
        aturan.pasang { TombolUtama(teks = "Simpan", onKlik = {}) }

        aturan.onNodeWithText("Simpan").performTouchInput { down(center) }

        aturan.onNodeWithText("Simpan").assert(keadaan(KeadaanKomponen.DITEKAN))
    }

    @Test
    fun `fokus keyboard berubah ke keadaan Fokus`() {
        val pengelola = aturan.pasang { TombolKedua(teks = "Lihat detail", onKlik = {}) }

        aturan.onNodeWithText("Lihat detail").fokuskanDenganKeyboard(aturan, pengelola)

        aturan.onNodeWithText("Lihat detail").assert(keadaan(KeadaanKomponen.FOKUS))
    }

    @Test
    fun `tombol bahaya bisa ditekan, dan saat memuat tekanan diabaikan`() {
        var jumlahKlik = 0
        var memuat by mutableStateOf(false)
        aturan.pasang { TombolBahaya(teks = "Ajukan pembatalan", onKlik = { jumlahKlik++ }, memuat = memuat) }

        aturan.onNodeWithText("Ajukan pembatalan").assertAreaSentuhMinimal().performClick()
        memuat = true
        aturan.onNodeWithText("Ajukan pembatalan").performClick()

        assertEquals(1, jumlahKlik)
    }

    @Test
    fun `nonaktif tidak bisa ditekan dan menampilkan alasan`() {
        var jumlahKlik = 0
        aturan.pasang {
            TombolUtama(
                teks = "Verifikasi",
                onKlik = { jumlahKlik++ },
                aktif = false,
                alasanNonaktif = "Pencatat tidak boleh memverifikasi"
            )
        }

        aturan.onNodeWithText("Verifikasi")
            .assert(keadaan(KeadaanKomponen.NONAKTIF))
            .assertIsNotEnabled()
        aturan.onNodeWithText("Pencatat tidak boleh memverifikasi").assertIsDisplayed()
        assertEquals(0, jumlahKlik)
    }

    @Test
    fun `memuat menampilkan indikator dan mengabaikan tekan ulang`() {
        var jumlahKlik = 0
        aturan.pasang { TombolUtama(teks = "Simpan", onKlik = { jumlahKlik++ }, memuat = true) }

        aturan.onNodeWithText("Simpan").assert(keadaan(KeadaanKomponen.MEMUAT)).performClick()
        aturan.onNodeWithContentDescription("Memuat", useUnmergedTree = true).assertExists()
        assertEquals(0, jumlahKlik)
    }

    @Test
    fun `berhasil menampilkan tanda centang`() {
        aturan.pasang { TombolTeks(teks = "Simpan", onKlik = {}, berhasil = true) }

        aturan.onNodeWithText("Simpan").assert(keadaan(KeadaanKomponen.BERHASIL))
        aturan.onNodeWithContentDescription("Berhasil", useUnmergedTree = true).assertExists()
    }

    @Test
    fun `tombol ikon punya label pembaca layar dan area sentuh 48 dp`() {
        aturan.pasang {
            TombolIkon(ikon = painterResource(R.drawable.dad_ikon_tutup), label = "Tutup", onKlik = {})
        }

        aturan.onNodeWithContentDescription("Tutup")
            .assertHasClickAction()
            .assertAreaSentuhMinimal()
            .assert(keadaan(KeadaanKomponen.NORMAL))
    }

    @Test
    fun `tombol aksi mengambang bisa ditekan dan memuat`() {
        var jumlahKlik = 0
        aturan.pasang {
            TombolAksiMengambang(
                teks = "Pesanan baru",
                ikon = painterResource(R.drawable.dad_ikon_tambah),
                onKlik = { jumlahKlik++ },
                modifier = Modifier.testTag("fab")
            )
        }

        aturan.onNodeWithText("Pesanan baru", useUnmergedTree = true).assertIsDisplayed()
        aturan.onNodeWithTag("fab").assertHasClickAction().assertAreaSentuhMinimal().performClick()
        assertEquals(1, jumlahKlik)
    }

    @Test
    fun `tombol WhatsApp membuka tautan wa me dengan pesan`() {
        var dibuka: String? = null
        aturan.pasang {
            CompositionLocalProvider(LocalUriHandler provides PenanganUri { dibuka = it }) {
                TombolWhatsApp(nomor = "081234567890", pesan = "Halo Kak", onGagalMembuka = {})
            }
        }

        aturan.onNodeWithText("Kirim lewat WhatsApp").assertIsEnabled().assertAreaSentuhMinimal().performClick()

        assertEquals("https://wa.me/6281234567890?text=Halo%20Kak", dibuka)
    }

    @Test
    fun `tombol WhatsApp nonaktif bila nomor tidak valid`() {
        var dibuka: String? = null
        aturan.pasang {
            CompositionLocalProvider(LocalUriHandler provides PenanganUri { dibuka = it }) {
                TombolWhatsApp(nomor = "12", pesan = "Halo", onGagalMembuka = {})
            }
        }

        aturan.onNodeWithText("Kirim lewat WhatsApp").assertIsNotEnabled()
        aturan.onNodeWithText("Nomor WhatsApp tidak valid").assertIsDisplayed()
        assertNull(dibuka)
    }

    private class PenanganUri(private val saatDibuka: (String) -> Unit) : UriHandler {
        override fun openUri(uri: String) = saatDibuka(uri)
    }
}
