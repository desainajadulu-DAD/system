package id.desainajadulu.core.data.katalog

import id.desainajadulu.core.data.HasilData
import org.junit.Assert.assertEquals
import org.junit.Test

/**
 * Aturan kalkulator yang dipakai repositori palsu (MST-07, MST-08, R14). Server TASK-021 wajib memberi hasil
 * yang sama; tabel contoh TASK-021 dicocokkan dengan data contoh kontrak di [KatalogRepositoryTest].
 */
class KalkulatorHargaContohTest {
    private fun harga(metode: MetodeHarga, vararg tingkat: TingkatHarga) = Harga(metode, tingkat.toList())

    private fun produk(varian: Varian, satuan: String = "PCS") = Produk(
        id = "prd-uji",
        kode = "P99",
        nama = "Produk Uji",
        jalur = Jalur.CETAK,
        kategori = "Uji",
        satuanJual = satuan,
        status = StatusProduk.AKTIF,
        adaHarga = varian.harga != null,
        estimasi = null,
        varian = listOf(varian)
    )

    private val banner =
        Varian("var-banner", "Custom", 1, null, null, harga(MetodeHarga.PER_M2, TingkatHarga(1, null, 25_000)))
    private val kaos =
        Varian(
            "var-kaos",
            "DTF",
            2,
            null,
            null,
            harga(MetodeHarga.PER_SATUAN, TingkatHarga(2, 11, 85_000), TingkatHarga(12, null, 75_000))
        )

    private fun hitung(varian: Varian, jumlah: Int, ukuran: Ukuran? = null): HasilData<ResponsHitungHarga> =
        KalkulatorHargaContoh.hitung(listOf(produk(varian)), PermintaanHitungHarga(varian.id, jumlah, ukuran))

    private fun total(hasil: HasilData<ResponsHitungHarga>): Long = (hasil as HasilData.Berhasil).data.hitungan.totalRp

    private fun kode(hasil: HasilData<ResponsHitungHarga>): String = (hasil as HasilData.Galat).kode

    @Test
    fun `banner dihitung dari luas dan dibulatkan sekali ke rupiah terdekat`() {
        // 123 × 77 cm = 9.471 cm² × Rp25.000/m² = Rp23.677,5 → Rp23.678 (setengah ke atas).
        assertEquals(23_678L, total(hitung(banner, 1, Ukuran(123, 77))))
        // 150 × 75 cm × 2 pcs = 2,25 m² → Rp56.250, tanpa pembulatan per lembar.
        assertEquals(56_250L, total(hitung(banner, 2, Ukuran(150, 75))))
    }

    @Test
    fun `pembulatan ditandai sementara sampai keputusan N4`() {
        val hitungan = (hitung(banner, 1, Ukuran(100, 100)) as HasilData.Berhasil).data.hitungan
        assertEquals(Pembulatan(AturanPembulatan.KE_RUPIAH_TERDEKAT, sementara = true), hitungan.pembulatan)
        assertEquals(10_000L, hitungan.luasCm2)
    }

    @Test
    fun `banner tanpa ukuran ditolak`() {
        assertEquals("VALIDASI_GAGAL", kode(hitung(banner, 1)))
    }

    @Test
    fun `harga mengikuti rentang jumlah`() {
        assertEquals(85_000L * 11, total(hitung(kaos, 11)))
        assertEquals(75_000L * 12, total(hitung(kaos, 12)))
    }

    @Test
    fun `produk per satuan mengabaikan ukuran`() {
        val hitungan = (hitung(kaos, 2, Ukuran(10, 10)) as HasilData.Berhasil).data.hitungan
        assertEquals(null, hitungan.ukuran)
        assertEquals(null, hitungan.luasCm2)
    }

    @Test
    fun `di bawah MOQ ditolak dengan pesan berisi MOQ dan satuan`() {
        val galat = hitung(kaos, 1) as HasilData.Galat
        val harapan = HasilData.Galat(400, "JUMLAH_DI_BAWAH_MOQ", "Jumlah minimal Produk Uji (DTF) adalah 2 PCS.")
        assertEquals(harapan, galat)
    }

    @Test
    fun `kelipatan dihitung setelah MOQ (R14)`() {
        val varian =
            kaos.copy(moq = 50, kelipatan = 25, harga = harga(MetodeHarga.PER_SATUAN, TingkatHarga(50, null, 1_000)))
        assertEquals(50_000L, total(hitung(varian, 50)))
        assertEquals(75_000L, total(hitung(varian, 75)))
        val galat = hitung(varian, 60) as HasilData.Galat
        assertEquals("JUMLAH_BUKAN_KELIPATAN", galat.kode)
        assertEquals("Jumlah Produk Uji (DTF) harus 50 PCS ditambah kelipatan 25 PCS.", galat.pesan)
    }

    @Test
    fun `MOQ dan kelipatan yang belum ditetapkan tidak membatasi jumlah`() {
        val varian = kaos.copy(moq = null, harga = harga(MetodeHarga.PER_SATUAN, TingkatHarga(1, null, 500)))
        assertEquals(500L, total(hitung(varian, 1)))
    }

    @Test
    fun `tanpa harga resmi ditolak sebagai harga lewat penawaran (MST-08)`() {
        val galat = hitung(kaos.copy(harga = null), 12) as HasilData.Galat
        assertEquals(409, galat.status)
        assertEquals("HARGA_LEWAT_PENAWARAN", galat.kode)
    }

    @Test
    fun `jumlah di luar semua rentang harga juga lewat penawaran`() {
        val varian = kaos.copy(harga = harga(MetodeHarga.PER_SATUAN, TingkatHarga(2, 10, 85_000)))
        val galat = hitung(varian, 11) as HasilData.Galat
        assertEquals("HARGA_LEWAT_PENAWARAN", galat.kode)
        assertEquals("Belum ada harga resmi Produk Uji (DTF) untuk 11 PCS. Harga dibuat lewat penawaran.", galat.pesan)
    }

    @Test
    fun `varian yang tidak ada dijawab tidak ditemukan`() {
        val hasil = KalkulatorHargaContoh.hitung(listOf(produk(kaos)), PermintaanHitungHarga("var-lain", 2, null))
        assertEquals(HasilData.Galat(404, "TIDAK_DITEMUKAN", "Produk atau varian tidak ditemukan."), hasil)
    }

    @Test
    fun `jumlah nol dan hasil yang melampaui batas angka ditolak`() {
        assertEquals("VALIDASI_GAGAL", kode(hitung(kaos, 0)))
        val mahal = banner.copy(harga = harga(MetodeHarga.PER_M2, TingkatHarga(1, null, Long.MAX_VALUE / 2)))
        assertEquals("VALIDASI_GAGAL", kode(hitung(mahal, 1_000, Ukuran(10_000, 10_000))))
    }
}
