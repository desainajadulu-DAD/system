package id.desainajadulu.fitur.kasir.layar

import id.desainajadulu.core.data.HasilData
import id.desainajadulu.core.data.KodeGalatKlien
import id.desainajadulu.core.data.kasir.BarisTransaksiKasir
import id.desainajadulu.core.data.kasir.IndikatorKasir
import id.desainajadulu.core.data.kasir.KasirRepository
import id.desainajadulu.core.data.kasir.OrangKasir
import id.desainajadulu.core.data.kasir.PelangganTransaksiKasir
import id.desainajadulu.core.data.kasir.PenutupanSesiKasir
import id.desainajadulu.core.data.kasir.PermintaanBukaKasir
import id.desainajadulu.core.data.kasir.PermintaanTahapAntrean
import id.desainajadulu.core.data.kasir.PermintaanTransaksiKasir
import id.desainajadulu.core.data.kasir.PermintaanTutupKasir
import id.desainajadulu.core.data.kasir.ProdukKasirServer
import id.desainajadulu.core.data.kasir.ResponsAntreanKasir
import id.desainajadulu.core.data.kasir.ResponsIndikatorKasir
import id.desainajadulu.core.data.kasir.ResponsProdukKasir
import id.desainajadulu.core.data.kasir.ResponsSesiAktif
import id.desainajadulu.core.data.kasir.ResponsSesiKasir
import id.desainajadulu.core.data.kasir.ResponsTahapAntrean
import id.desainajadulu.core.data.kasir.ResponsTransaksiKasir
import id.desainajadulu.core.data.kasir.RincianPecahan
import id.desainajadulu.core.data.kasir.RingkasanSesiKasir
import id.desainajadulu.core.data.kasir.SesiKasir
import id.desainajadulu.core.data.kasir.TransaksiKasir
import id.desainajadulu.fitur.kasir.data.GudangKasirMemori
import id.desainajadulu.fitur.kasir.model.LangkahKasir
import id.desainajadulu.fitur.kasir.model.PelangganKasir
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

/** Server palsu bersumber resmi: mencatat permintaan dan menjawab seperti server TASK-070. Harga uji fiktif. */
private class ServerPalsu : KasirRepository {
    override val sumberResmi = true
    var sesi: SesiKasir? = null
    var gagalTransaksi: HasilData.Galat? = null
    val kunciTransaksi = mutableListOf<String>()
    val pelangganTransaksi = mutableListOf<String?>()
    val catatanTransaksi = mutableListOf<List<String?>>()
    var wajibCatatan = false
    val permintaanTutup = mutableListOf<PermintaanTutupKasir>()
    private var nomor = 0

    private val kasir = OrangKasir("usr-1", "Ayura")
    override suspend fun daftarProduk() = HasilData.Berhasil(
        ResponsProdukKasir(
            listOf(
                ProdukKasirServer(
                    "P06-V1", "Stempel", "Persegi", "Identitas", "pcs", 80_000, 1, null, wajibCatatan, true
                )
            )
        )
    )

    override suspend fun sesiAktif() = HasilData.Berhasil(ResponsSesiAktif(sesi?.takeIf { it.status == "DIBUKA" }))

    override suspend fun bukaKasir(permintaan: PermintaanBukaKasir): HasilData<ResponsSesiKasir> {
        val baru = SesiKasir(
            id = "sesi-server-1",
            nomor = "KSR-2026-0001",
            status = "DIBUKA",
            kasir = kasir,
            dibukaPada = "2026-12-14T08:00:00+07:00",
            saldoAwalRp = permintaan.saldoAwalRp,
            ringkasan = RingkasanSesiKasir(0, 0, 0, permintaan.saldoAwalRp),
            penutupan = null,
            verifikasi = null
        )
        sesi = baru
        return HasilData.Berhasil(ResponsSesiKasir(baru))
    }

