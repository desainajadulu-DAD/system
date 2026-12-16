package id.desainajadulu.core.data.kasir

import id.desainajadulu.core.data.HasilData
import id.desainajadulu.core.data.contoh.PembacaContoh
import id.desainajadulu.core.data.panggilApi
import kotlinx.serialization.KSerializer
import kotlinx.serialization.Serializable
import retrofit2.Response
import retrofit2.http.Body
import retrofit2.http.GET
import retrofit2.http.POST
import retrofit2.http.Path
import retrofit2.http.Query

// Model mengikuti `server/src/kontrak/kasir/kontrak.ts`. Tes data contoh memastikan bentuknya sama persis.
// Semua uang dalam bilangan bulat rupiah (Long), tidak pernah Double.

@Serializable
data class OrangKasir(val id: String, val nama: String)

@Serializable
data class RingkasanSesiKasir(
    val jumlahTransaksi: Int,
    val tunaiMasukRp: Long,
    val nonTunaiMenungguRp: Long,
    val seharusnyaDiLaciRp: Long,
    /** Transaksi yang dibatalkan dengan void yang disetujui (TASK-117). */
    val jumlahVoid: Int = 0,
    /** Tunai yang diambil dari laci untuk void yang disetujui; sudah dikurangkan dari [tunaiMasukRp]. */
    val tunaiDikembalikanRp: Long = 0,
    /** Pengajuan void yang belum diputuskan; menjadi kedaluwarsa saat kasir ditutup. */
    val voidMenunggu: Int = 0
)

@Serializable
data class RincianPecahan(val pecahanRp: Long, val jumlah: Int)

@Serializable
data class PenutupanSesiKasir(
    val rincianPecahan: List<RincianPecahan>,
    val uangFisikRp: Long,
    /** Uang fisik dikurangi jumlah seharusnya; negatif berarti kurang. */
    val selisihRp: Long,
    val alasanSelisih: String?,
    val ditutupOleh: OrangKasir,
    val ditutupPada: String
)

@Serializable
data class VerifikasiSesiKasir(val oleh: OrangKasir, val pada: String, val catatan: String?)

/** Status sesi PRD 5.3: `DIBUKA → DITUTUP → TERVERIFIKASI`. */
@Serializable
data class SesiKasir(
    val id: String,
    val nomor: String,
    val status: String,
    val kasir: OrangKasir,
    val dibukaPada: String,
    val saldoAwalRp: Long,
    val ringkasan: RingkasanSesiKasir,
    val penutupan: PenutupanSesiKasir?,
    val verifikasi: VerifikasiSesiKasir?
)

@Serializable
data class ResponsSesiAktif(val sesi: SesiKasir?)

@Serializable
data class ResponsSesiKasir(val sesi: SesiKasir)

@Serializable
data class PermintaanBukaKasir(val kunciIdempotensi: String, val saldoAwalRp: Long)

/** Baris permintaan hanya kode dan jumlah: harga dihitung server dari katalog, bukan dari HP. */
@Serializable
data class BarisPermintaanKasir(
    val kodeProduk: String,
    val jumlah: Int,
    /** Catatan baris (TASK-115), misalnya teks stempel; wajib untuk produk `wajibCatatan`. */
    val catatan: String? = null,
    val hargaKonfirmasiRp: Long? = null
)

@Serializable
data class PermintaanTransaksiKasir(
    val kunciIdempotensi: String,
    val sesiId: String,
    /** Pelanggan terdaftar; `null` = "Pelanggan umum" (TASK-114). */
    val pelangganId: String?,
    val baris: List<BarisPermintaanKasir>,
    /** `TUNAI`, `QRIS`, atau `TRANSFER`. */
    val metode: String,
    val diterimaRp: Long?
)

/** Salinan pelanggan di transaksi kasir (TASK-114); [whatsapp] `null` setelah pelanggan dianonimkan. */
@Serializable
data class PelangganTransaksiKasir(val id: String, val nama: String, val whatsapp: String?)

/** Salinan (snapshot) produk dan harga saat transaksi dibuat. */
@Serializable
data class BarisTransaksiKasir(
    val kodeProduk: String,
    val nama: String,
    val varian: String,
    val satuan: String,
    val hargaSatuanRp: Long,
    val jumlah: Int,
    val subtotalRp: Long,
    val catatan: String?
)

@Serializable
data class TransaksiKasir(
    val id: String,
    val nomor: String,
    val sesiId: String,
    val kasir: OrangKasir,
    /** Salinan pelanggan saat transaksi dibuat; `null` = "Pelanggan umum". */
    val pelanggan: PelangganTransaksiKasir?,
    val dibuatPada: String,
    val baris: List<BarisTransaksiKasir>,
    val totalRp: Long,
    val metode: String,
    val diterimaRp: Long?,
    val kembalianRp: Long?,
    /** `LUNAS` (tunai) atau `MENUNGGU_VERIFIKASI` (QRIS dan transfer). */
    val status: String,
    /** Pesanan berisi produk "perlu dikerjakan" dan masuk antrean (TASK-116, keputusan N42). */
    val perluDikerjakan: Boolean,
    /** Nomor ambil di struk; `null` bila barang langsung diserahkan (tunai dan tidak perlu dikerjakan). */
    val nomorAmbil: String?
)

