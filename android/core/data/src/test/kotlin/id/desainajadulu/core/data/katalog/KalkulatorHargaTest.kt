package id.desainajadulu.core.data.katalog

import id.desainajadulu.core.data.HasilData
import id.desainajadulu.core.data.contoh.PembacaContoh
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

/**
 * Tabel contoh TASK-021, sama persis dengan `server/src/modul/master/kalkulator.test.ts`, agar harga di HP sama
 * dengan hasil server. PERHATIAN: semua harga di sini angka uji fiktif untuk memeriksa rumus, bukan harga DAD.
 * Produk diambil dari data contoh kontrak (MOQ dari B1–B8 dan A4), bukan diketik ulang.
 */
class KalkulatorHargaTest {
    private val produkContoh: Map<String, Produk> =
        (
            PembacaContoh().jawab(
                "master",
                "daftarProdukMaster",
                null,
                ResponsDaftarProduk.serializer()
            ) as HasilData.Berhasil
            )
            .data.produk.associate { it.produk.kode to it.produk }

    private fun produk(kode: String): Produk = requireNotNull(produkContoh[kode]) { "Produk uji $kode tidak ada." }

    private fun hargaUji(kode: String, vararg tingkat: TingkatHarga): UsulanHarga {
        val oleh = PelakuMaster("uji-owner", "Owner uji", "OWNER")
        return UsulanHarga(
            id = "HRG-$kode-1",
            kodeProduk = kode,
            status = "DISETUJUI",
            tingkat = tingkat.toList(),
            berlakuMulai = "2026-12-13",
            alasan = "Harga uji fiktif",
            diajukan = PengajuanHarga(oleh, "2026-12-13T09:00:00+07:00"),
            keputusan = KeputusanHarga(oleh, "2026-12-13T09:00:00+07:00", null)
        )
    }

    /** Banner uji: belum ada di data awal, jadi dibentuk dari P10 dengan satuan jual M2. */
    private val banner = produk("P10").copy(
        kode = "P90",
        nama = "Banner uji",
        satuanJual = "M2",
        varian = listOf(VarianProduk("P90-V1", "Flexi uji", "Uji", 1, 1, true))
    )
    private val hargaBanner = hargaUji("P90", TingkatHarga("P90-V1", 1, null, 25_000))

    private fun total(hasil: HasilKalkulator): Long = (hasil as HasilKalkulator.Berhasil).totalRp

    private fun alasan(hasil: HasilKalkulator): AlasanDitolak = (hasil as HasilKalkulator.Ditolak).alasan

    @Test
    fun `banner 300 x 100 cm adalah 3 m2 kali harga per m2`() {
        val hasil = hitungHarga(banner, hargaBanner, MasukanKalkulator.Luas("P90-V1", 300, 100, 1))
        assertEquals(HasilKalkulator.Berhasil(75_000, 25_000, 30_000, "RUPIAH_TERDEKAT_SEMENTARA_N4"), hasil)
    }

    @Test
    fun `stiker A3 per lembar memakai rentang jumlahnya`() {
        val harga = hargaUji(
            "P10",
            TingkatHarga("P10-V1", 1, 9, 12_000),
            TingkatHarga("P10-V1", 10, null, 10_000)
        )
        assertEquals(60_000L, total(hitungHarga(produk("P10"), harga, MasukanKalkulator.Jumlah("P10-V1", 5))))
        assertEquals(100_000L, total(hitungHarga(produk("P10"), harga, MasukanKalkulator.Jumlah("P10-V1", 10))))
    }

    @Test
    fun `kaos DTF 1 pcs ditolak karena di bawah MOQ 2`() {
        val harga = hargaUji(
            "P04",
            TingkatHarga("P04-V1", 2, null, 80_000),
            TingkatHarga("P04-V2", 12, null, 60_000)
        )
        val hasil = hitungHarga(produk("P04"), harga, MasukanKalkulator.Jumlah("P04-V1", 1))
        assertEquals(HasilKalkulator.Ditolak(AlasanDitolak.DI_BAWAH_MOQ, "Jumlah minimal pesanan 2 PCS."), hasil)
    }

