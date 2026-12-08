package id.desainajadulu.fitur.akses.layar

import androidx.compose.material3.Text
import androidx.compose.ui.test.SemanticsNodeInteraction
import androidx.compose.ui.test.assertCountEquals
import androidx.compose.ui.test.assertHeightIsAtLeast
import androidx.compose.ui.test.assertIsDisplayed
import androidx.compose.ui.test.assertWidthIsAtLeast
import androidx.compose.ui.test.hasContentDescription
import androidx.compose.ui.test.hasSetTextAction
import androidx.compose.ui.test.junit4.ComposeContentTestRule
import androidx.compose.ui.test.junit4.v2.createComposeRule
import androidx.compose.ui.test.onAllNodesWithText
import androidx.compose.ui.test.onNodeWithContentDescription
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.performScrollTo
import androidx.compose.ui.test.performTextInput
import androidx.compose.ui.unit.dp
import androidx.test.espresso.Espresso
import id.desainajadulu.core.data.akses.AksesRepository
import id.desainajadulu.core.data.akses.FakeAksesRepository
import id.desainajadulu.core.desain.TemaDad
import id.desainajadulu.fitur.akses.DataUjiAkses
import id.desainajadulu.fitur.akses.DataUjiAkses.PIN
import id.desainajadulu.fitur.akses.DataUjiAkses.admin
import id.desainajadulu.fitur.akses.DataUjiAkses.kodeBenar
import id.desainajadulu.fitur.akses.DataUjiAkses.owner
import id.desainajadulu.fitur.akses.DataUjiAkses.sesiDenganPin
import id.desainajadulu.fitur.akses.HasilBiometrik
import id.desainajadulu.fitur.akses.PemintaBiometrik
import id.desainajadulu.fitur.akses.PengelolaAkses
import id.desainajadulu.fitur.akses.RepositoriAksesUji
import id.desainajadulu.fitur.akses.TeksBiometrik
import id.desainajadulu.fitur.akses.sesi.PenyimpanSesi
import id.desainajadulu.fitur.akses.sesi.PenyimpanSesiMemori
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.cancel
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config

/** Uji layar akses: login, verifikasi dua langkah, PIN, sidik jari, dan sesi dicabut (TASK-017). */
@RunWith(RobolectricTestRunner::class)
// Ukuran HP umum (Pixel 6-an). Bawaan Robolectric 320 x 470 dp terlalu pendek untuk layar akses yang kini
// berisi ikon kepala dan kaki merek; di layar sependek itu formulir tetap bisa digulir.
@Config(qualifiers = "w411dp-h891dp")
class GerbangAksesTest {
    @get:Rule
    val aturan = createComposeRule()

    private val cakupan = CoroutineScope(SupervisorJob() + Dispatchers.Main.immediate)

    /** Pengganti dialog sidik jari sistem: menjawab [hasil] dan menghitung berapa kali diminta. */
    private class PemintaUji(var hasil: HasilBiometrik = HasilBiometrik.Berhasil) : PemintaBiometrik {
        var jumlahDiminta = 0

        override fun minta(teks: TeksBiometrik, onHasil: (HasilBiometrik) -> Unit) {
            jumlahDiminta++
            onHasil(hasil)
        }
    }

    private fun pasang(
        penyimpan: PenyimpanSesi = PenyimpanSesiMemori(),
        repositori: AksesRepository = RepositoriAksesUji(),
        biometrikTersedia: Boolean = false,
        peminta: PemintaBiometrik = PemintaUji()
    ): PengelolaAkses {
        val pengelola =
            PengelolaAkses(
                repositori = repositori,
                penyimpan = penyimpan,
                biometrik = { biometrikTersedia },
                cakupan = cakupan,
                namaPerangkat = "HP Uji",
                hashPin = DataUjiAkses.hashPinUji,
                pengerjaBerat = Dispatchers.Main.immediate
            )
        aturan.setContent {
            TemaDad { GerbangAkses(pengelola, peminta) { pengguna -> Text("Isi aplikasi untuk ${pengguna.nama}") } }
        }
        pengelola.mulai()
        aturan.waitForIdle()
        return pengelola
    }

