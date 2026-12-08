package id.desainajadulu.fitur.akses.sesi

import androidx.datastore.preferences.core.PreferenceDataStoreFactory
import id.desainajadulu.core.data.akses.Pengguna
import id.desainajadulu.fitur.akses.keamanan.HashPin
import id.desainajadulu.fitur.akses.keamanan.PenyandiAesGcm
import java.io.File
import javax.crypto.KeyGenerator
import javax.crypto.SecretKey
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.cancel
import kotlinx.coroutines.test.runTest
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Rule
import org.junit.Test
import org.junit.rules.TemporaryFolder

/** Token sesi wajib tersimpan terenkripsi (TASK-017 langkah 2). */
class PenyimpanSesiTerenkripsiTest {
    @get:Rule
    val folder = TemporaryFolder()

    private val cakupan = CoroutineScope(SupervisorJob() + Dispatchers.IO)
    private val kunci = buatKunci()
    private val sesi =
        SesiTersimpan(
            token = "token-rahasia-uji-0123456789-abcdefghij",
            kedaluwarsa = "2027-01-07T08:00:00+07:00",
            pengguna = Pengguna("u1", "Admin Uji", "ADMIN"),
            pin = HashPin(iterasi = 1_000).buat("246810"),
            biometrikAktif = true,
            gagalPin = 2
        )

    private fun buatKunci(): SecretKey = KeyGenerator.getInstance("AES").apply { init(256) }.generateKey()

    private fun berkas() = File(folder.root, "sesi_akses.preferences_pb")

    private fun penyimpan() = PenyimpanSesiTerenkripsi(
        PreferenceDataStoreFactory.create(scope = cakupan) { berkas() },
        PenyandiAesGcm { kunci }
    )

    @After
    fun tutup() {
        cakupan.cancel()
    }

    @Test
    fun `sesi tersimpan bisa dibaca kembali utuh`() = runTest {
        val p = penyimpan()
        assertEquals(HasilBacaSesi.Kosong, p.baca())
        p.simpan(sesi)
        assertEquals(HasilBacaSesi.Ada(sesi), p.baca())
    }

    @Test
    fun `berkas di HP tidak memuat token, nama, atau hash PIN dalam teks biasa`() = runTest {
        penyimpan().simpan(sesi)
        val isiBerkas = berkas().readBytes().toString(Charsets.ISO_8859_1)
        assertFalse(isiBerkas.contains(sesi.token))
        assertFalse(isiBerkas.contains("Admin Uji"))
        assertFalse(isiBerkas.contains(sesi.pin!!.hash))
    }

    @Test
    fun `hapus mengosongkan sesi`() = runTest {
        val p = penyimpan()
        p.simpan(sesi)
        p.hapus()
        assertEquals(HasilBacaSesi.Kosong, p.baca())
    }

    @Test
    fun `sesi yang tidak bisa didekripsi dilaporkan rusak, bukan membuat aplikasi berhenti`() = runTest {
        // Meniru kunci Keystore yang hilang, misalnya setelah kunci layar HP dihapus.
        var kunciSekarang = kunci
        val p =
            PenyimpanSesiTerenkripsi(
                PreferenceDataStoreFactory.create(scope = cakupan) { berkas() },
                PenyandiAesGcm { kunciSekarang }
            )
        p.simpan(sesi)
        kunciSekarang = buatKunci()
        assertEquals(HasilBacaSesi.Rusak, p.baca())
    }
}