    override suspend fun buatTransaksi(permintaan: PermintaanTransaksiKasir): HasilData<ResponsTransaksiKasir> {
        kunciTransaksi += permintaan.kunciIdempotensi
        pelangganTransaksi += permintaan.pelangganId
        catatanTransaksi += permintaan.baris.map { it.catatan }
        gagalTransaksi?.let { return it }
        nomor += 1
        val baris = permintaan.baris.map {
            BarisTransaksiKasir(
                it.kodeProduk,
                "Stempel",
                "Persegi",
                "pcs",
                80_000,
                it.jumlah,
                80_000L * it.jumlah,
                it.catatan
            )
        }
        val total = baris.sumOf { it.subtotalRp }
        val s = checkNotNull(sesi)
        sesi = s.copy(
            ringkasan = s.ringkasan.copy(
                jumlahTransaksi = s.ringkasan.jumlahTransaksi + 1,
                tunaiMasukRp = s.ringkasan.tunaiMasukRp + total,
                seharusnyaDiLaciRp = s.ringkasan.seharusnyaDiLaciRp + total
            )
        )
        val transaksi = TransaksiKasir(
            id = "trx-$nomor",
            nomor = "PSN-2026-" + nomor.toString().padStart(5, '0'),
            sesiId = s.id,
            kasir = kasir,
            pelanggan = permintaan.pelangganId?.let { PelangganTransaksiKasir(it, "Andi Uji", "6281200000001") },
            dibuatPada = "2026-12-14T09:00:00+07:00",
            baris = baris,
            totalRp = total,
            metode = permintaan.metode,
            diterimaRp = permintaan.diterimaRp,
            kembalianRp = permintaan.diterimaRp?.minus(total),
            status = "LUNAS",
            perluDikerjakan = true,
            nomorAmbil = nomor.toString()
        )
        return HasilData.Berhasil(ResponsTransaksiKasir(transaksi))
    }

    override suspend fun tutupKasir(sesiId: String, permintaan: PermintaanTutupKasir): HasilData<ResponsSesiKasir> {
        permintaanTutup += permintaan
        val s = checkNotNull(sesi)
        val selisih = permintaan.uangFisikRp - s.ringkasan.seharusnyaDiLaciRp
        val ditutup = s.copy(
            status = "DITUTUP",
            penutupan = PenutupanSesiKasir(
                permintaan.rincianPecahan,
                permintaan.uangFisikRp,
                selisih,
                permintaan.alasanSelisih,
                kasir,
                "2026-12-14T20:00:00+07:00"
            )
        )
        sesi = ditutup
        return HasilData.Berhasil(ResponsSesiKasir(ditutup))
    }

    override suspend fun indikator() = HasilData.Berhasil(ResponsIndikatorKasir(IndikatorKasir(0, 0, emptyList())))

    override suspend fun antrean(cari: String?) = HasilData.Berhasil(ResponsAntreanKasir(emptyList()))

    override suspend fun ubahTahap(nomor: String, permintaan: PermintaanTahapAntrean): HasilData<ResponsTahapAntrean> =
        HasilData.Galat(404, "TIDAK_DITEMUKAN", null)
}

/** TASK-070 (KB-K): layar kasir tersambung server, server adalah sumber nomor, harga, dan ringkasan uang. */
@OptIn(ExperimentalCoroutinesApi::class)
class KasirServerTest {
    private val server = ServerPalsu()
    private val gudang = GudangKasirMemori()
    private var urutanId = 0

    @Before
    fun siapkan() = Dispatchers.setMain(UnconfinedTestDispatcher())

    @After
    fun bersihkan() = Dispatchers.resetMain()

    private fun model() = KasirViewModel(gudang, server, buatId = { "kunci-${++urutanId}" })

    private fun KasirViewModel.siapBayar() {
        tambah(keadaan.value.produk.first())
        lihatKeranjang()
        keBayar()
        ubahDiterima(100_000)
    }

    @Test
    fun `produk dan harga dibaca dari server tanpa label data contoh`() {
        val keadaan = model().keadaan.value
        assertTrue(keadaan.tersambungServer)
        assertEquals(listOf("P06-V1"), keadaan.produk.map { it.kode })
        assertEquals(80_000L, keadaan.produk.first().hargaRp)
    }

    @Test
    fun `buka kasir memakai sesi dan nomor dari server`() {
        val model = model()
        model.bukaKasir(200_000)
        val keadaan = model.keadaan.value
        assertTrue(keadaan.kasirBuka)
        assertEquals("sesi-server-1", keadaan.sesi?.id)
        assertEquals(200_000L, keadaan.seharusnyaDiLaciRp)
        assertEquals("sesi-server-1", gudang.sesi?.id)
    }

    @Test
    fun `sesi yang sudah dibuka di server diikuti saat layar dibuka`() {
        model().bukaKasir(150_000)
        val baru = KasirViewModel(GudangKasirMemori(), server)
        assertEquals("sesi-server-1", baru.keadaan.value.sesi?.id)
        assertEquals(150_000L, baru.keadaan.value.saldoAwalRp)
    }

    @Test
    fun `transaksi memakai nomor resmi dan ringkasan server`() {
        val model = model()
        model.bukaKasir(200_000)
        model.siapBayar()
        model.selesaikan()
        val keadaan = model.keadaan.value
        assertEquals(LangkahKasir.SELESAI, keadaan.langkah)
        assertEquals("PSN-2026-00001", keadaan.transaksiTerakhir?.nomor)
        assertEquals(20_000L, keadaan.transaksiTerakhir?.kembalianRp)
        assertEquals(280_000L, keadaan.seharusnyaDiLaciRp)
        assertEquals(1, keadaan.ringkasan.jumlahTransaksi)
        assertFalse(keadaan.memproses)
    }

