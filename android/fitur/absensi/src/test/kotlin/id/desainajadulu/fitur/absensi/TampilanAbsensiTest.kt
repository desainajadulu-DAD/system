package id.desainajadulu.fitur.absensi

import android.graphics.Bitmap
import android.graphics.Color
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.material3.Surface
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.asAndroidBitmap
import androidx.compose.ui.test.assertIsDisplayed
import androidx.compose.ui.test.assertIsEnabled
import androidx.compose.ui.test.assertIsNotEnabled
import androidx.compose.ui.test.captureToImage
import androidx.compose.ui.test.hasText
import androidx.compose.ui.test.junit4.v2.createComposeRule
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.onRoot
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.performScrollTo
import androidx.compose.ui.test.performScrollToNode
import id.desainajadulu.core.data.absensi.FakeAbsensiRepository
import id.desainajadulu.core.data.absensi.LokasiPerangkat
import id.desainajadulu.core.desain.TemaDad
import id.desainajadulu.core.desain.komponen.TombolUtama
import id.desainajadulu.fitur.absensi.layar.LayarAbsensi
import id.desainajadulu.fitur.absensi.layar.LayarRiwayatAbsensi
import id.desainajadulu.fitur.absensi.layar.TAG_ABSENSI
import id.desainajadulu.fitur.absensi.layar.TAG_CENTANG_PRIVASI
import id.desainajadulu.fitur.absensi.layar.TAG_PERINGATAN
import id.desainajadulu.fitur.absensi.layar.TAG_TOMBOL_ABSEN
import id.desainajadulu.fitur.absensi.lokasi.HasilLokasi
import java.io.ByteArrayOutputStream
import java.io.File
import java.time.OffsetDateTime
import java.time.YearMonth
import org.junit.Assert.assertTrue
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode

/**
 * Uji layar absensi (TASK-074) dan pembuat tangkapan layar untuk tinjauan Owner dan perbandingan dengan Stitch.
 * Gambar disimpan di `fitur/absensi/build/tangkapan-layar/`.
 */
@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(qualifiers = "w411dp-h891dp")
class TampilanAbsensiTest {
    @get:Rule
    val aturan = createComposeRule()

    private val pesan = mutableListOf<Pair<String, Boolean>>()
    private val jam = OffsetDateTime.parse("2026-12-15T08:12:30+07:00")

    private fun simpan(nama: String) {
        val folder = File("build/tangkapan-layar").apply { mkdirs() }
        val gambar = aturan.onRoot().captureToImage().asAndroidBitmap()
        File(folder, "$nama.png").outputStream().use { gambar.compress(Bitmap.CompressFormat.PNG, KUALITAS, it) }
    }

    private fun pasang(gelap: Boolean = false, isi: @Composable () -> Unit) {
        aturan.setContent { TemaDad(gelap = gelap) { Surface(Modifier.fillMaxSize()) { isi() } } }
        aturan.waitForIdle()
    }

    /** JPEG kecil berwarna sebagai pengganti swafoto. */
    private fun jpegContoh(): ByteArray {
        val bmp = Bitmap.createBitmap(UKURAN_FOTO, UKURAN_FOTO, Bitmap.Config.ARGB_8888).apply {
            eraseColor(Color.rgb(0xB7, 0x9B, 0xE0))
        }
        return ByteArrayOutputStream().use {
            bmp.compress(Bitmap.CompressFormat.JPEG, KUALITAS_JPEG, it)
            it.toByteArray()
        }
    }

    private fun kameraPalsu(): @Composable (onFoto: (ByteArray) -> Unit, onTutup: () -> Unit) -> Unit =
        { onFoto, _ -> TombolUtama("Jepret palsu", { onFoto(jpegContoh()) }) }

    private fun absensi(skenario: Map<String, String> = emptyMap(), gelap: Boolean = false): AbsensiViewModel {
        val model = AbsensiViewModel(
            FakeAbsensiRepository(skenario = skenario, sekarang = { jam }),
            { HasilLokasi.Berhasil(LokasiPerangkat(3.3285, 99.1625, 12.0)) }
        )
        pasang(gelap) {
            LayarAbsensi(
                onKembali = {},
                onBukaRiwayat = {},
                onPesan = { t, b -> pesan += t to b },
                izinLokasi = { true },
                kamera = kameraPalsu(),
                model = model
            )
        }
        return model
    }

