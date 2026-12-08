package id.desainajadulu.core.desain.komponen

import androidx.compose.material3.SnackbarHostState
import androidx.compose.material3.Text
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.remember
import androidx.compose.ui.test.assert
import androidx.compose.ui.test.assertIsDisplayed
import androidx.compose.ui.test.assertIsEnabled
import androidx.compose.ui.test.assertIsNotEnabled
import androidx.compose.ui.test.junit4.v2.createComposeRule
import androidx.compose.ui.test.onNodeWithContentDescription
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.performTextInput
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner

@RunWith(RobolectricTestRunner::class)
class LapisanDadTest {
    @get:Rule
    val aturan = createComposeRule()

    @Test
    fun `snackbar dengan Batalkan melaporkan pembatalan`() {
        var dibatalkan: Boolean? = null
        aturan.pasang {
            val host = remember { SnackbarHostState() }
            HostSnackbarDad(host)
            LaunchedEffect(Unit) {
                dibatalkan = host.tampilkanDenganBatalkan("Pesanan diarsipkan", teksBatalkan = "Batalkan")
            }
        }

        aturan.onNodeWithText("Pesanan diarsipkan").assertIsDisplayed()
        aturan.onNodeWithText("Batalkan").assertAreaSentuhMinimal().performClick()

        aturan.runOnIdle { assertEquals(true, dibatalkan) }
    }

    @Test
    fun `snackbar berhasil menampilkan centang`() {
        aturan.pasang {
            val host = remember { SnackbarHostState() }
            HostSnackbarDad(host)
            LaunchedEffect(Unit) { host.tampilkanBerhasil("Pembayaran tercatat") }
        }

        aturan.onNodeWithText("Pembayaran tercatat").assertIsDisplayed()
        aturan.onNodeWithContentDescription("Berhasil", useUnmergedTree = true).assertExists()
    }

    @Test
    fun `dialog konfirmasi memanggil aksi atau menutup`() {
        var dikonfirmasi = false
        var ditutup = false
        aturan.pasang {
            DialogKonfirmasi(
                judul = "Kirim penawaran?",
                isi = "Penawaran akan dikirim ke pelanggan.",
                teksKonfirmasi = "Kirim",
                onKonfirmasi = { dikonfirmasi = true },
                onTutup = { ditutup = true }
            )
        }

        aturan.onNodeWithText("Kirim penawaran?").assertIsDisplayed()
        aturan.onNodeWithText("Batal").assertAreaSentuhMinimal().performClick()
        assertTrue(ditutup)
        aturan.onNodeWithText("Kirim").assertAreaSentuhMinimal().performClick()
        assertTrue(dikonfirmasi)
    }

    @Test
    fun `dialog konfirmasi memuat mengabaikan tekan ulang`() {
        var jumlah = 0
        aturan.pasang {
            DialogKonfirmasi(
                judul = "Kirim penawaran?",
                isi = "Isi",
                teksKonfirmasi = "Kirim",
                onKonfirmasi = { jumlah++ },
                onTutup = {},
                memuat = true
            )
        }

        aturan.onNodeWithText("Kirim").assert(keadaan(KeadaanKomponen.MEMUAT)).performClick()
        assertEquals(0, jumlah)
    }

    @Test
    fun `dialog berbahaya wajib mengisi alasan sebelum konfirmasi`() {
        var alasan: String? = null
        aturan.pasang {
            DialogBerbahaya(
                judul = "Batalkan pesanan?",
                isi = "Pesanan DAD-0012 akan dibatalkan.",
                teksKonfirmasi = "Batalkan pesanan",
                onKonfirmasi = { alasan = it },
                onTutup = {}
            )
        }

        aturan.onNodeWithText("Batalkan pesanan").assertIsNotEnabled()
        aturan.onNodeWithText("Isi alasan terlebih dahulu", useUnmergedTree = true).assertExists()

        aturan.onNodeWithContentDescription("Alasan").performTextInput("   ")
        aturan.onNodeWithText("Batalkan pesanan").assertIsNotEnabled()
        assertNull(alasan)

        aturan.onNodeWithContentDescription("Alasan").performTextInput("Pelanggan membatalkan ")
        aturan.onNodeWithText("Batalkan pesanan").assertIsEnabled().assertAreaSentuhMinimal().performClick()

        assertEquals("Pelanggan membatalkan", alasan)
    }

    @Test
    fun `bottom sheet punya judul dan tombol Tutup berlabel`() {
        var ditutup = false
        aturan.pasang {
            LembarBawahDad(judul = "Detail pesanan", onTutup = { ditutup = true }) {
                Text("DAD-0012")
            }
        }

        aturan.onNodeWithText("Detail pesanan").assertIsDisplayed()
        aturan.onNodeWithText("DAD-0012").assertIsDisplayed()
        aturan.onNodeWithContentDescription("Tutup").assertAreaSentuhMinimal().performClick()
        aturan.runOnIdle { assertTrue(ditutup) }
    }
}
