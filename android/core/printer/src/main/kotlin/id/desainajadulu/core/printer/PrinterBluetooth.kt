package id.desainajadulu.core.printer

import android.Manifest
import android.annotation.SuppressLint
import android.bluetooth.BluetoothManager
import android.content.Context
import android.content.pm.PackageManager
import android.os.Build
import java.io.IOException
import java.util.UUID
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import kotlinx.coroutines.withTimeoutOrNull

/** Printer yang sudah dipasangkan (paired) di pengaturan Bluetooth HP. */
data class PerangkatPrinter(val nama: String, val alamat: String)

/** Alasan gagal yang bisa ditampilkan ke kasir; transaksi tetap tersimpan apa pun hasilnya. */
enum class GagalCetak {
    /** HP tidak punya Bluetooth. */
    TIDAK_ADA_BLUETOOTH,

    /** Bluetooth HP mati. */
    BLUETOOTH_MATI,

    /** Izin "Perangkat di sekitar" (Android 12+) belum diberikan. */
    TANPA_IZIN,

    /** Belum memilih printer. */
    BELUM_DIPILIH,

    /** Printer mati, di luar jangkauan, kertas habis, atau sedang dipakai HP lain. */
    TIDAK_TERSAMBUNG
}

sealed interface HasilCetak {
    data object Berhasil : HasilCetak

    data class Gagal(val alasan: GagalCetak) : HasilCetak
}

/** Antarmuka printer agar layar bisa dites tanpa printer sungguhan. */
interface PrinterStruk {
    /** Printer yang sudah dipasangkan; kosong bila Bluetooth mati atau izin belum ada. */
    fun perangkatTerpasang(): List<PerangkatPrinter>

    suspend fun cetak(alamat: String?, data: ByteArray): HasilCetak
}

/** Izin yang perlu diminta sebelum memakai Bluetooth; kosong di Android 11 ke bawah (izin otomatis). */
fun izinBluetoothDiperlukan(): List<String> =
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) listOf(Manifest.permission.BLUETOOTH_CONNECT) else emptyList()

/**
 * Printer thermal Bluetooth klasik lewat profil port serial (SPP). Tiap cetak membuka sambungan baru lalu
 * menutupnya, sehingga printer tetap bisa dipakai HP lain di antara transaksi.
 */
class PrinterBluetoothAndroid(context: Context, private val batasWaktuMs: Long = BATAS_WAKTU_MS) : PrinterStruk {
    private val konteks = context.applicationContext
    private val adapter get() = konteks.getSystemService(BluetoothManager::class.java)?.adapter

    private fun adaIzin(): Boolean = izinBluetoothDiperlukan().all {
        konteks.checkSelfPermission(it) == PackageManager.PERMISSION_GRANTED
    }

    @SuppressLint("MissingPermission") // Izin diperiksa di adaIzin() sebelum dipakai.
    override fun perangkatTerpasang(): List<PerangkatPrinter> {
        val a = adapter
        if (a == null || !adaIzin() || !a.isEnabled) return emptyList()
        return a.bondedDevices.orEmpty()
            .map { PerangkatPrinter(it.name ?: it.address, it.address) }
            .sortedBy { it.nama.lowercase() }
    }

    @SuppressLint("MissingPermission") // Izin diperiksa di adaIzin() sebelum dipakai.
    override suspend fun cetak(alamat: String?, data: ByteArray): HasilCetak {
        val a = adapter
        val gagal = when {
            a == null -> GagalCetak.TIDAK_ADA_BLUETOOTH
            !adaIzin() -> GagalCetak.TANPA_IZIN
            !a.isEnabled -> GagalCetak.BLUETOOTH_MATI
            alamat.isNullOrBlank() -> GagalCetak.BELUM_DIPILIH
            else -> null
        }
        if (gagal != null || a == null || alamat == null) return HasilCetak.Gagal(gagal ?: GagalCetak.BELUM_DIPILIH)
        return withContext(Dispatchers.IO) {
            withTimeoutOrNull(batasWaktuMs) {
                try {
                    a.getRemoteDevice(alamat).createRfcommSocketToServiceRecord(UUID_SPP).use { soket ->
                        soket.connect()
                        soket.outputStream.write(data)
                        soket.outputStream.flush()
                    }
                    HasilCetak.Berhasil
                } catch (_: IOException) {
                    HasilCetak.Gagal(GagalCetak.TIDAK_TERSAMBUNG)
                } catch (_: IllegalArgumentException) {
                    HasilCetak.Gagal(GagalCetak.TIDAK_TERSAMBUNG)
                }
            } ?: HasilCetak.Gagal(GagalCetak.TIDAK_TERSAMBUNG)
        }
    }

    private companion object {
        /** UUID baku profil port serial Bluetooth, dipakai printer thermal ESC/POS. */
        val UUID_SPP: UUID = UUID.fromString("00001101-0000-1000-8000-00805F9B34FB")
        const val BATAS_WAKTU_MS = 15_000L
    }
}
