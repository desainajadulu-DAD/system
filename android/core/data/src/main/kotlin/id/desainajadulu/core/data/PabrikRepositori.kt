package id.desainajadulu.core.data

import id.desainajadulu.core.data.absensi.AbsensiRepository
import id.desainajadulu.core.data.absensi.ApiAbsensiRepository
import id.desainajadulu.core.data.absensi.FakeAbsensiRepository
import id.desainajadulu.core.data.absensi.LayananAbsensiApi
import id.desainajadulu.core.data.akses.AksesRepository
import id.desainajadulu.core.data.akses.ApiAksesRepository
import id.desainajadulu.core.data.akses.FakeAksesRepository
import id.desainajadulu.core.data.akses.LayananAksesApi
import id.desainajadulu.core.data.asisten.ApiAsistenRepository
import id.desainajadulu.core.data.asisten.AsistenRepository
import id.desainajadulu.core.data.asisten.FakeAsistenRepository
import id.desainajadulu.core.data.contoh.PembacaContoh
import id.desainajadulu.core.data.desain.ApiDesainRepository
import id.desainajadulu.core.data.desain.DesainRepository
import id.desainajadulu.core.data.desain.FakeDesainRepository
import id.desainajadulu.core.data.desain.LayananDesainApi
import id.desainajadulu.core.data.kasir.ApiKasirRepository
import id.desainajadulu.core.data.kasir.ApiLaporanKasirRepository
import id.desainajadulu.core.data.kasir.ApiPelunasanKasirRepository
import id.desainajadulu.core.data.kasir.ApiVoidKasirRepository
import id.desainajadulu.core.data.kasir.FakeKasirRepository
import id.desainajadulu.core.data.kasir.FakeLaporanKasirRepository
import id.desainajadulu.core.data.kasir.FakePelunasanKasirRepository
import id.desainajadulu.core.data.kasir.FakeVoidKasirRepository
import id.desainajadulu.core.data.kasir.KasirRepository
import id.desainajadulu.core.data.kasir.LaporanKasirRepository
import id.desainajadulu.core.data.kasir.LayananKasirApi
import id.desainajadulu.core.data.kasir.LayananLaporanKasirApi
import id.desainajadulu.core.data.kasir.LayananPelunasanKasirApi
import id.desainajadulu.core.data.kasir.LayananVoidKasirApi
import id.desainajadulu.core.data.kasir.PelunasanKasirRepository
import id.desainajadulu.core.data.kasir.VoidKasirRepository
import id.desainajadulu.core.data.katalog.ApiKatalogRepository
import id.desainajadulu.core.data.katalog.FakeKatalogRepository
import id.desainajadulu.core.data.katalog.KatalogRepository
import id.desainajadulu.core.data.katalog.LayananKatalogApi
import id.desainajadulu.core.data.kesehatan.ApiKesehatanRepository
import id.desainajadulu.core.data.kesehatan.FakeKesehatanRepository
import id.desainajadulu.core.data.kesehatan.KesehatanRepository
import id.desainajadulu.core.data.kesehatan.LayananKesehatanApi
import id.desainajadulu.core.data.pelanggan.ApiPelangganRepository
import id.desainajadulu.core.data.pelanggan.FakePelangganRepository
import id.desainajadulu.core.data.pelanggan.LayananPelangganApi
import id.desainajadulu.core.data.pelanggan.PelangganRepository
import id.desainajadulu.core.data.pembayaran.ApiPembayaranRepository
import id.desainajadulu.core.data.pembayaran.BuktiTertunda
import id.desainajadulu.core.data.pembayaran.FakePembayaranRepository
import id.desainajadulu.core.data.pembayaran.JenisBukti
import id.desainajadulu.core.data.pembayaran.LayananPembayaranApi
import id.desainajadulu.core.data.pembayaran.PembayaranRepository
import id.desainajadulu.core.data.pembayaran.PengirimBukti
import id.desainajadulu.core.data.penawaran.ApiPenawaranRepository
import id.desainajadulu.core.data.penawaran.FakePenawaranRepository
import id.desainajadulu.core.data.penawaran.LayananPenawaranApi
import id.desainajadulu.core.data.penawaran.PenawaranRepository
import id.desainajadulu.core.data.pesanan.ApiPembatalanPesananRepository
import id.desainajadulu.core.data.pesanan.ApiPerubahanOrderRepository
import id.desainajadulu.core.data.pesanan.ApiPesananRepository
import id.desainajadulu.core.data.pesanan.FakePembatalanPesananRepository
import id.desainajadulu.core.data.pesanan.FakePerubahanOrderRepository
import id.desainajadulu.core.data.pesanan.FakePesananRepository
import id.desainajadulu.core.data.pesanan.LayananPembatalanPesananApi
import id.desainajadulu.core.data.pesanan.LayananPerubahanOrderApi
import id.desainajadulu.core.data.pesanan.LayananPesananApi
import id.desainajadulu.core.data.pesanan.PembatalanPesananRepository
import id.desainajadulu.core.data.pesanan.PerubahanOrderRepository
import id.desainajadulu.core.data.pesanan.PesananRepository
import id.desainajadulu.core.data.qc.ApiQcRepository
import id.desainajadulu.core.data.qc.FakeQcRepository
import id.desainajadulu.core.data.qc.LayananQcApi
import id.desainajadulu.core.data.qc.QcRepository
import id.desainajadulu.core.data.serahterima.ApiSerahTerimaRepository
import id.desainajadulu.core.data.serahterima.FakeSerahTerimaRepository
import id.desainajadulu.core.data.serahterima.LayananSerahTerimaApi
import id.desainajadulu.core.data.serahterima.SerahTerimaRepository
import id.desainajadulu.core.data.spk.ApiSpkRepository
import id.desainajadulu.core.data.spk.FakeSpkRepository
import id.desainajadulu.core.data.spk.LayananSpkApi
import id.desainajadulu.core.data.spk.SpkRepository
import id.desainajadulu.core.jaringan.KlienApi
import id.desainajadulu.core.jaringan.PemegangSesi
import id.desainajadulu.core.jaringan.PencegatSesi
import java.util.concurrent.TimeUnit
import okhttp3.OkHttpClient
import retrofit2.Retrofit

