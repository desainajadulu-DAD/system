package id.desainajadulu.fitur.kasir.layar

import android.content.Context
import android.content.Intent
import androidx.core.content.FileProvider
import java.io.File

private const val FOLDER_LAPORAN = "laporan"
private const val AKHIRAN_OTORITAS = ".berkas-laporan"

/**
 * Simpan [berkas] di cache aplikasi (folder `laporan`, dibuka FileProvider) lalu buka lembar bagikan agar Owner bisa
 * mengirimnya ke WhatsApp, surel, atau membukanya di aplikasi spreadsheet. `false` bila tidak ada aplikasi penerima.
 */
internal fun bagikanBerkasLaporan(konteks: Context, berkas: BerkasLaporan, judulPilihan: String): Boolean =
    runCatching {
        val folder = File(konteks.cacheDir, FOLDER_LAPORAN).apply { mkdirs() }
        // Berkas lama dihapus agar data uang tidak menumpuk di HP.
        folder.listFiles()?.forEach { it.delete() }
        val keluaran = File(folder, berkas.nama).apply { writeText(berkas.isi, Charsets.UTF_8) }
        val uri = FileProvider.getUriForFile(konteks, konteks.packageName + AKHIRAN_OTORITAS, keluaran)
        val kirim = Intent(Intent.ACTION_SEND)
            .setType("text/csv")
            .putExtra(Intent.EXTRA_STREAM, uri)
            .putExtra(Intent.EXTRA_SUBJECT, berkas.nama.removeSuffix(".csv"))
            .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
        konteks.startActivity(Intent.createChooser(kirim, judulPilihan).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
    }.isSuccess
