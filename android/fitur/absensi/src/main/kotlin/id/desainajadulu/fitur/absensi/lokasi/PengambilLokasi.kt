package id.desainajadulu.fitur.absensi.lokasi

import android.Manifest
import android.annotation.SuppressLint
import android.content.Context
import android.content.pm.PackageManager
import android.location.Location
import android.location.LocationManager
import android.os.CancellationSignal
import androidx.core.content.ContextCompat
import androidx.core.location.LocationCompat
import androidx.core.location.LocationManagerCompat
import id.desainajadulu.core.data.absensi.LokasiPerangkat
import kotlin.coroutines.resume
import kotlinx.coroutines.suspendCancellableCoroutine
import kotlinx.coroutines.withTimeoutOrNull

/** Hasil satu kali pengambilan lokasi. */
sealed interface HasilLokasi {
    data class Berhasil(val lokasi: LokasiPerangkat) : HasilLokasi

    /** Layanan lokasi HP mati. */
    data object TidakAktif : HasilLokasi

    /** Lokasi berasal dari aplikasi pemalsu lokasi (mock); absen ditolak di HP. */
    data object Palsu : HasilLokasi

    /** Waktu habis, izin dicabut, atau HP tidak memberi lokasi. */
    data object Gagal : HasilLokasi
}

/**
 * Mengambil lokasi **sekali** saat tombol absen ditekan (TASK-074, N73). Tidak ada pelacakan terus-menerus dan tidak
 * ada izin lokasi latar belakang. Izin lokasi diminta layar sebelum [ambil] dipanggil.
 */
fun interface PengambilLokasi {
    suspend fun ambil(): HasilLokasi
}

/** Akurasi yang dipakai bila HP tidak melaporkan akurasi; sengaja di atas batas agar ditolak. */
const val AKURASI_TIDAK_DIKETAHUI = 9_999.0

private const val BATAS_TUNGGU_MS = 20_000L

fun punyaIzinLokasi(konteks: Context): Boolean = listOf(
    Manifest.permission.ACCESS_FINE_LOCATION,
    Manifest.permission.ACCESS_COARSE_LOCATION
).any { ContextCompat.checkSelfPermission(konteks, it) == PackageManager.PERMISSION_GRANTED }

/** Pengambil lokasi memakai `LocationManager` bawaan Android (tanpa Google Play Services). */
class PengambilLokasiAndroid(private val konteks: Context) : PengambilLokasi {
    // Izin diperiksa di sini dan diminta layar; SecurityException tetap ditangkap bila izin dicabut di tengah jalan.
    @SuppressLint("MissingPermission")
    @Suppress("ReturnCount") // satu pemeriksaan per baris: layanan, izin, penyedia
    override suspend fun ambil(): HasilLokasi {
        val pengelola = konteks.getSystemService(LocationManager::class.java) ?: return HasilLokasi.Gagal
        if (!punyaIzinLokasi(konteks)) return HasilLokasi.Gagal
        if (!LocationManagerCompat.isLocationEnabled(pengelola)) return HasilLokasi.TidakAktif
        val penyedia = listOf(LocationManager.GPS_PROVIDER, LocationManager.NETWORK_PROVIDER)
            .firstOrNull { pengelola.isProviderEnabled(it) } ?: return HasilLokasi.TidakAktif
        val lokasi = withTimeoutOrNull(BATAS_TUNGGU_MS) { ambilSekali(pengelola, penyedia) }
        return when {
            lokasi == null -> HasilLokasi.Gagal
            LocationCompat.isMock(lokasi) -> HasilLokasi.Palsu
            else -> HasilLokasi.Berhasil(
                LokasiPerangkat(
                    lintang = lokasi.latitude,
                    bujur = lokasi.longitude,
                    akurasiMeter = if (lokasi.hasAccuracy()) lokasi.accuracy.toDouble() else AKURASI_TIDAK_DIKETAHUI
                )
            )
        }
    }

    @SuppressLint("MissingPermission")
    private suspend fun ambilSekali(pengelola: LocationManager, penyedia: String): Location? =
        suspendCancellableCoroutine { lanjut ->
            val batal = CancellationSignal()
            lanjut.invokeOnCancellation { batal.cancel() }
            try {
                LocationManagerCompat.getCurrentLocation(
                    pengelola,
                    penyedia,
                    batal,
                    ContextCompat.getMainExecutor(konteks)
                ) { lanjut.resume(it) }
            } catch (_: SecurityException) {
                lanjut.resume(null)
            }
        }
}