/**
 * Satu-satunya tempat yang memilih repositori palsu atau repositori API berdasarkan [KonfigurasiData].
 * Layar dan ViewModel hanya mengenal antarmuka repositori, sehingga peralihan dari data contoh
 * ke API di tahap backend tidak mengubah kode layar.
 *
 * [pemegangSesi] memberi token sesi ke setiap permintaan API dan menerima laporan sesi dicabut.
 */
// Satu fungsi per modul repositori; memecah pabrik hanya memindahkan pilihan sumber data ke banyak tempat.
@Suppress("TooManyFunctions")
class PabrikRepositori(
    private val konfigurasi: KonfigurasiData,
    private val pembacaContoh: PembacaContoh = PembacaContoh(),
    private val pemegangSesi: PemegangSesi? = null
) {
    // Dibuat hanya saat sumber API dipakai.
    private val retrofit: Retrofit by lazy { KlienApi.buatRetrofit(konfigurasi.alamatApi, pemegangSesi) }

    fun kesehatan(): KesehatanRepository = when (konfigurasi.sumber) {
        SumberData.CONTOH -> FakeKesehatanRepository(pembacaContoh)
        SumberData.API -> ApiKesehatanRepository(retrofit.create(LayananKesehatanApi::class.java))
    }

    fun akses(): AksesRepository = when (konfigurasi.sumber) {
        SumberData.CONTOH -> FakeAksesRepository(pembacaContoh)
        SumberData.API -> ApiAksesRepository(retrofit.create(LayananAksesApi::class.java))
    }

    fun kasir(): KasirRepository = when (konfigurasi.sumber) {
        SumberData.CONTOH -> FakeKasirRepository(pembacaContoh)
        SumberData.API -> ApiKasirRepository(retrofit.create(LayananKasirApi::class.java))
    }

    /** Void transaksi kasir dan persetujuannya (TASK-117, N21). */
    fun voidKasir(): VoidKasirRepository = when (konfigurasi.sumber) {
        SumberData.CONTOH -> FakeVoidKasirRepository(pembacaContoh)
        SumberData.API -> ApiVoidKasirRepository(retrofit.create(LayananVoidKasirApi::class.java))
    }

    /** Pelunasan pesanan proyek di kasir (TASK-118, N60). Tanpa keadaan, jadi cukup dibuat sekali. */
    val pelunasanKasir: PelunasanKasirRepository by lazy {
        when (konfigurasi.sumber) {
            SumberData.CONTOH -> FakePelunasanKasirRepository(pembacaContoh)
            SumberData.API -> ApiPelunasanKasirRepository(retrofit.create(LayananPelunasanKasirApi::class.java))
        }
    }

    /** Laporan harian kasir untuk Owner dan Manager (TASK-119, N44). */
    fun laporanKasir(): LaporanKasirRepository = when (konfigurasi.sumber) {
        SumberData.CONTOH -> FakeLaporanKasirRepository(pembacaContoh)
        SumberData.API -> ApiLaporanKasirRepository(retrofit.create(LayananLaporanKasirApi::class.java))
    }

    fun katalog(): KatalogRepository = when (konfigurasi.sumber) {
        SumberData.CONTOH -> FakeKatalogRepository(pembacaContoh)
        SumberData.API -> ApiKatalogRepository(retrofit.create(LayananKatalogApi::class.java))
    }

    // Repositori palsu pelanggan menyimpan perubahan di memori, jadi satu salinan dipakai semua layar.
    private val pelangganContoh: PelangganRepository by lazy { FakePelangganRepository(pembacaContoh) }

    fun pelanggan(): PelangganRepository = when (konfigurasi.sumber) {
        SumberData.CONTOH -> pelangganContoh
        SumberData.API -> ApiPelangganRepository(retrofit.create(LayananPelangganApi::class.java))
    }

    // Repositori palsu penawaran menyimpan inquiry dan penawaran di memori, jadi satu salinan dipakai semua layar.
    private val penawaranContoh: PenawaranRepository by lazy { FakePenawaranRepository(pembacaContoh) }

    /** Inquiry dan penawaran staf (TASK-039; dipenuhi server di TASK-030 dan TASK-031). */
    fun penawaran(): PenawaranRepository = when (konfigurasi.sumber) {
        SumberData.CONTOH -> penawaranContoh
        SumberData.API -> ApiPenawaranRepository(retrofit.create(LayananPenawaranApi::class.java))
    }

    // Repositori palsu pesanan menyimpan perubahan di memori dan meniru penyaringan per peran, jadi satu salinan per
    // peran dipakai semua layar.
    private val pesananContoh = mutableMapOf<String?, PesananRepository>()

    /** Pesanan staf (TASK-040; dipenuhi server di TASK-034). [peran] hanya dipakai repositori palsu. */
    fun pesanan(peran: String?): PesananRepository = when (konfigurasi.sumber) {
        SumberData.CONTOH -> synchronized(pesananContoh) {
            pesananContoh.getOrPut(peran) { FakePesananRepository(pembacaContoh, peran) }
        }
        SumberData.API -> ApiPesananRepository(retrofit.create(LayananPesananApi::class.java))
    }

    // Repositori palsu pembatalan mengingat pengajuan terakhir, jadi satu salinan dipakai semua layar.
    private val pembatalanContoh: PembatalanPesananRepository by lazy { FakePembatalanPesananRepository(pembacaContoh) }

    /** Pembatalan pesanan dengan persetujuan Owner (TASK-043a; PSN-07, U13). */
    fun pembatalanPesanan(): PembatalanPesananRepository = when (konfigurasi.sumber) {
        SumberData.CONTOH -> pembatalanContoh
        SumberData.API -> ApiPembatalanPesananRepository(retrofit.create(LayananPembatalanPesananApi::class.java))
    }

    // Repositori palsu perubahan order mengingat jawaban terakhir, jadi satu salinan dipakai semua layar.
    private val perubahanContoh: PerubahanOrderRepository by lazy { FakePerubahanOrderRepository(pembacaContoh) }

    /** Permintaan perubahan order dengan persetujuan Owner (TASK-043b; PSN-06, N67). */
    fun perubahanOrder(): PerubahanOrderRepository = when (konfigurasi.sumber) {
        SumberData.CONTOH -> perubahanContoh
        SumberData.API -> ApiPerubahanOrderRepository(retrofit.create(LayananPerubahanOrderApi::class.java))
    }

    // Satu salinan repositori palsu pembayaran per peran, karena pelaku contohnya berbeda (Owner, Manager, Admin).
    private val pembayaranContoh = mutableMapOf<String?, FakePembayaranRepository>()
    private val pembayaranApi: ApiPembayaranRepository by lazy {
        ApiPembayaranRepository(retrofit.create(LayananPembayaranApi::class.java))
    }

    /** Pembayaran, verifikasi, pembalik, dan refund (TASK-041; dipenuhi server di TASK-036 sampai TASK-038). */
    fun pembayaran(peran: String?): PembayaranRepository = when (konfigurasi.sumber) {
        SumberData.CONTOH -> synchronized(pembayaranContoh) {
            pembayaranContoh.getOrPut(peran) { FakePembayaranRepository(pembacaContoh, peran) }
        }
        SumberData.API -> pembayaranApi
    }

    /**
     * Pengirim foto bukti dan foto progres SPK untuk antrean unggah. Di mode data contoh, foto diteruskan ke semua
     * salinan repositori palsu agar terlihat dari peran mana pun.
     */
    val pengirimBukti: PengirimBukti get() = PengirimBukti { bukti, isi ->
        if (bukti.jenis == JenisBukti.PROGRES_SPK) kirimFotoSpk(bukti, isi) else kirimBuktiBayar(bukti, isi)
    }

    private suspend fun kirimBuktiBayar(bukti: BuktiTertunda, isi: ByteArray): HasilData<Unit> =
        when (konfigurasi.sumber) {
            SumberData.CONTOH -> {
                val semua = synchronized(pembayaranContoh) {
                    pembayaranContoh.getOrPut(null) { FakePembayaranRepository(pembacaContoh) }
                    pembayaranContoh.values.toList()
                }
                val hasil = semua.map { it.kirim(bukti, isi) }
                hasil.firstOrNull { it is HasilData.Berhasil } ?: hasil.first()
            }
            SumberData.API -> pembayaranApi.kirim(bukti, isi)
        }

    private suspend fun kirimFotoSpk(bukti: BuktiTertunda, isi: ByteArray): HasilData<Unit> {
        val semua = when (konfigurasi.sumber) {
            SumberData.CONTOH -> synchronized(spkContoh) {
                spkContoh.getOrPut(null) { FakeSpkRepository(pembacaContoh) }
                spkContoh.values.toList()
            }
            SumberData.API -> listOf(spkApi)
        }
        val hasil = semua.map { it.unggahFoto(bukti.targetId, bukti.tahapId, isi, bukti.tipe) }
        return when (val pertama = hasil.firstOrNull { it is HasilData.Berhasil } ?: hasil.first()) {
            is HasilData.Berhasil -> HasilData.Berhasil(Unit)
            is HasilData.Galat -> pertama
        }
    }

    // Satu salinan repositori palsu SPK per peran: antrean dan hak per peran berbeda (Desainer, Kepala produksi, dst).
    private val spkContoh = mutableMapOf<String?, SpkRepository>()
    private val spkApi: SpkRepository by lazy { ApiSpkRepository(retrofit.create(LayananSpkApi::class.java)) }

    /** SPK dan antrean produksi (TASK-056; dipenuhi server di TASK-052). [peran] hanya dipakai repositori palsu. */
    fun spk(peran: String?): SpkRepository = when (konfigurasi.sumber) {
        SumberData.CONTOH -> synchronized(spkContoh) {
            spkContoh.getOrPut(peran) { FakeSpkRepository(pembacaContoh, peran) }
        }
        SumberData.API -> spkApi
    }

    private val absensiContoh: AbsensiRepository by lazy { FakeAbsensiRepository(pembacaContoh) }
    private val absensiApi: AbsensiRepository by lazy {
        ApiAbsensiRepository(retrofit.create(LayananAbsensiApi::class.java))
    }

    /** Absensi milik sendiri dari HP (TASK-074; dipenuhi server di TASK-073). */
    fun absensi(): AbsensiRepository = when (konfigurasi.sumber) {
        SumberData.CONTOH -> absensiContoh
        SumberData.API -> absensiApi
    }

    private val qcContoh = mutableMapOf<String?, QcRepository>()
    private val qcApi: QcRepository by lazy { ApiQcRepository(retrofit.create(LayananQcApi::class.java)) }

    /** QC dengan foto bukti (TASK-057; dipenuhi server di TASK-053). [peran] hanya dipakai repositori palsu. */
    fun qc(peran: String?): QcRepository = when (konfigurasi.sumber) {
        SumberData.CONTOH -> synchronized(qcContoh) {
            qcContoh.getOrPut(peran) { FakeQcRepository(pembacaContoh, peran) }
        }
        SumberData.API -> qcApi
    }

    private val serahTerimaContoh = mutableMapOf<String?, SerahTerimaRepository>()
    private val serahTerimaApi: SerahTerimaRepository by lazy {
        ApiSerahTerimaRepository(retrofit.create(LayananSerahTerimaApi::class.java))
    }

    /** Serah terima dan instalasi (TASK-057; dipenuhi server di TASK-054). [peran] hanya dipakai repositori palsu. */
    fun serahTerima(peran: String?): SerahTerimaRepository = when (konfigurasi.sumber) {
        SumberData.CONTOH -> synchronized(serahTerimaContoh) {
            serahTerimaContoh.getOrPut(peran) { FakeSerahTerimaRepository(pembacaContoh, peran) }
        }
        SumberData.API -> serahTerimaApi
    }

    // Satu salinan repositori palsu desain per peran, karena hak dan pelaku contohnya berbeda (Owner, Desainer, Admin).
    private val desainContoh = mutableMapOf<String?, DesainRepository>()

    /** Antrean dan versi desain (TASK-055; dipenuhi server di TASK-049). [peran] hanya dipakai repositori palsu. */
    fun desain(peran: String?): DesainRepository = when (konfigurasi.sumber) {
        SumberData.CONTOH -> synchronized(desainContoh) {
            desainContoh.getOrPut(peran) { FakeDesainRepository(pembacaContoh, peran) }
        }
        SumberData.API -> ApiDesainRepository(retrofit.create(LayananDesainApi::class.java))
    }

    /**
     * Asisten AI Owner. Aliran jawaban bisa lama (model memakai alat), jadi batas baca dilonggarkan;
     * token sesi tetap dikirim lewat [PencegatSesi].
     */
    fun asisten(): AsistenRepository = when (konfigurasi.sumber) {
        SumberData.CONTOH -> FakeAsistenRepository(pembacaContoh)
        SumberData.API -> {
            val klien = OkHttpClient.Builder().readTimeout(BATAS_BACA_ASISTEN_DETIK, TimeUnit.SECONDS)
            pemegangSesi?.let { klien.addInterceptor(PencegatSesi(it)) }
            ApiAsistenRepository(klien.build(), konfigurasi.alamatApi)
        }
    }

    private companion object {
        const val BATAS_BACA_ASISTEN_DETIK = 120L
    }
}