    @After
    fun tutup() {
        cakupan.cancel()
    }

    // --- Layar masuk ---

    @Test
    fun `isian kosong menampilkan galat di setiap kolom`() {
        pasang()
        aturan.onNodeWithText("Masuk").performClick()
        aturan.onNodeWithText("Nomor HP wajib diisi").assertIsDisplayed()
        aturan.onNodeWithText("Kata sandi wajib diisi").assertIsDisplayed()
    }

    @Test
    fun `nomor HP bukan nomor Indonesia ditolak sebelum dikirim`() {
        pasang()
        aturan.isi("Nomor HP", "0212345678")
        aturan.isi("Kata sandi", "apa saja")
        aturan.onNodeWithText("Masuk").performClick()
        aturan.onNodeWithText("Nomor HP harus diawali 08, 628, atau +628").assertIsDisplayed()
    }

    @Test
    fun `kata sandi salah menampilkan pesan dari server`() {
        pasang()
        aturan.masuk(admin.nomorHp, "salah")
        aturan.onNodeWithText("Nomor HP atau kata sandi salah.").assertIsDisplayed()
    }

    @Test
    fun `Admin masuk, membuat PIN dua kali sama, lalu aplikasi terbuka`() {
        val penyimpan = PenyimpanSesiMemori()
        pasang(penyimpan)

        aturan.masuk(admin.nomorHp, admin.kataSandi)
        aturan.onNodeWithText("Buat PIN 6 angka").assertIsDisplayed()
        aturan.ketikPin(PIN)
        aturan.onNodeWithText("Ulangi PIN").assertIsDisplayed()
        aturan.ketikPin(PIN)

        aturan.onNodeWithText("Isi aplikasi untuk Admin Contoh").assertIsDisplayed()
        assertEquals(true, DataUjiAkses.hashPinUji.cocok(PIN, penyimpan.isi!!.pin!!))
    }

    @Test
    fun `PIN ulangan yang berbeda mengulang dari awal dengan pesan`() {
        pasang()
        aturan.masuk(admin.nomorHp, admin.kataSandi)
        aturan.ketikPin(PIN)
        aturan.ketikPin("111111")

        aturan.onNodeWithText("PIN tidak sama. Buat PIN lagi dari awal.").assertIsDisplayed()
        aturan.onNodeWithText("Buat PIN 6 angka").assertIsDisplayed()
    }

    @Test
    fun `kembali di langkah ulangi PIN kembali ke langkah buat PIN`() {
        pasang()
        aturan.masuk(admin.nomorHp, admin.kataSandi)
        aturan.ketikPin(PIN)
        aturan.onNodeWithText("Ulangi PIN").assertIsDisplayed()

        aturan.tekanKembali()

        aturan.onNodeWithText("Buat PIN 6 angka").assertIsDisplayed()
        aturan.onNodeWithContentDescription("PIN, 0 dari 6 angka terisi").assertIsDisplayed()
    }

    // --- Verifikasi dua langkah ---

    @Test
    fun `Owner wajib mengisi kode verifikasi, kode salah ditolak dengan pesan`() {
        pasang()
        aturan.masuk(owner.nomorHp, owner.kataSandi)
        aturan.onNodeWithText("Verifikasi dua langkah").assertIsDisplayed()

        aturan.isi("Kode verifikasi", "000000")
        aturan.onNodeWithText("Verifikasi").performClick()
        aturan.onNodeWithText(
            "Kode verifikasi salah. Periksa kode di aplikasi autentikator lalu coba lagi."
        ).assertIsDisplayed()
    }

    @Test
    fun `kode verifikasi benar lanjut ke pembuatan PIN`() {
        pasang()
        aturan.masuk(owner.nomorHp, owner.kataSandi)
        aturan.isi("Kode verifikasi", kodeBenar)
        aturan.onNodeWithText("Verifikasi").performClick()
        aturan.onNodeWithText("Buat PIN 6 angka").assertIsDisplayed()
    }

