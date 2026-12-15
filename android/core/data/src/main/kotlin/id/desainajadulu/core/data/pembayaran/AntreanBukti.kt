package id.desainajadulu.core.data.pembayaran

import id.desainajadulu.core.data.HasilData
import java.io.File
import java.util.UUID
import kotlinx.coroutines.sync.Mutex
import kotlinx.coroutines.sync.withLock
import kotlinx.serialization.Serializable
import kotlinx.serialization.builtins.ListSerializer
import kotlinx.serialization.json.Json

/** Bukti untuk pembayaran, untuk transfer refund, atau foto progres SPK (TASK-056). */
enum class JenisBukti { PEMBAYARAN, REFUND, PROGRES_SPK }

/**
 * Satu foto bukti yang menunggu dikirim. Foto disalin ke folder aplikasi saat dicatat, sehingga tetap ada walau
 * aplikasi ditutup atau HP dinyalakan ulang.
 */
@Serializable
data class BuktiTertunda(
    val idLokal: String,
    val jenis: JenisBukti,
    val targetId: String,
    val namaBerkas: String,
    val tipe: String,
    val percobaan: Int = 0,
    /** Tahap aktif saat foto progres SPK diambil; `null` untuk bukti pembayaran dan refund. */
    val tahapId: String? = null,
    /** Terisi bila server menolak berkas secara permanen (misalnya terlalu besar); tidak dikirim ulang. */
    val galatPermanen: String? = null
)

/** Tempat antrean disimpan. Implementasi berkas untuk aplikasi; implementasi memori untuk tes. */
interface PenyimpananAntreanBukti {
    suspend fun baca(): List<BuktiTertunda>

    suspend fun tulis(daftar: List<BuktiTertunda>)

    suspend fun simpanIsi(namaBerkas: String, isi: ByteArray)

    suspend fun bacaIsi(namaBerkas: String): ByteArray?

    suspend fun hapusIsi(namaBerkas: String)
}

/** Hasil satu putaran pengiriman, diterjemahkan pekerja WorkManager menjadi `success` atau `retry`. */
enum class HasilPutaran { SELESAI, ULANGI }

/**
 * Antrean unggah foto bukti (TASK-041) dan foto progres SPK (TASK-056). Pembayaran dicatat lebih dulu dengan kunci idempotensi; fotonya menyusul
 * lewat antrean ini agar sinyal buruk tidak menggagalkan pencatatan.
 *
 * Aturan kirim ulang:
 * - Galat jaringan (status 0), batas permintaan (429), dan galat server (5xx) dicoba lagi pada putaran berikutnya.
 *   WorkManager menjadwalkan putaran dengan jeda yang makin panjang.
 * - Galat lain (misalnya berkas terlalu besar atau pembayaran sudah diputuskan) ditandai permanen dan tidak dikirim
 *   ulang; layar menampilkan pesannya.
 * - Server tidak menambah bukti dari berkas yang sama, jadi kirim ulang sesudah jawaban hilang di jalan tetap aman.
 */
