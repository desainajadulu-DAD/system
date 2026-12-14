package id.desainajadulu.fitur.kasir.data

import android.content.Context
import androidx.room.AutoMigration
import androidx.room.ColumnInfo
import androidx.room.Dao
import androidx.room.Database
import androidx.room.Entity
import androidx.room.Insert
import androidx.room.OnConflictStrategy
import androidx.room.Query
import androidx.room.Room
import androidx.room.RoomDatabase
import androidx.room.Transaction

// Penyimpanan kasir di HP (TASK-071b). Tabel transaksi bersifat tambah-saja: DAO tidak punya hapus atau ubah
// untuk transaksi (CLAUDE.md bagian 6). Semua uang `Long` rupiah. Waktu dalam milidetik sejak epoch.

@Entity(tableName = "sesi_kasir", primaryKeys = ["id"])
data class EntitasSesiKasir(
    val id: String,
    val saldoAwalRp: Long,
    val dibukaPada: Long,
    val ditutupPada: Long? = null,
    val uangFisikRp: Long? = null,
    val seharusnyaRp: Long? = null,
    val alasanSelisih: String? = null,
    /** Rincian pecahan `pecahan:jumlah` dipisah koma, misalnya `100000:2,2000:3`. */
    val rincianPecahan: String? = null
)

@Entity(tableName = "transaksi_kasir", primaryKeys = ["kunciIdempotensi"])
data class EntitasTransaksiKasir(
    val nomor: String,
    val kunciIdempotensi: String,
    val sesiId: String,
    val metode: String,
    val totalRp: Long,
    val diterimaRp: Long?,
    val kembalianRp: Long?,
    val dibuatPada: Long,
    /** `false` sampai server menerima transaksi ini (pengiriman dibuat di TASK-070). */
    val terkirim: Boolean = false
)

/** Salinan (snapshot) produk dan harga saat transaksi dibuat. */
@Entity(tableName = "baris_transaksi_kasir", primaryKeys = ["kunciTransaksi", "urutan"])
data class EntitasBarisTransaksi(
    val kunciTransaksi: String,
    val urutan: Int,
    val kodeProduk: String,
    val nama: String,
    val varian: String,
    val kategori: String,
    val satuan: String,
    val hargaSatuanRp: Long,
    val moq: Int,
    val jumlah: Int,
    /** Catatan baris (TASK-115, versi 2). */
    val catatan: String? = null
)

/** Baris keranjang yang belum dibayar. Dihapus setelah transaksi selesai atau ditinggalkan. */
@Entity(tableName = "draf_baris_keranjang", primaryKeys = ["kodeProduk"])
data class EntitasDrafBaris(
    val kodeProduk: String,
    val urutan: Int,
    val nama: String,
    val varian: String,
    val kategori: String,
    val satuan: String,
    val hargaRp: Long,
    val moq: Int,
    val jumlah: Int,
    /** Catatan baris dan tanda produk wajib catatan (TASK-115, versi 2). */
    val catatan: String? = null,
    @ColumnInfo(defaultValue = "0") val wajibCatatan: Boolean = false
)

/** Satu baris saja (id = 1): langkah, metode, dan uang diterima transaksi yang belum selesai. */
@Entity(tableName = "draf_transaksi", primaryKeys = ["id"])
data class EntitasDrafTransaksi(val id: Int = 1, val langkah: String, val metode: String, val diterimaRp: Long?)

// Setiap fungsi DAO adalah satu kueri Room; memecahnya hanya memindahkan kueri tanpa membuatnya lebih jelas.
@Suppress("TooManyFunctions")
@Dao
interface DaoKasir {
    @Query("SELECT * FROM sesi_kasir ORDER BY dibukaPada DESC LIMIT 1")
    suspend fun sesiTerakhir(): EntitasSesiKasir?

    @Insert(onConflict = OnConflictStrategy.ABORT)
    suspend fun tambahSesi(sesi: EntitasSesiKasir)