    @Test
    fun `kode kurang dari 6 angka ditolak sebelum dikirim`() {
        pasang()
        aturan.masuk(owner.nomorHp, owner.kataSandi)
        aturan.isi("Kode verifikasi", "123")
        aturan.onNodeWithText("Verifikasi").performClick()
        aturan.onNodeWithText("Kode harus 6 angka").assertIsDisplayed()
    }

    @Test
    fun `kembali dari verifikasi dua langkah membuka layar masuk lagi`() {
        pasang()
        aturan.masuk(owner.nomorHp, owner.kataSandi)

        aturan.tekanKembali()

        aturan.onNodeWithText("Masuk ke DAD Tim").assertIsDisplayed()
    }

    // --- Buka dengan PIN dan sidik jari ---

    @Test
    fun `aplikasi dibuka ulang meminta PIN, PIN salah menampilkan sisa percobaan`() {
        pasang(PenyimpanSesiMemori(sesiDenganPin()))
        aturan.onNodeWithText("Halo, Admin Contoh").assertIsDisplayed()

        aturan.ketikPin("111111")
        aturan.onNodeWithText("PIN salah. Sisa 4 kali percobaan.").assertIsDisplayed()

        aturan.ketikPin(PIN)
        aturan.onNodeWithText("Isi aplikasi untuk Admin Contoh").assertIsDisplayed()
    }

    @Test
    fun `PIN salah lima kali kembali ke layar masuk dengan pesan`() {
        val penyimpan = PenyimpanSesiMemori(sesiDenganPin(gagalPin = 4))
        pasang(penyimpan)

        aturan.ketikPin("111111")

        aturan.onNodeWithText("Masuk ke DAD Tim").assertIsDisplayed()
        aturan.onNodeWithText(
            "PIN salah 5 kali. Demi keamanan, silakan masuk lagi dengan nomor HP dan kata sandi."
        ).assertIsDisplayed()
        assertNull(penyimpan.isi)
    }

    @Test
    fun `tombol angka PIN memenuhi area sentuh minimal`() {
        pasang(PenyimpanSesiMemori(sesiDenganPin()))
        aturan.onNodeWithText("5").assertHeightIsAtLeast(48.dp).assertWidthIsAtLeast(48.dp)
        aturan.onNodeWithContentDescription("Hapus angka").assertHeightIsAtLeast(48.dp)
    }

    @Test
    fun `sidik jari aktif langsung diminta saat aplikasi dibuka dan membukanya`() {
        val peminta = PemintaUji(HasilBiometrik.Berhasil)
        pasang(PenyimpanSesiMemori(sesiDenganPin(biometrikAktif = true)), peminta = peminta)

        aturan.onNodeWithText("Isi aplikasi untuk Admin Contoh").assertIsDisplayed()
        assertEquals(1, peminta.jumlahDiminta)
    }

    @Test
    fun `sidik jari dibatalkan tetap di layar PIN dan bisa diminta lagi`() {
        val peminta = PemintaUji(HasilBiometrik.Dibatalkan)
        pasang(PenyimpanSesiMemori(sesiDenganPin(biometrikAktif = true)), peminta = peminta)
        aturan.onNodeWithText("Halo, Admin Contoh").assertIsDisplayed()

        peminta.hasil = HasilBiometrik.Berhasil
        // Tombol sidik jari kini berupa ikon di papan PIN (pola layar kunci HP).
        aturan.onNodeWithContentDescription("Buka dengan sidik jari").performScrollTo().performClick()

        aturan.onNodeWithText("Isi aplikasi untuk Admin Contoh").assertIsDisplayed()
        assertEquals(2, peminta.jumlahDiminta)
    }

    @Test
    fun `sidik jari gagal menampilkan pesan dari sistem`() {
        val peminta = PemintaUji(HasilBiometrik.Gagal("Terlalu banyak percobaan."))
        pasang(PenyimpanSesiMemori(sesiDenganPin(biometrikAktif = true)), peminta = peminta)
        aturan.onNodeWithText("Terlalu banyak percobaan.").assertIsDisplayed()
    }

