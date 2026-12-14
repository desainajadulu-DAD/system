package id.desainajadulu.fitur.pesanan.layar

import android.graphics.Bitmap
import androidx.compose.ui.graphics.asAndroidBitmap
import androidx.compose.ui.test.assertCountEquals
import androidx.compose.ui.test.assertIsDisplayed
import androidx.compose.ui.test.captureToImage
import androidx.compose.ui.test.junit4.v2.createComposeRule
import androidx.compose.ui.test.onAllNodesWithText
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.onRoot
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.performScrollTo
import androidx.lifecycle.SavedStateHandle
import id.desainajadulu.core.data.pesanan.FakePesananRepository
import id.desainajadulu.core.desain.TemaDad
import id.desainajadulu.core.desain.komponen.VisualSnackbarDad
import java.io.File
import org.junit.Assert.assertEquals
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode

/**
 * Uji layar pesanan (TASK-040) dan pembuat tangkapan layar untuk tinjauan Owner.
 * Gambar disimpan di `fitur/pesanan/build/tangkapan-layar/`.
 */
@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(qualifiers = "w411dp-h891dp")
class TampilanPesananTest {
    @get:Rule
    val aturan = createComposeRule()

    private val repo = FakePesananRepository { "2026-12-14T09:15:00+07:00" }

    private fun simpan(nama: String) {
        val folder = File("build/tangkapan-layar").apply { mkdirs() }
        val gambar = aturan.onRoot().captureToImage().asAndroidBitmap()
        File(folder, "$nama.png").outputStream().use { gambar.compress(Bitmap.CompressFormat.PNG, KUALITAS, it) }
    }

    private fun pasangDetail(
        id: String = "psn-0003",
        bolehUbah: Boolean = true,
        tampilkanPembayaran: Boolean = true,
        pesan: MutableList<String> = mutableListOf()
    ) {
        aturan.setContent {
            TemaDad {
                LayarDetailPesanan(
                    id = id,
                    onKembali = {},
                    onUbahCatatan = { _, _ -> },
                    catatan = CatatanMasuk(null, null) {},
                    tampilkanPesan = { v: VisualSnackbarDad -> pesan += v.message },
                    bolehUbah = bolehUbah,
                    tampilkanPembayaran = tampilkanPembayaran,
                    model = DetailPesananViewModel(id, repo) { "kunci-tetap" }
                )
            }
        }
    }

    @Test
    fun `daftar menampilkan tanda terlambat, jalur, status, dan total`() {
        aturan.setContent {
            TemaDad {
                LayarDaftarPesanan(
                    onBukaPesanan = {},
                    model = DaftarPesananViewModel(SavedStateHandle(), repo, jedaCariMs = 0)
                )
            }
        }
        aturan.onNodeWithText("Terlambat 3 hari").assertIsDisplayed()
        aturan.onNodeWithText("PSN-2026-0001").assertIsDisplayed()
        aturan.onNodeWithText("30 pesanan · tenggat terdekat dulu").assertIsDisplayed()
        simpan("1-daftar")
    }

    @Test
    fun `daftar tanpa hak pembayaran tidak menampilkan total`() {
        aturan.setContent {
            TemaDad {
                LayarDaftarPesanan(
                    onBukaPesanan = {},
                    tampilkanTotal = false,
                    model = DaftarPesananViewModel(SavedStateHandle(), repo, jedaCariMs = 0)
                )
            }
        }
        aturan.onAllNodesWithText("Rp", substring = true).assertCountEquals(0)
    }

    @Test
    fun `detail menampilkan garis waktu, item per jalur, pembayaran, dan tindakan dengan konfirmasi`() {
        val pesan = mutableListOf<String>()
        pasangDetail(pesan = pesan)
        aturan.onNodeWithText("Pesanan PSN-2026-0003").assertIsDisplayed()
        aturan.onNodeWithText("Terlambat 1 hari").assertIsDisplayed()
        aturan.onNodeWithText("Jalur Cetak").performScrollTo().assertIsDisplayed()
        aturan.onNodeWithText("Jalur Proyek").performScrollTo().assertIsDisplayed()
        aturan.onNodeWithText("Menunggu verifikasi 1 bukti").performScrollTo().assertIsDisplayed()
        simpan("2-detail")

        aturan.onNodeWithText("Pindahkan ke QC").performClick()
        aturan.onNodeWithText("Pindahkan ke QC?").assertIsDisplayed()
        simpan("3-konfirmasi")
        aturan.onNodeWithText("Pindahkan").performClick()
        aturan.waitForIdle()
        assertEquals(listOf("Status dipindahkan ke QC"), pesan)
        aturan.onNodeWithText("Lulus QC").assertIsDisplayed()
    }

    @Test
    fun `peran tanpa hak ubah tidak melihat tindakan, dan tanpa hak bayar tidak melihat pembayaran`() {
        pasangDetail(bolehUbah = false, tampilkanPembayaran = false)
        aturan.onNodeWithText("Tindakan lain tidak tersedia untuk peran Anda").assertIsDisplayed()
        aturan.onAllNodesWithText("Pindahkan ke QC").assertCountEquals(0)
        aturan.onAllNodesWithText("Aksi pesanan").assertCountEquals(0)
        aturan.onAllNodesWithText("Pembayaran").assertCountEquals(0)
        simpan("4-detail-tanpa-tindakan")
    }

    @Test
    fun `pesanan yang tidak ada menampilkan keadaan tidak ditemukan`() {
        pasangDetail(id = "psn-9999")
        aturan.onNodeWithText("Pesanan tidak ditemukan").assertIsDisplayed()
    }

    private companion object {
        const val KUALITAS = 100
    }
}