    /** Satu-satunya perubahan sesi: dari dibuka menjadi ditutup. Sesi yang sudah ditutup tidak tersentuh. */
    @Query(
        """
        UPDATE sesi_kasir SET ditutupPada = :ditutupPada, uangFisikRp = :uangFisikRp,
            seharusnyaRp = :seharusnyaRp, alasanSelisih = :alasanSelisih, rincianPecahan = :rincianPecahan
        WHERE id = :sesiId AND ditutupPada IS NULL
        """
    )
    suspend fun tutupSesi(
        sesiId: String,
        ditutupPada: Long,
        uangFisikRp: Long,
        seharusnyaRp: Long,
        alasanSelisih: String?,
        rincianPecahan: String
    ): Int

    @Query("SELECT * FROM transaksi_kasir WHERE sesiId = :sesiId ORDER BY dibuatPada")
    suspend fun transaksiSesi(sesiId: String): List<EntitasTransaksiKasir>

    @Query("SELECT * FROM baris_transaksi_kasir WHERE kunciTransaksi IN (:kunci) ORDER BY kunciTransaksi, urutan")
    suspend fun barisTransaksi(kunci: List<String>): List<EntitasBarisTransaksi>

    @Insert(onConflict = OnConflictStrategy.ABORT)
    suspend fun tambahTransaksi(transaksi: EntitasTransaksiKasir, baris: List<EntitasBarisTransaksi>)

    @Query("SELECT * FROM draf_baris_keranjang ORDER BY urutan")
    suspend fun drafBaris(): List<EntitasDrafBaris>

    @Query("SELECT * FROM draf_transaksi WHERE id = 1")
    suspend fun drafTransaksi(): EntitasDrafTransaksi?

    @Query("DELETE FROM draf_baris_keranjang")
    suspend fun hapusDrafBaris()

    @Query("DELETE FROM draf_transaksi")
    suspend fun hapusDrafTransaksi()

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun simpanDrafBaris(baris: List<EntitasDrafBaris>)

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun simpanDrafTransaksi(draf: EntitasDrafTransaksi)

    /** Draf diganti utuh dalam satu transaksi basis data agar tidak pernah setengah tersimpan. */
    @Transaction
    suspend fun gantiDraf(transaksi: EntitasDrafTransaksi?, baris: List<EntitasDrafBaris>) {
        hapusDrafBaris()
        hapusDrafTransaksi()
        if (transaksi != null) {
            simpanDrafTransaksi(transaksi)
            simpanDrafBaris(baris)
        }
    }

    /** Transaksi dicatat dan drafnya dibersihkan sekaligus: tidak ada keranjang yang terbayar dua kali. */
    @Transaction
    suspend fun catatTransaksiDanBersihkanDraf(transaksi: EntitasTransaksiKasir, baris: List<EntitasBarisTransaksi>) {
        tambahTransaksi(transaksi, baris)
        hapusDrafBaris()
        hapusDrafTransaksi()
    }
}

@Database(
    entities = [
        EntitasSesiKasir::class,
        EntitasTransaksiKasir::class,
        EntitasBarisTransaksi::class,
        EntitasDrafBaris::class,
        EntitasDrafTransaksi::class
    ],
    version = 2,
    exportSchema = true,
    // Versi 2 (TASK-115) hanya menambah kolom catatan; dipindah otomatis tanpa kehilangan draf atau antrean.
    autoMigrations = [AutoMigration(from = 1, to = 2)]
)
abstract class BasisDataKasir : RoomDatabase() {
    abstract fun dao(): DaoKasir

    companion object {
        private const val NAMA_BERKAS = "kasir.db"

        /** Basis data terikat pada objek aplikasi; aplikasi baru (misalnya di tes) mendapat basis data baru. */
        private var terbuka: Pair<Context, BasisDataKasir>? = null

        /** Satu basis data per aplikasi. */
        @Synchronized
        fun dari(context: Context): BasisDataKasir {
            val aplikasi = context.applicationContext
            terbuka?.takeIf { it.first === aplikasi }?.let { return it.second }
            return Room.databaseBuilder(aplikasi, BasisDataKasir::class.java, NAMA_BERKAS)
                .build()
                .also { terbuka = aplikasi to it }
        }
    }
}