class AntreanBukti(
    private val penyimpanan: PenyimpananAntreanBukti,
    private val pengirim: PengirimBukti,
    private val buatId: () -> String = { UUID.randomUUID().toString() }
) {
    private val kunci = Mutex()

    /** Menambah foto ke antrean; pemanggil lalu menjadwalkan pekerja ([JadwalUnggahBukti]). */
    suspend fun tambah(
        jenis: JenisBukti,
        targetId: String,
        isi: ByteArray,
        tipe: String,
        tahapId: String? = null
    ): BuktiTertunda {
        require(tipe in TIPE_BERKAS_BUKTI) { "Tipe berkas $tipe tidak didukung." }
        val id = buatId()
        val bukti = BuktiTertunda(id, jenis, targetId, "bukti-$id", tipe, tahapId = tahapId)
        kunci.withLock {
            penyimpanan.simpanIsi(bukti.namaBerkas, isi)
            penyimpanan.tulis(penyimpanan.baca() + bukti)
        }
        return bukti
    }

    suspend fun daftar(): List<BuktiTertunda> = kunci.withLock { penyimpanan.baca() }

    /** Jumlah foto yang belum terkirim untuk satu pembayaran atau refund, untuk tanda di layar. */
    suspend fun tertundaUntuk(targetId: String): List<BuktiTertunda> = daftar().filter { it.targetId == targetId }

    /** Menghapus bukti gagal permanen dari antrean setelah staf membacanya. */
    suspend fun buang(idLokal: String) = kunci.withLock {
        val semua = penyimpanan.baca()
        semua.firstOrNull { it.idLokal == idLokal }?.let { penyimpanan.hapusIsi(it.namaBerkas) }
        penyimpanan.tulis(semua.filterNot { it.idLokal == idLokal })
    }

    /** Mengirim semua bukti yang belum permanen gagal, satu per satu. */
    suspend fun kirimSemua(): HasilPutaran = kunci.withLock {
        var adaYangDiulang = false
        val sisa = penyimpanan.baca().mapNotNull { bukti ->
            if (bukti.galatPermanen != null) return@mapNotNull bukti
            val isi = penyimpanan.bacaIsi(bukti.namaBerkas)
                ?: return@mapNotNull bukti.copy(galatPermanen = PESAN_BERKAS_HILANG)
            when (val hasil = pengirim.kirim(bukti, isi)) {
                is HasilData.Berhasil -> {
                    penyimpanan.hapusIsi(bukti.namaBerkas)
                    null
                }
                is HasilData.Galat ->
                    if (bolehDiulang(hasil.status)) {
                        adaYangDiulang = true
                        bukti.copy(percobaan = bukti.percobaan + 1)
                    } else {
                        bukti.copy(percobaan = bukti.percobaan + 1, galatPermanen = hasil.pesan ?: PESAN_DITOLAK)
                    }
            }
        }
        penyimpanan.tulis(sisa)
        if (adaYangDiulang) HasilPutaran.ULANGI else HasilPutaran.SELESAI
    }

    companion object {
        const val PESAN_BERKAS_HILANG = "Foto bukti tidak ditemukan di HP. Ambil ulang fotonya."
        const val PESAN_DITOLAK = "Server menolak foto ini."
        private const val TERLALU_BANYAK = 429
        private const val GALAT_SERVER = 500

        fun bolehDiulang(status: Int): Boolean = status == 0 || status == TERLALU_BANYAK || status >= GALAT_SERVER
    }
}

/** Antrean disimpan sebagai satu berkas JSON dan foto di folder `antrean-bukti` milik aplikasi. */
class PenyimpananAntreanBuktiBerkas(folderInduk: File) : PenyimpananAntreanBukti {
    private val folder = File(folderInduk, "antrean-bukti").apply { mkdirs() }
    private val daftarBerkas = File(folder, "antrean.json")
    private val json = Json { ignoreUnknownKeys = true }
    private val serializer = ListSerializer(BuktiTertunda.serializer())

    override suspend fun baca(): List<BuktiTertunda> =
        if (daftarBerkas.exists()) json.decodeFromString(serializer, daftarBerkas.readText()) else emptyList()

    override suspend fun tulis(daftar: List<BuktiTertunda>) {
        // Tulis ke berkas sementara lalu ganti nama, agar antrean tidak rusak bila aplikasi mati saat menulis.
        val sementara = File(folder, "antrean.json.tmp")
        sementara.writeText(json.encodeToString(serializer, daftar))
        sementara.renameTo(daftarBerkas)
    }

    override suspend fun simpanIsi(namaBerkas: String, isi: ByteArray) = File(folder, namaBerkas).writeBytes(isi)

    override suspend fun bacaIsi(namaBerkas: String): ByteArray? = File(folder, namaBerkas).takeIf {
        it.exists()
    }?.readBytes()

    override suspend fun hapusIsi(namaBerkas: String) {
        File(folder, namaBerkas).delete()
    }
}

/** Penyimpanan di memori untuk tes dan untuk mode data contoh. */
class PenyimpananAntreanBuktiMemori : PenyimpananAntreanBukti {
    private var daftar: List<BuktiTertunda> = emptyList()
    private val isi = mutableMapOf<String, ByteArray>()

    override suspend fun baca(): List<BuktiTertunda> = daftar

    override suspend fun tulis(daftar: List<BuktiTertunda>) {
        this.daftar = daftar
    }

    override suspend fun simpanIsi(namaBerkas: String, isi: ByteArray) {
        this.isi[namaBerkas] = isi
    }

    override suspend fun bacaIsi(namaBerkas: String): ByteArray? = isi[namaBerkas]

    override suspend fun hapusIsi(namaBerkas: String) {
        isi.remove(namaBerkas)
    }
}
