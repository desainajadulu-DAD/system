package id.desainajadulu.core.data.pembayaran

import android.content.Context
import androidx.work.BackoffPolicy
import androidx.work.Constraints
import androidx.work.CoroutineWorker
import androidx.work.ExistingWorkPolicy
import androidx.work.NetworkType
import androidx.work.OneTimeWorkRequestBuilder
import androidx.work.WorkManager
import androidx.work.WorkerParameters
import java.util.concurrent.TimeUnit

/** Diterapkan kelas `Application`, agar pekerja latar bisa mengambil antrean yang sama dengan layar. */
interface PenyediaAntreanBukti {
    val antreanBukti: AntreanBukti
}

/**
 * Pekerja latar yang mengirim semua foto bukti tertunda (TASK-041). Berjalan hanya saat ada jaringan; bila sebagian
 * gagal karena jaringan atau server, WorkManager mengulang dengan jeda yang makin panjang, termasuk sesudah aplikasi
 * ditutup atau HP dinyalakan ulang.
 */
class PekerjaUnggahBukti(konteks: Context, parameter: WorkerParameters) : CoroutineWorker(konteks, parameter) {
    override suspend fun doWork(): Result {
        val penyedia = applicationContext as? PenyediaAntreanBukti ?: return Result.failure()
        return when (penyedia.antreanBukti.kirimSemua()) {
            HasilPutaran.SELESAI -> Result.success()
            HasilPutaran.ULANGI -> Result.retry()
        }
    }
}

/** Menjadwalkan [PekerjaUnggahBukti]; aman dipanggil berkali-kali karena hanya ada satu pekerjaan berjalan. */
object JadwalUnggahBukti {
    const val NAMA_PEKERJAAN = "unggah-bukti-pembayaran"
    private const val JEDA_AWAL_DETIK = 30L

    fun jadwalkan(konteks: Context) {
        val permintaan = OneTimeWorkRequestBuilder<PekerjaUnggahBukti>()
            .setConstraints(Constraints.Builder().setRequiredNetworkType(NetworkType.CONNECTED).build())
            .setBackoffCriteria(BackoffPolicy.EXPONENTIAL, JEDA_AWAL_DETIK, TimeUnit.SECONDS)
            .build()
        // APPEND_OR_REPLACE: foto baru yang ditambah saat pekerjaan berjalan tetap terkirim di putaran berikutnya.
        WorkManager.getInstance(
            konteks
        ).enqueueUniqueWork(NAMA_PEKERJAAN, ExistingWorkPolicy.APPEND_OR_REPLACE, permintaan)
    }
}
