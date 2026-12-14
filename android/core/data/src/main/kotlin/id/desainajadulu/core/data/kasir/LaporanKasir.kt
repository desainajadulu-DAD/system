package id.desainajadulu.core.data.kasir

import id.desainajadulu.core.data.HasilData
import id.desainajadulu.core.data.contoh.PembacaContoh
import id.desainajadulu.core.data.panggilApi
import kotlinx.serialization.SerialName
import kotlinx.serialization.Serializable
import retrofit2.Response
import retrofit2.http.GET
import retrofit2.http.Query

// Model mengikuti `server/src/kontrak/laporan-kasir/kontrak.ts` (TASK-119; LAP-03, LAP-05).
// Angka dihitung server dari transaksi dan tutup kasir; aplikasi hanya menampilkan, tidak menghitung ulang uang.

/** Penjualan bersih satu metode (`TUNAI`, `QRIS`, `TRANSFER`): tanpa transaksi dibatalkan dan non-tunai ditolak. */
@Serializable
data class PenjualanMetode(val metode: String, val jumlahTransaksi: Int, val totalRp: Long)

/** Produk terlaris diurutkan menurut nilai penjualan karena satuan tiap produk berbeda. */
@Serializable
data class ProdukTerlaris(
    val kodeVarian: String,
    val namaProduk: String,
    val namaVarian: String,
    val satuan: String,
    val jumlah: Int,
    val totalRp: Long
)

@Serializable
data class RingkasanVoidLaporan(
    val disetujui: Int,
    val ditolak: Int,
    val menunggu: Int,
    val kedaluwarsa: Int,
    val tunaiDikembalikanRp: Long
)

/** Salinan tutup kasir. [selisihRp] negatif berarti uang fisik kurang dari seharusnya. */
@Serializable
data class PenutupanLaporan(
    val seharusnyaRp: Long,
    val uangFisikRp: Long,
    val selisihRp: Long,
    val alasanSelisih: String?,
    val ditutupOleh: OrangKasir,
    val ditutupPada: String
)

/** Satu sesi kasir. [status]: `DIBUKA`, `DITUTUP`, atau `TERVERIFIKASI`. */
@Serializable
data class SesiLaporan(
    val id: String,
    val nomor: String,
    val kasir: OrangKasir,
    val status: String,
    val dibukaPada: String,
    val saldoAwalRp: Long,
    val jumlahTransaksi: Int,
    val jumlahDibatalkan: Int,
    val perMetode: List<PenjualanMetode>,
    val penjualanBersihRp: Long,
    @SerialName("void") val ringkasanVoid: RingkasanVoidLaporan,
    val nonTunaiMenungguRp: Long,
    val penutupan: PenutupanLaporan?,
    val diverifikasiOleh: OrangKasir?,
    val produkTerlaris: List<ProdukTerlaris>
)

@Serializable
data class NonTunaiMenunggu(
    val pembayaranId: String,
    val nomorPesanan: String,
    val nomorSesi: String,
    val metode: String,
    val nominalRp: Long,
    val dicatatOleh: OrangKasir,
    val dicatatPada: String
)

@Serializable
data class TotalLaporanKasir(
    val jumlahSesi: Int,
    val sesiBelumDitutup: Int,
    val sesiBelumDiverifikasi: Int,
    val jumlahTransaksi: Int,
    val jumlahDibatalkan: Int,
    val perMetode: List<PenjualanMetode>,
    val penjualanBersihRp: Long,
    val tunaiDikembalikanRp: Long,
    val selisihRp: Long,
    val nonTunaiMenungguRp: Long
)

@Serializable
data class LaporanKasirHarian(
    /** Tanggal WIB `TTTT-BB-HH`; sesi masuk ke tanggal saat kasir dibuka. */
    val tanggal: String,
    val dibuatPada: String,
    val total: TotalLaporanKasir,
    val sesi: List<SesiLaporan>,
    val produkTerlaris: List<ProdukTerlaris>,
    val nonTunaiMenunggu: List<NonTunaiMenunggu>
)

@Serializable
data class ResponsLaporanKasirHarian(val laporan: LaporanKasirHarian)

/** Laporan harian kasir untuk Owner dan Manager; sumbernya dipilih `PabrikRepositori`. */
interface LaporanKasirRepository {
    /** `true` bila angka dari server sungguhan; `false` untuk data contoh. */
    val sumberResmi: Boolean get() = false

    /** [tanggal] `TTTT-BB-HH`; `null` = hari ini menurut server (data contoh: tanggal contoh). */
    suspend fun harian(tanggal: String?): HasilData<ResponsLaporanKasirHarian>
}

/**
 * Repositori palsu dari data contoh kontrak `laporan-kasir`. Tanggal contoh berisi data lengkap; tanggal lain
 * kosong, agar angka contoh tidak tampil seolah-olah transaksi hari lain. [skenario] mengunci jawaban untuk tes.
 */
class FakeLaporanKasirRepository(
    private val pembaca: PembacaContoh = PembacaContoh(),
    private val skenario: String? = null
) : LaporanKasirRepository {
    override suspend fun harian(tanggal: String?): HasilData<ResponsLaporanKasirHarian> {
        val pakaiContoh = tanggal == null || tanggal == TANGGAL_CONTOH
        val hasil = pembaca.jawab(
            MODUL,
            ENDPOINT,
            skenario ?: if (pakaiContoh) null else "kosong",
            ResponsLaporanKasirHarian.serializer()
        )
        if (pakaiContoh || skenario != null || hasil !is HasilData.Berhasil) return hasil
        return HasilData.Berhasil(hasil.data.copy(laporan = hasil.data.laporan.copy(tanggal = tanggal)))
    }

    companion object {
        /** Tanggal yang punya data contoh lengkap. */
        const val TANGGAL_CONTOH = "2026-12-10"
        private const val MODUL = "laporan-kasir"
        private const val ENDPOINT = "laporanKasirHarian"
    }
}

/** Endpoint laporan kasir untuk Retrofit. */
interface LayananLaporanKasirApi {
    @GET("api/v1/laporan/kasir-harian")
    suspend fun harian(@Query("tanggal") tanggal: String?): Response<ResponsLaporanKasirHarian>
}

class ApiLaporanKasirRepository(private val api: LayananLaporanKasirApi) : LaporanKasirRepository {
    override val sumberResmi: Boolean = true

    override suspend fun harian(tanggal: String?): HasilData<ResponsLaporanKasirHarian> =
        panggilApi { api.harian(tanggal) }
}
