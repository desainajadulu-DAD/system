package id.desainajadulu.fitur.kasir.layar

import id.desainajadulu.core.data.HasilData
import id.desainajadulu.core.data.kasir.FakeVoidKasirRepository
import id.desainajadulu.core.data.kasir.OrangKasir
import id.desainajadulu.core.data.kasir.PermintaanAjukanVoid
import id.desainajadulu.core.data.kasir.PermintaanKeputusanVoid
import id.desainajadulu.core.data.kasir.ResponsDaftarVoid
import id.desainajadulu.core.data.kasir.ResponsPengajuanVoid
import id.desainajadulu.core.data.kasir.ResponsTransaksiSesi
import id.desainajadulu.core.data.kasir.VoidKasirRepository
import id.desainajadulu.fitur.kasir.model.AturanVoid
import id.desainajadulu.fitur.kasir.model.TabVoid
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.test.UnconfinedTestDispatcher
import kotlinx.coroutines.test.resetMain
import kotlinx.coroutines.test.setMain
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test

private val KASIR = OrangKasir("usr-ayura", "Ayura")
private val MANAGER = OrangKasir("usr-ananda", "Ananda")

/** Server palsu: data awal dari contoh kontrak; tindakan diterapkan dengan aturan yang sama dan dicatat. */
private class VoidServerPalsu(private val dasar: VoidKasirRepository = FakeVoidKasirRepository()) :
    VoidKasirRepository by dasar {
    override val sumberResmi = true
    val ajukan = mutableListOf<PermintaanAjukanVoid>()
    val keputusan = mutableListOf<PermintaanKeputusanVoid>()
    var galatBerikut: HasilData.Galat? = null
    var muatTransaksi = 0

    override suspend fun transaksiSesi(sesiId: String): HasilData<ResponsTransaksiSesi> {
        muatTransaksi++
        return dasar.transaksiSesi(sesiId)
    }

    override suspend fun ajukan(
        transaksiId: String,
        permintaan: PermintaanAjukanVoid
    ): HasilData<ResponsPengajuanVoid> {
        ajukan += permintaan
        galatBerikut?.let {
            galatBerikut = null
            return it
        }
        val t = (dasar.transaksiSesi("s") as HasilData.Berhasil).data.transaksi.first { it.id == transaksiId }
        return HasilData.Berhasil(
            ResponsPengajuanVoid(
                AturanVoid.pengajuanContoh(t, permintaan.alasan, KASIR, "ADMIN", "2026-12-14T10:00:00+07:00")
            )
        )
    }

    override suspend fun putuskan(id: String, permintaan: PermintaanKeputusanVoid): HasilData<ResponsPengajuanVoid> {
        keputusan += permintaan
        val v = (dasar.daftar("MENUNGGU") as HasilData.Berhasil).data.pengajuan.first { it.id == id }
        val hasil = AturanVoid.putuskanContoh(
            v,
            permintaan.keputusan == "SETUJUI",
            permintaan.catatan,
            MANAGER,
            "2026-12-14T10:05:00+07:00"
        )
        return HasilData.Berhasil(ResponsPengajuanVoid(hasil))
    }

    override suspend fun daftar(status: String?): HasilData<ResponsDaftarVoid> = dasar.daftar(status)
}

@OptIn(ExperimentalCoroutinesApi::class)
class VoidViewModelTest {
    @Before
    fun siapkan() = Dispatchers.setMain(UnconfinedTestDispatcher())

    @After
    fun bersihkan() = Dispatchers.resetMain()

    @Test
    fun `tanpa sesi hanya tab persetujuan dan transaksi tidak dimuat`() {
        val server = VoidServerPalsu()
        val model = VoidViewModel(server, sesiId = null, pelaku = MANAGER, peran = "MANAGER")
        model.muat()
        val k = model.keadaan.value
        assertEquals(TabVoid.PERSETUJUAN, k.tab)
        assertEquals(0, server.muatTransaksi)
        model.pilihTab(TabVoid.TRANSAKSI)
        assertEquals(TabVoid.PERSETUJUAN, model.keadaan.value.tab)
        assertEquals(listOf("void-contoh-0001"), k.menunggu.isi.map { it.id })
    }

