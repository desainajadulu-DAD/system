package id.desainajadulu.core.data.kasir

import id.desainajadulu.core.data.HasilData
import id.desainajadulu.core.data.contoh.PembacaContoh
import id.desainajadulu.core.data.panggilApi
import kotlinx.serialization.Serializable
import okhttp3.ResponseBody
import retrofit2.Response
import retrofit2.http.GET
import retrofit2.http.Query

// Model mengikuti `server/src/kontrak/kasir-laporan/kontrak.ts` (TASK-119, keputusan N44).
// Satu hari = sesi kasir yang dibuka pada tanggal itu (WIB). Angka sudah dicocokkan server dengan tutup kasir.

/** Penjualan bersih satu metode. Daftar selalu berurutan TUNAI, QRIS, TRANSFER. */
@Serializable
data class PenjualanMetode(val metode: String, val jumlahTransaksi: Int, val totalRp: Long)

/** Satu sesi kasir di laporan. [status]: `DIBUKA`, `DITUTUP`, atau `TERVERIFIKASI`. */
@Serializable
data class SesiLaporan(
    val id: String,
    val nomor: String,
    val status: String,
    val kasir: OrangKasir,
    val dibukaPada: String,
    val ditutupPada: String?,
    val diverifikasiOleh: OrangKasir?,
    val saldoAwalRp: Long,
    /** Semua transaksi di sesi, termasuk yang dibatalkan. */
    val jumlahTransaksi: Int,
    val jumlahVoid: Int,
    val voidRp: Long,
    val voidMenunggu: Int,
    val perMetode: List<PenjualanMetode>,
    val penjualanBersihRp: Long,
    val seharusnyaDiLaciRp: Long,
    val uangFisikRp: Long?,
    /** Negatif berarti uang kurang; `null` bila sesi belum ditutup. */
    val selisihRp: Long?,
    val alasanSelisih: String?
)

/** Produk paling laku menurut nilai penjualan bersih. */
@Serializable
data class ProdukTerlaris(
    val kodeVarian: String,
    val namaProduk: String,
    val namaVarian: String,
    val satuan: String,
    val jumlah: Int,
    val totalRp: Long
)

/** Pembayaran QRIS atau transfer yang belum dicocokkan dengan mutasi. */
@Serializable
data class NonTunaiMenunggu(
    val pembayaranId: String,
    val nomorPesanan: String,
    val nomorSesi: String,
    val metode: String,
    val nominalRp: Long,
    val dicatatPada: String,
    val dicatatOleh: OrangKasir
)

@Serializable
data class RingkasanHarian(
    val jumlahSesi: Int,
    val sesiBelumDitutup: Int,
    val sesiBelumDiverifikasi: Int,
    val jumlahTransaksi: Int,
    val jumlahVoid: Int,
    val voidRp: Long,
    val voidMenunggu: Int,
    val perMetode: List<PenjualanMetode>,
    val penjualanBersihRp: Long,
    val selisihRp: Long,
    val nonTunaiMenungguRp: Long
)

@Serializable
data class LaporanHarianKasir(
    val tanggal: String,
    val dibuatPada: String,
    val ringkasan: RingkasanHarian,
    val sesi: List<SesiLaporan>,
    val produkTerlaris: List<ProdukTerlaris>,
    val nonTunaiMenunggu: List<NonTunaiMenunggu>
)

@Serializable
data class ResponsLaporanHarian(val laporan: LaporanHarianKasir)

/** Laporan harian kasir untuk Owner dan Manager; sumbernya dipilih `PabrikRepositori`. */
interface LaporanKasirRepository {
    /** `true` bila jawaban dari server sungguhan; `false` untuk data contoh. */
    val sumberResmi: Boolean get() = false

    /** Tanggal yang dibuka pertama kali (`TTTT-BB-HH`): hari ini untuk server, tanggal data contoh untuk contoh. */
    fun tanggalBawaan(hariIni: String): String = hariIni

    suspend fun laporan(tanggal: String): HasilData<ResponsLaporanHarian>

    /** Laporan sebagai CSV untuk spreadsheet. Di server ekspor ini dicatat di jejak audit. */
    suspend fun csv(tanggal: String): HasilData<String>
}