    @Test
    fun `gagal kirim menyimpan keranjang dan kirim ulang memakai kunci yang sama`() {
        val model = model()
        model.bukaKasir(200_000)
        model.siapBayar()
        server.gagalTransaksi = HasilData.Galat(0, KodeGalatKlien.JARINGAN_GAGAL, null)
        model.selesaikan()
        val gagal = model.keadaan.value
        assertEquals(LangkahKasir.BAYAR, gagal.langkah)
        assertEquals(1, gagal.keranjang.jumlahBarang)
        assertEquals(KodeGalatKlien.JARINGAN_GAGAL, gagal.galat?.kode)
        assertFalse(gagal.memproses)

        model.sambungan.galatDitampilkan()
        server.gagalTransaksi = null
        model.selesaikan()
        assertEquals(LangkahKasir.SELESAI, model.keadaan.value.langkah)
        assertNull(model.keadaan.value.galat)
        assertEquals(2, server.kunciTransaksi.size)
        assertEquals(server.kunciTransaksi[0], server.kunciTransaksi[1])
    }

    @Test
    fun `produk wajib catatan tidak bisa dibayar sebelum catatan terisi dan catatannya terkirim`() {
        server.wajibCatatan = true
        val model = model()
        model.bukaKasir(200_000)
        model.tambah(model.keadaan.value.produk.first())
        model.lihatKeranjang()
        model.keBayar()
        assertEquals(LangkahKasir.KERANJANG, model.keadaan.value.langkah)
        model.ubahCatatan("P06-V1", "CV MAJU\nTinta biru")
        model.keBayar()
        model.ubahDiterima(100_000)
        model.selesaikan()
        assertEquals(listOf(listOf<String?>("CV MAJU\nTinta biru")), server.catatanTransaksi)
        val baris = model.keadaan.value.transaksiTerakhir?.keranjang?.baris?.single()
        assertEquals("CV MAJU\nTinta biru", baris?.catatan)
        assertTrue(baris?.produk?.wajibCatatan == true)
    }

    @Test
    fun `pelanggan terpilih terkirim, tercetak di struk, lalu kembali ke pelanggan umum`() {
        val model = model()
        model.bukaKasir(200_000)
        model.siapBayar()
        model.pelanggan.pilih(PelangganKasir("plg-1", "Andi Uji", "6281200000001"))
        model.selesaikan()
        assertEquals(listOf<String?>("plg-1"), server.pelangganTransaksi)
        val keadaan = model.keadaan.value
        assertEquals(PelangganKasir("plg-1", "Andi Uji", "6281200000001"), keadaan.transaksiTerakhir?.pelanggan)
        assertNull(keadaan.pelanggan)
        model.transaksiBaru()
        model.siapBayar()
        model.selesaikan()
        assertEquals(listOf<String?>("plg-1", null), server.pelangganTransaksi)
        assertNull(model.keadaan.value.transaksiTerakhir?.pelanggan)
    }

    @Test
    fun `ganti pelanggan setelah gagal memakai kunci baru`() {
        val model = model()
        model.bukaKasir(200_000)
        model.siapBayar()
        server.gagalTransaksi = HasilData.Galat(0, KodeGalatKlien.JARINGAN_GAGAL, null)
        model.selesaikan()
        model.pelanggan.pilih(PelangganKasir("plg-2", "Budi Uji", null))
        model.selesaikan()
        assertEquals(2, server.kunciTransaksi.toSet().size)
    }

    @Test
    fun `isi berubah setelah gagal memakai kunci baru`() {
        val model = model()
        model.bukaKasir(200_000)
        model.siapBayar()
        server.gagalTransaksi = HasilData.Galat(0, KodeGalatKlien.JARINGAN_GAGAL, null)
        model.selesaikan()
        model.ubahDiterima(150_000)
        model.selesaikan()
        assertEquals(2, server.kunciTransaksi.toSet().size)
    }

    @Test
    fun `tutup kasir dikirim ke server dengan rincian pecahan`() {
        val model = model()
        model.bukaKasir(200_000)
        assertTrue(model.tutup.mulai())
        model.tutup.ubahJumlah(100_000, 2)
        model.tutup.ajukan()
        model.tutup.konfirmasi()
        val keadaan = model.keadaan.value
        assertEquals(200_000L, keadaan.hasilTutup?.penutupan?.uangFisikRp)
        assertEquals(0L, keadaan.hasilTutup?.penutupan?.selisihRp)
        assertFalse(keadaan.kasirBuka)
        assertEquals(RincianPecahan(100_000, 2), server.permintaanTutup.single().rincianPecahan.single())
    }
}