@Serializable
data class ResponsTransaksiKasir(val transaksi: TransaksiKasir)

@Serializable
data class PermintaanTutupKasir(
    val kunciIdempotensi: String,
    val rincianPecahan: List<RincianPecahan>,
    val uangFisikRp: Long,
    val alasanSelisih: String?
)

@Serializable
data class PesananSiapDiambil(val nomor: String, val pelanggan: String, val ringkasan: String)

/** Indikator dasar KSR-05. Saldo pelanggan yang dilayani menyusul di TASK-114; isi tambahan menunggu D4. */
@Serializable
data class IndikatorKasir(val siapDiambil: Int, val jatuhTempoHariIni: Int, val pesananSiap: List<PesananSiapDiambil>)

@Serializable
data class ResponsIndikatorKasir(val indikator: IndikatorKasir)

/**
 * Produk boleh kasir dengan harga resmi yang berlaku (`GET /api/v1/kasir/produk`, keputusan N38). [kode] adalah kode
 * varian master dan dikirim sebagai `kodeProduk` saat transaksi.
 */
@Serializable
data class ProdukKasirServer(
    val kode: String,
    val nama: String,
    val varian: String,
    val kategori: String,
    val satuan: String,
    val hargaRp: Long,
    val moq: Int,
    /** Kelipatan jumlah sesudah MOQ; `null` berarti bebas. */
    val kelipatan: Int?,
    /** Tidak bisa dibayar sebelum catatan baris terisi (TASK-115, keputusan N41). */
    val wajibCatatan: Boolean,
    /** Pesanan berisi produk ini masuk antrean dikerjakan → diperiksa → siap diambil (TASK-116, N42). */
    val perluDikerjakan: Boolean
)

@Serializable
data class ResponsProdukKasir(val produk: List<ProdukKasirServer>)

// Antrean pesanan kasir (TASK-116; keputusan N39, N42).

/** Baris pesanan di antrean: cukup yang dibutuhkan pengerja, tanpa harga. */
@Serializable
data class BarisAntrean(val nama: String, val varian: String, val jumlah: Int, val satuan: String, val catatan: String?)

/** [whatsapp] hanya untuk peran yang berhak melihat data pelanggan; peran lain menerima `null`. */
@Serializable
data class PelangganAntrean(val nama: String, val whatsapp: String?)

@Serializable
data class RiwayatAntrean(val aksi: String, val oleh: OrangKasir, val pada: String, val alasan: String?)

/**
 * Pesanan di antrean. [tahap]: `MENUNGGU_VERIFIKASI`, `ANTRE`, `DIKERJAKAN`, `DIPERIKSA`, `PERBAIKAN`,
 * `SIAP_DIAMBIL`, atau `DISERAHKAN`. [aksi] adalah tombol yang boleh ditekan sekarang, ditentukan server.
 */
@Serializable
data class PesananAntrean(
    val id: String,
    val nomor: String,
    val nomorAmbil: String,
    val versi: Int,
    val tahap: String,
    val perluDikerjakan: Boolean,
    val metode: String,
    val pelanggan: PelangganAntrean?,
    val dibuatPada: String,
    val baris: List<BarisAntrean>,
    val alasanPerbaikan: String?,
    val riwayat: List<RiwayatAntrean>,
    val aksi: List<String>
)

@Serializable
data class ResponsAntreanKasir(val pesanan: List<PesananAntrean>)

/** [alasan] wajib untuk `PERLU_PERBAIKAN` dan `null` untuk aksi lain. */
@Serializable
data class PermintaanTahapAntrean(val kunciIdempotensi: String, val versi: Int, val aksi: String, val alasan: String?)

@Serializable
data class ResponsTahapAntrean(val pesanan: PesananAntrean)

/** Repositori kasir. Layar hanya mengenal antarmuka ini; sumbernya dipilih `PabrikRepositori`. */
interface KasirRepository {
    /**
     * `true` bila jawaban berasal dari server sungguhan: layar kasir mencatat buka, transaksi, dan tutup ke server.
     * `false` untuk data contoh: layar tetap mencatat di HP saja agar tinjauan tampilan tidak bergantung server.
     */
    val sumberResmi: Boolean get() = false

    suspend fun daftarProduk(): HasilData<ResponsProdukKasir>

    suspend fun sesiAktif(): HasilData<ResponsSesiAktif>

    suspend fun bukaKasir(permintaan: PermintaanBukaKasir): HasilData<ResponsSesiKasir>

    suspend fun buatTransaksi(permintaan: PermintaanTransaksiKasir): HasilData<ResponsTransaksiKasir>

    suspend fun tutupKasir(sesiId: String, permintaan: PermintaanTutupKasir): HasilData<ResponsSesiKasir>

    suspend fun indikator(): HasilData<ResponsIndikatorKasir>

    /** Pesanan kasir yang belum diserahkan; [cari] berupa nomor ambil, nomor pesanan, atau nama pelanggan. */
    suspend fun antrean(cari: String? = null): HasilData<ResponsAntreanKasir>