/**
 * Repositori palsu dari data contoh kontrak. Data contoh hanya ada pada tanggal contoh; tanggal lain kosong, sama
 * dengan hari tanpa sesi kasir. [skenario] mengunci jawaban untuk tes (misalnya `akses-ditolak`).
 */
class FakeLaporanKasirRepository(
    private val pembaca: PembacaContoh = PembacaContoh(),
    private val skenario: String? = null
) : LaporanKasirRepository {
    private val contoh: LaporanHarianKasir? by lazy {
        (pembaca.jawab(MODUL, ENDPOINT, "berhasil", ResponsLaporanHarian.serializer()) as? HasilData.Berhasil)
            ?.data
            ?.laporan
    }

    override fun tanggalBawaan(hariIni: String): String = contoh?.tanggal ?: hariIni

    override suspend fun laporan(tanggal: String): HasilData<ResponsLaporanHarian> {
        val nama = skenario ?: if (tanggal == contoh?.tanggal) "berhasil" else "kosong"
        val hasil = pembaca.jawab(MODUL, ENDPOINT, nama, ResponsLaporanHarian.serializer())
        // Contoh kosong dipakai untuk tanggal lain: tanggalnya disamakan dengan yang diminta.
        return if (nama == "kosong" && hasil is HasilData.Berhasil) {
            HasilData.Berhasil(ResponsLaporanHarian(hasil.data.laporan.copy(tanggal = tanggal)))
        } else {
            hasil
        }
    }

    override suspend fun csv(tanggal: String): HasilData<String> = when (val hasil = laporan(tanggal)) {
        is HasilData.Berhasil -> HasilData.Berhasil(CsvLaporanContoh.susun(hasil.data.laporan))
        is HasilData.Galat -> hasil
    }

    private companion object {
        const val MODUL = "kasir-laporan"
        const val ENDPOINT = "laporanHarianKasir"
    }
}

/**
 * CSV ringkas untuk data contoh saja, agar tombol bagikan bisa ditinjau tanpa server. CSV resmi dibuat server
 * (`/api/v1/kasir/laporan-harian/ekspor`) dari laporan yang sama.
 */
internal object CsvLaporanContoh {
    private const val BOM = "\uFEFF"
    private const val BARIS_BARU = "\r\n"
    private const val KUTIP = '"'

    private fun sel(teks: String): String = KUTIP + teks.replace("$KUTIP", "$KUTIP$KUTIP") + KUTIP

    fun susun(l: LaporanHarianKasir): String {
        val baris = mutableListOf(
            listOf("Laporan harian kasir (DATA CONTOH)", l.tanggal),
            listOf("Penjualan bersih (Rp)", l.ringkasan.penjualanBersihRp.toString()),
            listOf("Selisih tutup kasir (Rp)", l.ringkasan.selisihRp.toString())
        )
        l.ringkasan.perMetode.forEach { baris += listOf("Penjualan ${it.metode} (Rp)", it.totalRp.toString()) }
        return BOM + baris.joinToString(BARIS_BARU) { b -> b.joinToString(",") { sel(it) } } + BARIS_BARU
    }
}

/** Endpoint laporan kasir untuk Retrofit. */
interface LayananLaporanKasirApi {
    @GET("api/v1/kasir/laporan-harian")
    suspend fun laporan(@Query("tanggal") tanggal: String): Response<ResponsLaporanHarian>

    @GET("api/v1/kasir/laporan-harian/ekspor")
    suspend fun ekspor(@Query("tanggal") tanggal: String): Response<ResponseBody>
}

class ApiLaporanKasirRepository(private val api: LayananLaporanKasirApi) : LaporanKasirRepository {
    override val sumberResmi: Boolean = true

    override suspend fun laporan(tanggal: String): HasilData<ResponsLaporanHarian> = panggilApi { api.laporan(tanggal) }

    override suspend fun csv(tanggal: String): HasilData<String> = when (
        val hasil = panggilApi {
            api.ekspor(tanggal)
        }
    ) {
        is HasilData.Berhasil -> HasilData.Berhasil(hasil.data.use { it.string() })
        is HasilData.Galat -> hasil
    }
}
