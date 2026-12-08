package id.desainajadulu.fitur.akses

import id.desainajadulu.core.data.HasilData
import id.desainajadulu.core.data.KodeGalatKlien
import id.desainajadulu.core.data.akses.AksesRepository
import id.desainajadulu.core.data.akses.FakeAksesRepository
import id.desainajadulu.core.data.akses.PermintaanMasuk
import id.desainajadulu.core.data.akses.ResponsMasuk
import id.desainajadulu.fitur.akses.DataUjiAkses.PIN
import id.desainajadulu.fitur.akses.DataUjiAkses.admin
import id.desainajadulu.fitur.akses.DataUjiAkses.kodeBenar
import id.desainajadulu.fitur.akses.DataUjiAkses.owner
import id.desainajadulu.fitur.akses.DataUjiAkses.penggunaAdmin
import id.desainajadulu.fitur.akses.DataUjiAkses.sesiDenganPin
import id.desainajadulu.fitur.akses.sesi.HasilBacaSesi
import id.desainajadulu.fitur.akses.sesi.PenyimpanSesi
import id.desainajadulu.fitur.akses.sesi.PenyimpanSesiMemori
import id.desainajadulu.fitur.akses.sesi.SesiTersimpan
import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.test.StandardTestDispatcher
import kotlinx.coroutines.test.TestScope
import kotlinx.coroutines.test.advanceUntilIdle
import kotlinx.coroutines.test.runTest
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

/** Alur login, verifikasi dua langkah, PIN, sidik jari, dan sesi dicabut (TASK-017, AKS-02 sampai AKS-04). */
@OptIn(ExperimentalCoroutinesApi::class)
class PengelolaAksesTest {
    private fun TestScope.pengelola(
        penyimpan: PenyimpanSesi = PenyimpanSesiMemori(),
        repositori: AksesRepository = RepositoriAksesUji(),
        biometrikTersedia: Boolean = false
    ) = PengelolaAkses(
        repositori = repositori,
        penyimpan = penyimpan,
        biometrik = { biometrikTersedia },
        cakupan = this,
        namaPerangkat = "HP Uji",
        hashPin = DataUjiAkses.hashPinUji,
        pengerjaBerat = StandardTestDispatcher(testScheduler)
    ).also {
        it.mulai()
        advanceUntilIdle()
    }

    private fun TestScope.lakukan(aksi: () -> Unit) {
        aksi()
        advanceUntilIdle()
    }

    // --- Login ---

    @Test
    fun `tanpa sesi tersimpan, aplikasi membuka layar masuk tanpa pesan`() = runTest {
        assertEquals(KeadaanAkses.PerluMasuk(), pengelola().keadaan.value)
    }

    @Test
    fun `Admin masuk lalu diminta membuat PIN, sesi tersimpan tanpa PIN`() = runTest {
        val penyimpan = PenyimpanSesiMemori()
        val p = pengelola(penyimpan)

        lakukan { p.masuk(" ${admin.nomorHp} ", admin.kataSandi) }

        assertEquals(KeadaanAkses.PerluBuatPin(penggunaAdmin), p.keadaan.value)
        assertNull(penyimpan.isi!!.pin)
        assertEquals(penyimpan.isi!!.token, p.tokenAktif())
        assertFalse(p.proses.value.sedangMemproses)
    }

    @Test
    fun `kata sandi salah menampilkan pesan server dan tetap di layar masuk`() = runTest {
        val p = pengelola()
        lakukan { p.masuk(admin.nomorHp, "salah") }

        assertTrue(p.keadaan.value is KeadaanAkses.PerluMasuk)
        assertEquals(PesanAkses("KREDENSIAL_SALAH", "Nomor HP atau kata sandi salah."), p.proses.value.galat)
        assertNull(p.tokenAktif())
    }

    @Test
    fun `akun terkunci karena lima kali gagal ditampilkan dengan pesan server`() = runTest {
        val p = pengelola(repositori = FakeAksesRepository(skenarioMasuk = "akun-terkunci"))
        lakukan { p.masuk(admin.nomorHp, admin.kataSandi) }
        assertEquals("AKUN_TERKUNCI", p.proses.value.galat!!.kode)
    }

    // --- Verifikasi dua langkah (Owner dan Manager) ---

    @Test
    fun `Owner wajib verifikasi dua langkah sebelum mendapat sesi`() = runTest {
        val penyimpan = PenyimpanSesiMemori()
        val p = pengelola(penyimpan)

        lakukan { p.masuk(owner.nomorHp, owner.kataSandi) }

        assertTrue(p.keadaan.value is KeadaanAkses.PerluDuaLangkah)
        assertNull(penyimpan.isi)
        assertNull(p.tokenAktif())
    }