    @Test
    fun `setelah PIN dibuat, sidik jari ditawarkan dan bisa diaktifkan`() {
        val penyimpan = PenyimpanSesiMemori()
        pasang(penyimpan, biometrikTersedia = true)
        aturan.masuk(admin.nomorHp, admin.kataSandi)
        aturan.ketikPin(PIN)
        aturan.ketikPin(PIN)
        aturan.onNodeWithText("Buka dengan sidik jari?").assertIsDisplayed()

        aturan.onNodeWithText("Aktifkan sidik jari").performClick()

        aturan.onNodeWithText("Isi aplikasi untuk Admin Contoh").assertIsDisplayed()
        assertEquals(true, penyimpan.isi!!.biometrikAktif)
    }

    @Test
    fun `lupa PIN meminta konfirmasi lalu kembali ke layar masuk`() {
        val penyimpan = PenyimpanSesiMemori(sesiDenganPin())
        pasang(penyimpan)
        aturan.onNodeWithText("Lupa PIN? Masuk dengan kata sandi").performScrollTo().performClick()
        aturan.onNodeWithText("Masuk dengan kata sandi?").assertIsDisplayed()

        aturan.onNodeWithText("Masuk lagi").performClick()

        aturan.onNodeWithText("Masuk ke DAD Tim").assertIsDisplayed()
        assertNull(penyimpan.isi)
    }

    // --- Sesi dicabut ---

    @Test
    fun `sesi dicabut Owner saat membuka dengan PIN membawa ke layar masuk dengan pesan jelas`() {
        pasang(PenyimpanSesiMemori(sesiDenganPin()), repositori = FakeAksesRepository(skenarioSesi = "dicabut"))

        aturan.ketikPin(PIN)

        aturan.onNodeWithText("Masuk ke DAD Tim").assertIsDisplayed()
        aturan.onNodeWithText(
            "Sesi Anda di HP ini dicabut oleh Owner. Silakan masuk lagi atau hubungi Owner."
        ).assertIsDisplayed()
    }

    @Test
    fun `sesi dicabut saat aplikasi sedang dipakai melepas isi aplikasi dan membuka layar masuk`() {
        val pengelola = pasang(PenyimpanSesiMemori(sesiDenganPin()))
        aturan.ketikPin(PIN)
        aturan.onNodeWithText("Isi aplikasi untuk Admin Contoh").assertIsDisplayed()

        // Seperti laporan PencegatSesi saat server menjawab 401 SESI_DICABUT.
        pengelola.sesiTidakBerlaku("SESI_DICABUT", "Sesi Anda di HP ini dicabut oleh Owner.")
        aturan.waitForIdle()

        aturan.onNodeWithText("Masuk ke DAD Tim").assertIsDisplayed()
        aturan.onNodeWithText("Sesi Anda di HP ini dicabut oleh Owner.").assertIsDisplayed()
        aturan.onAllNodesWithText("Isi aplikasi untuk Admin Contoh").assertCountEquals(0)
    }
}

private fun ComposeContentTestRule.kolom(label: String): SemanticsNodeInteraction =
    onNode(hasContentDescription(label) and hasSetTextAction())

private fun ComposeContentTestRule.isi(label: String, teks: String) {
    kolom(label).performTextInput(teks)
}

private fun ComposeContentTestRule.masuk(nomorHp: String, kataSandi: String) {
    isi("Nomor HP", nomorHp)
    isi("Kata sandi", kataSandi)
    onNodeWithText("Masuk").performClick()
    waitForIdle()
}

private fun ComposeContentTestRule.ketikPin(pin: String) {
    pin.forEach { onNodeWithText(it.toString()).performScrollTo().performClick() }
    waitForIdle()
}

private fun ComposeContentTestRule.tekanKembali() {
    waitForIdle()
    Espresso.pressBack()
    waitForIdle()
}