    @Test
    fun `transaksi yang sudah dibatalkan tidak bisa membuka lembar void`() {
        val model = VoidViewModel(VoidServerPalsu(), "ksr-contoh-0001", KASIR, "ADMIN")
        model.muat()
        val batal = model.keadaan.value.transaksi.isi.first { it.dibatalkan }
        model.mulaiAjukan(batal)
        assertNull(model.keadaan.value.ajukan)
    }

    @Test
    fun `alasan kosong tidak dikirim, alasan sah dikirim sekali dengan kunci idempotensi`() {
        val server = VoidServerPalsu()
        val model = VoidViewModel(server, "ksr-contoh-0001", KASIR, "ADMIN", buatId = { "kunci-1" })
        model.muat()
        val t = model.keadaan.value.transaksi.isi.first { it.bolehDiajukanVoid }
        model.mulaiAjukan(t)
        model.kirimAjukan("   ")
        assertTrue(server.ajukan.isEmpty())
        model.kirimAjukan("  Salah pilih varian  ")
        assertEquals(listOf(PermintaanAjukanVoid("kunci-1", "Salah pilih varian")), server.ajukan)
        val k = model.keadaan.value
        assertNull(k.ajukan)
        assertEquals("DIAJUKAN", k.pesan?.kode)
    }

    @Test
    fun `galat server ditampilkan dan lembar ditutup`() {
        val server = VoidServerPalsu().apply {
            galatBerikut =
                HasilData.Galat(409, "SESI_KASIR_SUDAH_DITUTUP", "Kasir sudah ditutup.")
        }
        val model = VoidViewModel(server, "ksr-contoh-0001", KASIR, "ADMIN")
        model.muat()
        model.mulaiAjukan(model.keadaan.value.transaksi.isi.first { it.bolehDiajukanVoid })
        model.kirimAjukan("Salah input")
        val k = model.keadaan.value
        assertEquals(PesanVoid("SESI_KASIR_SUDAH_DITUTUP", "Kasir sudah ditutup."), k.pesan)
        assertNull(k.ajukan)
        assertNull(k.memproses)
    }

    @Test
    fun `menyetujui butuh konfirmasi, menolak wajib beralasan`() {
        val server = VoidServerPalsu()
        val model = VoidViewModel(server, null, MANAGER, "MANAGER")
        model.muat()
        val v = model.keadaan.value.menunggu.isi.first()
        model.mulaiTolak(v)
        model.kirimTolak(" ")
        assertTrue(server.keputusan.isEmpty())
        model.kirimTolak("Barang sudah dibuat")
        assertEquals("TOLAK", server.keputusan.single().keputusan)
        assertEquals("Barang sudah dibuat", server.keputusan.single().catatan)

        model.mulaiSetujui(v)
        model.konfirmasiSetujui()
        assertEquals("SETUJUI", server.keputusan.last().keputusan)
        assertNull(server.keputusan.last().catatan)
    }

    @Test
    fun `pengajuan yang tidak boleh diputuskan pengguna ini tidak membuka dialog`() {
        val model = VoidViewModel(VoidServerPalsu(), null, KASIR, "ADMIN")
        model.muat()
        val v = model.keadaan.value.menunggu.isi.first().copy(bolehDiputuskan = false)
        model.mulaiSetujui(v)
        model.mulaiTolak(v)
        assertNull(model.keadaan.value.setujui)
        assertNull(model.keadaan.value.tolak)
    }

    @Test
    fun `data contoh - tindakan diterapkan di HP dan bertahan saat dimuat ulang`() {
        val model = VoidViewModel(FakeVoidKasirRepository(), "ksr-contoh-0001", KASIR, "ADMIN")
        model.muat()
        assertFalse(model.keadaan.value.tersambungServer)
        val t = model.keadaan.value.transaksi.isi.first { it.bolehDiajukanVoid }
        model.mulaiAjukan(t)
        model.kirimAjukan("Salah input")
        model.muat()
        val baru = model.keadaan.value.transaksi.isi.first { it.id == t.id }
        assertEquals("MENUNGGU", baru.pengajuanVoid?.status)
        assertFalse(baru.bolehDiajukanVoid)
    }
}