    @Test
    fun `kode verifikasi salah ditolak, kode benar lanjut ke pembuatan PIN`() = runTest {
        val p = pengelola()
        lakukan { p.masuk(owner.nomorHp, owner.kataSandi) }

        lakukan { p.verifikasiDuaLangkah("000000") }
        assertTrue(p.keadaan.value is KeadaanAkses.PerluDuaLangkah)
        assertEquals("KODE_VERIFIKASI_SALAH", p.proses.value.galat!!.kode)

        lakukan { p.verifikasiDuaLangkah(kodeBenar) }
        val keadaan = p.keadaan.value as KeadaanAkses.PerluBuatPin
        assertEquals("OWNER", keadaan.pengguna.peran)
        assertNull(p.proses.value.galat)
    }

    @Test
    fun `waktu verifikasi habis membawa kembali ke layar masuk dengan pesan`() = runTest {
        val p = pengelola(repositori = FakeAksesRepository(skenarioDuaLangkah = "tantangan-kedaluwarsa"))
        lakukan { p.masuk(owner.nomorHp, owner.kataSandi) }
        lakukan { p.verifikasiDuaLangkah(kodeBenar) }

        val keadaan = p.keadaan.value as KeadaanAkses.PerluMasuk
        assertEquals("TANTANGAN_KEDALUWARSA", keadaan.alasan!!.kode)
    }

    @Test
    fun `batal verifikasi dua langkah kembali ke layar masuk`() = runTest {
        val p = pengelola()
        lakukan { p.masuk(owner.nomorHp, owner.kataSandi) }
        p.batalDuaLangkah()
        assertEquals(KeadaanAkses.PerluMasuk(), p.keadaan.value)
    }

    // --- PIN dan sidik jari ---

    @Test
    fun `membuat PIN menyimpan hash, bukan PIN asli, lalu membuka aplikasi`() = runTest {
        val penyimpan = PenyimpanSesiMemori()
        val p = pengelola(penyimpan)
        lakukan { p.masuk(admin.nomorHp, admin.kataSandi) }

        lakukan { p.buatPin(PIN) }

        assertEquals(KeadaanAkses.Terbuka(penggunaAdmin), p.keadaan.value)
        val pin = penyimpan.isi!!.pin!!
        assertFalse(pin.hash.contains(PIN))
        assertTrue(DataUjiAkses.hashPinUji.cocok(PIN, pin))
    }

    @Test
    fun `bila HP punya sidik jari, setelah PIN dibuat aplikasi menawarkan sidik jari`() = runTest {
        val penyimpan = PenyimpanSesiMemori()
        val p = pengelola(penyimpan, biometrikTersedia = true)
        lakukan { p.masuk(admin.nomorHp, admin.kataSandi) }
        lakukan { p.buatPin(PIN) }
        assertEquals(KeadaanAkses.TawarkanBiometrik(penggunaAdmin), p.keadaan.value)

        lakukan { p.aturBiometrik(true) }

        assertEquals(KeadaanAkses.Terbuka(penggunaAdmin), p.keadaan.value)
        assertTrue(penyimpan.isi!!.biometrikAktif)
    }

    @Test
    fun `aplikasi dibuka ulang terkunci dan PIN benar membukanya`() = runTest {
        val p = pengelola(PenyimpanSesiMemori(sesiDenganPin()))
        assertEquals(KeadaanAkses.Terkunci(penggunaAdmin, biometrikAktif = false, sisaPercobaan = 5), p.keadaan.value)
        assertNotNull(p.tokenAktif())

        lakukan { p.bukaDenganPin(PIN) }

        assertEquals(KeadaanAkses.Terbuka(penggunaAdmin), p.keadaan.value)
    }

    @Test
    fun `PIN salah mengurangi sisa percobaan dan tersimpan walau aplikasi ditutup`() = runTest {
        val penyimpan = PenyimpanSesiMemori(sesiDenganPin())
        val p = pengelola(penyimpan)

        lakukan { p.bukaDenganPin("111111") }

        assertEquals(4, (p.keadaan.value as KeadaanAkses.Terkunci).sisaPercobaan)
        assertEquals(PesanAkses(KodeAkses.PIN_SALAH), p.proses.value.galat)
        assertEquals(1, penyimpan.isi!!.gagalPin)

        val dibukaUlang = pengelola(penyimpan)
        assertEquals(4, (dibukaUlang.keadaan.value as KeadaanAkses.Terkunci).sisaPercobaan)
    }

    @Test
    fun `PIN benar setelah salah mengembalikan hitungan gagal ke nol`() = runTest {
        val penyimpan = PenyimpanSesiMemori(sesiDenganPin(gagalPin = 3))
        val p = pengelola(penyimpan)
        lakukan { p.bukaDenganPin(PIN) }
        assertEquals(0, penyimpan.isi!!.gagalPin)
    }

    @Test
    fun `PIN salah lima kali menghapus sesi dan meminta masuk dengan kata sandi`() = runTest {
        val penyimpan = PenyimpanSesiMemori(sesiDenganPin(gagalPin = 4))
        val p = pengelola(penyimpan)

        lakukan { p.bukaDenganPin("111111") }

        assertEquals(KeadaanAkses.PerluMasuk(PesanAkses(KodeAkses.PIN_TERLALU_SERING_SALAH)), p.keadaan.value)
        assertNull(penyimpan.isi)
        assertNull(p.tokenAktif())
    }