    @Test
    fun `nota 40 blok diterima dan 39 blok ditolak`() {
        val harga = hargaUji("P07", TingkatHarga("P07-V1", 40, null, 7_500))
        assertEquals(300_000L, total(hitungHarga(produk("P07"), harga, MasukanKalkulator.Jumlah("P07-V1", 40))))
        assertEquals(
            AlasanDitolak.DI_BAWAH_MOQ,
            alasan(hitungHarga(produk("P07"), harga, MasukanKalkulator.Jumlah("P07-V1", 39)))
        )
    }

    @Test
    fun `produk tanpa harga resmi adalah harga lewat penawaran`() {
        val hasil = hitungHarga(produk("P01"), null, MasukanKalkulator.Jumlah("P01-V1", 100))
        assertEquals(AlasanDitolak.HARGA_LEWAT_PENAWARAN, alasan(hasil))
    }

    @Test
    fun `kelipatan order dihitung sesudah MOQ`() {
        val p = produk("P01").copy(varian = listOf(VarianProduk("P01-V1", "Utama", "Uji", 50, 50, true)))
        val harga = hargaUji("P01", TingkatHarga("P01-V1", 50, null, 3_000))
        assertEquals(300_000L, total(hitungHarga(p, harga, MasukanKalkulator.Jumlah("P01-V1", 100))))
        val hasil = hitungHarga(p, harga, MasukanKalkulator.Jumlah("P01-V1", 75))
        assertEquals(
            HasilKalkulator.Ditolak(AlasanDitolak.BUKAN_KELIPATAN, "Jumlah sesudah 50 harus kelipatan 50."),
            hasil
        )
    }

    @Test
    fun `luas pecahan dihitung dari cm2 dan dibulatkan sekali ke rupiah terdekat`() {
        assertEquals(28_125L, total(hitungHarga(banner, hargaBanner, MasukanKalkulator.Luas("P90-V1", 150, 75, 1))))
        assertEquals(8L, total(hitungHarga(banner, hargaBanner, MasukanKalkulator.Luas("P90-V1", 1, 3, 1))))
        assertEquals(3L, total(hitungHarga(banner, hargaBanner, MasukanKalkulator.Luas("P90-V1", 1, 1, 1))))
    }

    @Test
    fun `angka nol atau negatif ditolak dan cara hitung harus sesuai satuan jual`() {
        val harga = hargaUji("P10", TingkatHarga("P10-V1", 1, null, 10_000))
        listOf(0L, -1L).forEach {
            assertEquals(
                AlasanDitolak.ANGKA_TIDAK_SAH,
                alasan(hitungHarga(produk("P10"), harga, MasukanKalkulator.Jumlah("P10-V1", it)))
            )
        }
        assertEquals(
            AlasanDitolak.CARA_TIDAK_SESUAI,
            alasan(hitungHarga(produk("P10"), harga, MasukanKalkulator.Luas("P10-V1", 10, 10, 1)))
        )
        assertEquals(
            AlasanDitolak.CARA_TIDAK_SESUAI,
            alasan(hitungHarga(banner, hargaBanner, MasukanKalkulator.Jumlah("P90-V1", 3)))
        )
    }

    @Test
    fun `varian nonaktif dan jumlah di luar rentang ditolak`() {
        val nonaktif = produk("P10").copy(varian = listOf(VarianProduk("P10-V1", "A3", "A3", 1, 1, false)))
        val harga = hargaUji("P10", TingkatHarga("P10-V1", 1, 9, 10_000))
        assertEquals(
            AlasanDitolak.VARIAN_TIDAK_AKTIF,
            alasan(hitungHarga(nonaktif, harga, MasukanKalkulator.Jumlah("P10-V1", 1)))
        )
        assertEquals(
            AlasanDitolak.DI_LUAR_RENTANG,
            alasan(hitungHarga(produk("P10"), harga, MasukanKalkulator.Jumlah("P10-V1", 10)))
        )
    }

    @Test
    fun `angka sangat besar ditolak, tidak meluap`() {
        val hasil = hitungHarga(banner, hargaBanner, MasukanKalkulator.Luas("P90-V1", 1_000_000_000, 1_000_000_000, 1))
        assertTrue(hasil is HasilKalkulator.Ditolak)
    }
}