    suspend fun ubahTahap(nomor: String, permintaan: PermintaanTahapAntrean): HasilData<ResponsTahapAntrean>
}

/** Repositori palsu dari data contoh kontrak. [skenario] mengunci jawaban per endpoint untuk tes dan tinjauan. */
class FakeKasirRepository(
    private val pembaca: PembacaContoh = PembacaContoh(),
    private val skenario: Map<String, String> = emptyMap()
) : KasirRepository {
    override suspend fun daftarProduk(): HasilData<ResponsProdukKasir> =
        jawab("daftarProdukKasir", ResponsProdukKasir.serializer())

    override suspend fun sesiAktif(): HasilData<ResponsSesiAktif> =
        jawab("sesiKasirAktif", ResponsSesiAktif.serializer())

    override suspend fun bukaKasir(permintaan: PermintaanBukaKasir): HasilData<ResponsSesiKasir> =
        jawab("bukaKasir", ResponsSesiKasir.serializer())

    override suspend fun buatTransaksi(permintaan: PermintaanTransaksiKasir): HasilData<ResponsTransaksiKasir> =
        jawab("buatTransaksiKasir", ResponsTransaksiKasir.serializer())

    override suspend fun tutupKasir(sesiId: String, permintaan: PermintaanTutupKasir): HasilData<ResponsSesiKasir> =
        jawab("tutupKasir", ResponsSesiKasir.serializer())

    override suspend fun indikator(): HasilData<ResponsIndikatorKasir> =
        jawab("indikatorKasir", ResponsIndikatorKasir.serializer())

    override suspend fun antrean(cari: String?): HasilData<ResponsAntreanKasir> =
        jawab("antreanKasir", ResponsAntreanKasir.serializer())

    override suspend fun ubahTahap(nomor: String, permintaan: PermintaanTahapAntrean): HasilData<ResponsTahapAntrean> =
        jawab("ubahTahapAntreanKasir", ResponsTahapAntrean.serializer())

    private fun <T> jawab(endpoint: String, serializer: KSerializer<T>): HasilData<T> =
        pembaca.jawab(MODUL, endpoint, skenario[endpoint], serializer)

    private companion object {
        const val MODUL = "kasir"
    }
}

/** Endpoint kasir untuk Retrofit. */
interface LayananKasirApi {
    @GET("api/v1/kasir/produk")
    suspend fun daftarProduk(): Response<ResponsProdukKasir>

    @GET("api/v1/kasir/sesi-aktif")
    suspend fun sesiAktif(): Response<ResponsSesiAktif>

    @POST("api/v1/kasir/sesi")
    suspend fun bukaKasir(@Body permintaan: PermintaanBukaKasir): Response<ResponsSesiKasir>

    @POST("api/v1/kasir/transaksi")
    suspend fun buatTransaksi(@Body permintaan: PermintaanTransaksiKasir): Response<ResponsTransaksiKasir>

    @POST("api/v1/kasir/sesi/{id}/tutup")
    suspend fun tutupKasir(
        @Path("id") sesiId: String,
        @Body permintaan: PermintaanTutupKasir
    ): Response<ResponsSesiKasir>

    @GET("api/v1/kasir/indikator")
    suspend fun indikator(): Response<ResponsIndikatorKasir>

    @GET("api/v1/kasir/antrean")
    suspend fun antrean(@Query("cari") cari: String?): Response<ResponsAntreanKasir>

    @POST("api/v1/kasir/antrean/{nomor}/tahap")
    suspend fun ubahTahap(
        @Path("nomor") nomor: String,
        @Body permintaan: PermintaanTahapAntrean
    ): Response<ResponsTahapAntrean>
}

class ApiKasirRepository(private val api: LayananKasirApi) : KasirRepository {
    override val sumberResmi: Boolean = true

    override suspend fun daftarProduk(): HasilData<ResponsProdukKasir> = panggilApi { api.daftarProduk() }

    override suspend fun sesiAktif(): HasilData<ResponsSesiAktif> = panggilApi { api.sesiAktif() }

    override suspend fun bukaKasir(permintaan: PermintaanBukaKasir): HasilData<ResponsSesiKasir> =
        panggilApi { api.bukaKasir(permintaan) }

    override suspend fun buatTransaksi(permintaan: PermintaanTransaksiKasir): HasilData<ResponsTransaksiKasir> =
        panggilApi { api.buatTransaksi(permintaan) }

    override suspend fun tutupKasir(sesiId: String, permintaan: PermintaanTutupKasir): HasilData<ResponsSesiKasir> =
        panggilApi { api.tutupKasir(sesiId, permintaan) }

    override suspend fun indikator(): HasilData<ResponsIndikatorKasir> = panggilApi { api.indikator() }

    override suspend fun antrean(cari: String?): HasilData<ResponsAntreanKasir> = panggilApi { api.antrean(cari) }

    override suspend fun ubahTahap(nomor: String, permintaan: PermintaanTahapAntrean): HasilData<ResponsTahapAntrean> =
        panggilApi { api.ubahTahap(nomor, permintaan) }
}