    private fun gulir(teks: String) =
        aturan.onNodeWithTag(TAG_ABSENSI).performScrollToNode(hasText(teks, substring = true))

    private fun ambilSwafoto() {
        gulir("Ambil swafoto")
        aturan.onNodeWithText("Ambil swafoto").performClick()
        aturan.onNodeWithText("Jepret palsu").performClick()
        aturan.waitForIdle()
    }

    @Test
    fun `pemberitahuan privasi harus dicentang sebelum setuju`() {
        absensi()
        aturan.onNodeWithText("Data yang dicatat").assertIsDisplayed()
        aturan.onNodeWithText("Setuju dan lanjut").assertIsNotEnabled()
        simpan("1-privasi")
        aturan.onNodeWithTag(TAG_CENTANG_PRIVASI).performClick()
        aturan.onNodeWithText("Setuju dan lanjut").assertIsEnabled().performClick()
        aturan.waitForIdle()
        aturan.onNodeWithTag(TAG_TOMBOL_ABSEN).assertExists()
        assertTrue(pesan.last().second)
    }

    @Test
    fun `absen masuk dengan swafoto lalu ringkasan terisi`() {
        absensi(mapOf("hariIniAbsensi" to "belum-absen"))
        aturan.onNodeWithText("Selasa, 15 Desember 2026").assertIsDisplayed()
        aturan.onNodeWithTag(TAG_TOMBOL_ABSEN).performScrollTo()
        aturan.onNodeWithText("Absen masuk").assertIsNotEnabled()
        aturan.onNodeWithText("Ambil swafoto dulu.").assertIsDisplayed()
        simpan("2-absen-awal")
        ambilSwafoto()
        aturan.onNodeWithTag(TAG_TOMBOL_ABSEN).performScrollTo()
        aturan.onNodeWithText("Absen masuk").assertIsEnabled()
        simpan("2-absen-siap")
        aturan.onNodeWithTag(TAG_TOMBOL_ABSEN).performClick()
        aturan.waitForIdle()
        gulir("Terlambat 12 menit")
        aturan.onNodeWithText("Terlambat 12 menit").assertIsDisplayed()
        aturan.onNodeWithText("Absen pulang").assertExists()
        assertTrue(pesan.any { it.first == "Absen masuk tercatat." })
        simpan("2-absen-masuk")
    }

    @Test
    fun `absen di luar area menampilkan peringatan`() {
        absensi(mapOf("hariIniAbsensi" to "belum-absen", "absen" to "di-luar-area"))
        ambilSwafoto()
        aturan.onNodeWithTag(TAG_TOMBOL_ABSEN).performScrollTo().performClick()
        aturan.waitForIdle()
        aturan.onNodeWithTag(TAG_PERINGATAN).performScrollTo().assertIsDisplayed()
        simpan("2-absen-di-luar-area")
    }

    @Test
    fun `hari libur tanpa tombol absen`() {
        absensi(mapOf("hariIniAbsensi" to "libur"))
        aturan.onNodeWithText("Hari ini libur").assertIsDisplayed()
        aturan.onNodeWithTag(TAG_TOMBOL_ABSEN).assertDoesNotExist()
        simpan("2-absen-libur")
    }

    @Test
    fun `absen sudah masuk mode gelap`() {
        absensi(mapOf("hariIniAbsensi" to "sudah-masuk"), gelap = true)
        aturan.onNodeWithText("Belum absen pulang").assertIsDisplayed()
        simpan("2-absen-gelap")
    }

    @Test
    fun `riwayat bulan berjalan dengan ringkasan`() {
        val model = RiwayatAbsensiViewModel(FakeAbsensiRepository(sekarang = { jam })) { YearMonth.of(2026, 12) }
        pasang { LayarRiwayatAbsensi(onKembali = {}, model = model) }
        aturan.onNodeWithText("Desember 2026").assertIsDisplayed()
        aturan.onNodeWithText("Hadir").assertIsDisplayed()
        simpan("3-riwayat")
        aturan.onNodeWithText("Desember 2026").assertIsDisplayed()
    }

    private companion object {
        const val KUALITAS = 100
        const val KUALITAS_JPEG = 85
        const val UKURAN_FOTO = 64
    }
}
