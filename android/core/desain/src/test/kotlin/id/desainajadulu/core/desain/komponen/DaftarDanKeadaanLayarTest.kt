package id.desainajadulu.core.desain.komponen

import androidx.compose.material3.Text
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.test.assert
import androidx.compose.ui.test.assertIsDisplayed
import androidx.compose.ui.test.junit4.v2.createComposeRule
import androidx.compose.ui.test.onNodeWithContentDescription
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.performTouchInput
import androidx.compose.ui.test.swipeDown
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner

@RunWith(RobolectricTestRunner::class)
class DaftarDanKeadaanLayarTest {
    @get:Rule
    val aturan = createComposeRule()

    private val kosong: @androidx.compose.runtime.Composable () -> Unit = {
        LayarKosong(judul = "Belum ada pesanan", keterangan = "Pesanan baru muncul di sini.")
    }

    @Test
    fun `kerangka memuat menggantikan ikon berputar`() {
        aturan.pasang { KerangkaMemuat(modifier = Modifier.testTag("kerangka")) }

        aturan.onNodeWithTag("kerangka").assert(keadaan(KeadaanKomponen.MEMUAT))
        aturan.onNodeWithContentDescription("Memuat").assertExists()
    }

    @Test
    fun `layar kosong berisi penjelasan dan ajakan bertindak`() {
        var jumlahKlik = 0
        aturan.pasang {
            LayarKosong(
                judul = "Belum ada pesanan",
                keterangan = "Pesanan baru muncul di sini.",
                teksAksi = "Buat pesanan",
                onAksi = { jumlahKlik++ },
                modifier = Modifier.testTag("kosong")
            )
        }

        aturan.onNodeWithTag("kosong").assert(keadaan(KeadaanKomponen.KOSONG))
        aturan.onNodeWithText("Belum ada pesanan").assertIsDisplayed()
        aturan.onNodeWithText("Pesanan baru muncul di sini.").assertIsDisplayed()
        aturan.onNodeWithText("Buat pesanan").assertAreaSentuhMinimal().performClick()
        assertEquals(1, jumlahKlik)
    }

    @Test
    fun `layar galat berisi penjelasan dan tombol Coba lagi`() {
        var jumlahCoba = 0
        aturan.pasang {
            LayarGalat(
                keterangan = "Periksa koneksi internet.",
                onCobaLagi = { jumlahCoba++ },
                modifier = Modifier.testTag("galat")
            )
        }

        aturan.onNodeWithTag("galat").assert(keadaan(KeadaanKomponen.GALAT))
        aturan.onNodeWithText("Data gagal dimuat").assertIsDisplayed()
        aturan.onNodeWithText("Coba lagi").assertAreaSentuhMinimal().performClick()
        assertEquals(1, jumlahCoba)
    }

    @Test
    fun `daftar memuat menampilkan kerangka`() {
        aturan.pasang {
            DaftarDad(item = emptyList<String>(), kunci = { it }, memuat = true, kosong = kosong) { Text(it) }
        }

        aturan.onNodeWithContentDescription("Memuat").assertExists()
        aturan.onNodeWithText("Belum ada pesanan").assertDoesNotExist()
    }

    @Test
    fun `daftar kosong menampilkan layar kosong`() {
        aturan.pasang {
            DaftarDad(item = emptyList<String>(), kunci = { it }, kosong = kosong) { Text(it) }
        }

        aturan.onNodeWithText("Belum ada pesanan").assertIsDisplayed()
    }

    @Test
    fun `daftar galat menampilkan layar galat dengan Coba lagi`() {
        var jumlahCoba = 0
        aturan.pasang {
            DaftarDad(
                item = emptyList<String>(),
                kunci = { it },
                pesanGalat = "Server tidak menjawab.",
                onCobaLagi = { jumlahCoba++ },
                kosong = kosong
            ) { Text(it) }
        }

        aturan.onNodeWithText("Server tidak menjawab.").assertIsDisplayed()
        aturan.onNodeWithText("Coba lagi").performClick()
        assertEquals(1, jumlahCoba)
    }

    @Test
    fun `daftar berisi menampilkan item dan meminta halaman berikutnya di ujung`() {
        var jumlahMuat = 0
        aturan.pasang {
            DaftarDad(
                item = listOf("DAD-0001", "DAD-0002"),
                kunci = { it },
                onMuatBerikutnya = { jumlahMuat++ },
                kosong = kosong
            ) { Text(it) }
        }

        aturan.onNodeWithText("DAD-0001").assertIsDisplayed()
        aturan.onNodeWithText("DAD-0002").assertIsDisplayed()
        aturan.runOnIdle { assertEquals(1, jumlahMuat) }
    }

    @Test
    fun `daftar memuat berikutnya menampilkan indikator di bawah`() {
        aturan.pasang {
            DaftarDad(
                item = listOf("DAD-0001"),
                kunci = { it },
                memuatBerikutnya = true,
                onMuatBerikutnya = {},
                kosong = kosong
            ) { Text(it) }
        }

        aturan.onNodeWithContentDescription("Memuat data berikutnya").assertExists()
    }

    @Test
    fun `tarik ke bawah menyegarkan daftar`() {
        var disegarkan = false
        aturan.pasang {
            DaftarDad(
                item = listOf("DAD-0001"),
                kunci = { it },
                onSegarkan = { disegarkan = true },
                kosong = kosong,
                modifier = Modifier.testTag("daftar")
            ) { Text(it) }
        }

        aturan.onNodeWithTag("daftar").performTouchInput { swipeDown() }

        aturan.runOnIdle { assertTrue(disegarkan) }
    }
}