    @Test
    fun `sidik jari membuka aplikasi hanya bila sudah diaktifkan`() = runTest {
        val tanpa = pengelola(PenyimpanSesiMemori(sesiDenganPin(biometrikAktif = false)))
        lakukan { tanpa.bukaDenganBiometrik() }
        assertTrue(tanpa.keadaan.value is KeadaanAkses.Terkunci)

        val dengan = pengelola(PenyimpanSesiMemori(sesiDenganPin(biometrikAktif = true)))
        lakukan { dengan.bukaDenganBiometrik() }
        assertTrue(dengan.keadaan.value is KeadaanAkses.Terbuka)
    }

    // --- Sesi dicabut ---

    @Test
    fun `sesi dicabut Owner saat aplikasi dibuka membawa ke layar masuk dengan pesan server`() = runTest {
        val penyimpan = PenyimpanSesiMemori(sesiDenganPin())
        val p = pengelola(penyimpan, repositori = FakeAksesRepository(skenarioSesi = "dicabut"))

        lakukan { p.bukaDenganPin(PIN) }

        val keadaan = p.keadaan.value as KeadaanAkses.PerluMasuk
        assertEquals("SESI_DICABUT", keadaan.alasan!!.kode)
        assertTrue(keadaan.alasan.pesan.orEmpty().contains("dicabut"))
        assertNull(penyimpan.isi)
        assertNull(p.tokenAktif())
    }

    @Test
    fun `sesi dicabut saat aplikasi sedang dipakai membawa ke layar masuk`() = runTest {
        val penyimpan = PenyimpanSesiMemori(sesiDenganPin())
        val p = pengelola(penyimpan)
        lakukan { p.bukaDenganPin(PIN) }
        assertTrue(p.keadaan.value is KeadaanAkses.Terbuka)

        lakukan { p.sesiTidakBerlaku("SESI_DICABUT", "Sesi dicabut Owner.") }

        assertEquals(KeadaanAkses.PerluMasuk(PesanAkses("SESI_DICABUT", "Sesi dicabut Owner.")), p.keadaan.value)
        assertNull(penyimpan.isi)
        assertNull(p.tokenAktif())
    }

    @Test
    fun `tanpa internet, PIN benar tetap membuka aplikasi`() = runTest {
        val repositori = RepositoriAksesUji(jawabanSesi = HasilData.Galat(0, KodeGalatKlien.JARINGAN_GAGAL, null))
        val p = pengelola(PenyimpanSesiMemori(sesiDenganPin()), repositori)
        lakukan { p.bukaDenganPin(PIN) }
        assertEquals(KeadaanAkses.Terbuka(penggunaAdmin), p.keadaan.value)
    }

    // --- Keadaan tersimpan yang tidak wajar ---

    @Test
    fun `sesi tanpa PIN (aplikasi tertutup sebelum PIN dibuat) dihapus`() = runTest {
        val penyimpan = PenyimpanSesiMemori(sesiDenganPin().copy(pin = null))
        val p = pengelola(penyimpan)
        assertEquals(KeadaanAkses.PerluMasuk(), p.keadaan.value)
        assertNull(penyimpan.isi)
    }

    @Test
    fun `sesi yang tidak bisa dibaca dihapus dan pengguna diberi tahu`() = runTest {
        var dihapus = false
        val rusak =
            object : PenyimpanSesi {
                override suspend fun baca() = HasilBacaSesi.Rusak

                override suspend fun simpan(sesi: SesiTersimpan) = Unit

                override suspend fun hapus() {
                    dihapus = true
                }
            }
        val p = pengelola(rusak)
        assertEquals(KeadaanAkses.PerluMasuk(PesanAkses(KodeAkses.SESI_RUSAK)), p.keadaan.value)
        assertTrue(dihapus)
    }

    @Test
    fun `keluar memberi tahu server lalu menghapus sesi di HP`() = runTest {
        val penyimpan = PenyimpanSesiMemori(sesiDenganPin())
        val repositori = RepositoriAksesUji()
        val p = pengelola(penyimpan, repositori)
        lakukan { p.bukaDenganPin(PIN) }

        lakukan { p.keluar() }

        assertEquals(KeadaanAkses.PerluMasuk(), p.keadaan.value)
        assertEquals(1, repositori.jumlahKeluar)
        assertNull(penyimpan.isi)
    }

    @Test
    fun `tekanan ganda saat proses berjalan hanya mengirim satu permintaan`() = runTest {
        var jumlahMasuk = 0
        val repositori =
            object : AksesRepository by FakeAksesRepository() {
                override suspend fun masuk(permintaan: PermintaanMasuk): HasilData<ResponsMasuk> {
                    jumlahMasuk++
                    return FakeAksesRepository().masuk(permintaan)
                }
            }
        val p = pengelola(repositori = repositori)
        p.masuk(admin.nomorHp, admin.kataSandi)
        p.masuk(admin.nomorHp, admin.kataSandi)
        advanceUntilIdle()
        assertEquals(1, jumlahMasuk)
    }
}
