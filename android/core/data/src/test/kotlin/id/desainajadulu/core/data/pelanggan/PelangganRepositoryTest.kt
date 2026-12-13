package id.desainajadulu.core.data.pelanggan

import id.desainajadulu.core.data.HasilData
import id.desainajadulu.core.data.contoh.PembacaContoh
import kotlinx.coroutines.test.runTest
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

class PelangganRepositoryTest {
    private val pembaca = PembacaContoh()
    private val waktu = "2026-12-13T09:30:00+07:00"

    private fun repo(skenario: Map<String, String> = emptyMap()) = FakePelangganRepository(pembaca, skenario) { waktu }

    private fun permintaanBuat() =
        pembaca.bacaPermintaan("pelanggan", "buatPelanggan", "permintaan", PermintaanBuatPelanggan.serializer())

    private fun <T> berhasil(hasil: HasilData<T>): T = (hasil as HasilData.Berhasil).data

    // Tes kontrak sisi Android: setiap contoh pelanggan harus bisa dibaca model Kotlin tanpa galat.
    @Test
    fun `semua contoh pelanggan dari kontrak cocok dengan model Kotlin`() {
        val modul = "pelanggan"
        pembaca.bacaPermintaan(modul, "ubahPelanggan", "permintaan", PermintaanUbahPelanggan.serializer())
        permintaanBuat()
        listOf(
            "daftarPelanggan" to ResponsDaftarPelanggan.serializer(),
            "cekWhatsappPelanggan" to ResponsCekWhatsapp.serializer(),
            "detailPelanggan" to ResponsDetailPelanggan.serializer(),
            "buatPelanggan" to ResponsDetailPelanggan.serializer(),
            "ubahPelanggan" to ResponsDetailPelanggan.serializer()
        ).forEach { (endpoint, serializer) ->
            pembaca.daftar(modul, endpoint).filter { it.jenis.name != "PERMINTAAN" }.forEach {
                pembaca.jawab(modul, endpoint, it.nama, serializer)
            }
        }
    }

    @Test
    fun `daftar mencari nama, nama usaha, atau nomor minimal empat angka`() = runTest {
        val r = repo()
        assertEquals(5, berhasil(r.daftar(null, null)).pelanggan.size)
        assertEquals(listOf("plg-contoh-01"), berhasil(r.daftar("kopi", null)).pelanggan.map { it.id })
        assertEquals(listOf("plg-contoh-02"), berhasil(r.daftar("0812-0000-1002", null)).pelanggan.map { it.id })
        assertTrue(berhasil(r.daftar("081", null)).pelanggan.isEmpty())
        assertEquals(2, berhasil(r.daftar(null, "UMKM")).pelanggan.size)
    }

    @Test
    fun `cek nomor mengenali nomor 08 maupun 628 yang sudah terdaftar`() = runTest {
        val r = repo()
        assertEquals("Sari Wulandari", berhasil(r.cekWhatsapp("081200001001")).terdaftar?.nama)
        assertNull(berhasil(r.cekWhatsapp("081299999999")).terdaftar)
    }

    @Test
    fun `pelanggan baru tersimpan dengan titik dari tautan Maps dan muncul di daftar`() = runTest {
        val r = repo()
        val baru = berhasil(r.buat(permintaanBuat())).pelanggan
        assertEquals("6281200001006", baru.whatsapp)
        assertEquals(TitikLokasi(3.33015, 99.15502), baru.alamat.single().titik)
        assertEquals(StatusIzin(true, waktu, "STAF"), baru.izin.promosiWhatsapp)
        assertEquals(StatusIzin(false, null, null), baru.izin.portofolio)
        assertEquals(baru.id, berhasil(r.daftar(null, null)).pelanggan.first().id)
        assertEquals(baru, berhasil(r.detail(baru.id)).pelanggan)
    }

    @Test
    fun `nomor yang sudah terdaftar ditolak saat membuat dan mengubah`() = runTest {
        val r = repo()
        val buat = r.buat(permintaanBuat().copy(whatsapp = "081200001001")) as HasilData.Galat
        assertEquals("NOMOR_WA_SUDAH_TERDAFTAR", buat.kode)
        val ubah = pembaca.bacaPermintaan(
            "pelanggan",
            "ubahPelanggan",
            "permintaan",
            PermintaanUbahPelanggan.serializer()
        )
        val galat = r.ubah("plg-contoh-02", ubah.copy(whatsapp = "081200001001")) as HasilData.Galat
        assertEquals(409, galat.status)
    }

    @Test
    fun `ubah menyimpan data baru dan hanya mencatat izin yang berubah`() = runTest {
        val r = repo()
        val ubah = pembaca.bacaPermintaan(
            "pelanggan",
            "ubahPelanggan",
            "permintaan",
            PermintaanUbahPelanggan.serializer()
        )
        val hasil = berhasil(r.ubah("plg-contoh-02", ubah)).pelanggan
        assertEquals("Fotokopi Contoh Budi", hasil.namaUsaha)
        assertEquals(StatusIzin(false, null, null), hasil.izin.promosiWhatsapp)
        assertEquals(StatusIzin(true, waktu, "STAF"), hasil.izin.portofolio)
        assertNull(hasil.alamat.single().titik)
    }

    @Test
    fun `pelanggan yang tidak ada dan skenario galat menjadi galat yang bisa ditampilkan`() = runTest {
        assertEquals("TIDAK_DITEMUKAN", (repo().detail("tidak-ada") as HasilData.Galat).kode)
        val ditolak = repo(mapOf("daftarPelanggan" to "akses-ditolak")).daftar(null, null) as HasilData.Galat
        assertEquals(403, ditolak.status)
    }
}
