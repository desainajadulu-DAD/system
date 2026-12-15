package id.desainajadulu.fitur.desain.layar

import android.content.Context
import android.net.Uri
import android.provider.OpenableColumns
import id.desainajadulu.core.data.desain.FakeDesainRepository
import java.io.IOException
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext

/** Membaca berkas pilihan staf menjadi [BerkasTerpilih]; `null` bila berkas tidak bisa dibaca. */
fun interface PembacaBerkasDesain {
    suspend fun baca(uri: Uri): BerkasTerpilih?
}

/**
 * Pembaca berkas dari pemilih dokumen Android. Berkas tidak diperkecil (draf desain harus utuh); pembacaan berhenti
 * sedikit di atas batas ukuran agar HP tidak kehabisan memori, dan server yang menolak berkas terlalu besar.
 */
class PembacaBerkasAndroid(context: Context) : PembacaBerkasDesain {
    private val resolver = context.applicationContext.contentResolver

    override suspend fun baca(uri: Uri): BerkasTerpilih? = withContext(Dispatchers.IO) {
        try {
            val nama = resolver.query(uri, arrayOf(OpenableColumns.DISPLAY_NAME), null, null, null)?.use { c ->
                if (c.moveToFirst()) c.getString(0) else null
            } ?: uri.lastPathSegment ?: NAMA_BAWAAN
            val tipe = resolver.getType(uri) ?: return@withContext null
            val isi = resolver.openInputStream(uri)?.use { masuk ->
                val batas = FakeDesainRepository.BATAS_UKURAN_BYTE + 1
                val penampung = ByteArray(batas)
                var terbaca = 0
                while (terbaca < batas) {
                    val n = masuk.read(penampung, terbaca, batas - terbaca)
                    if (n < 0) break
                    terbaca += n
                }
                penampung.copyOf(terbaca)
            } ?: return@withContext null
            BerkasTerpilih(nama, tipe, isi)
        } catch (_: IOException) {
            null
        } catch (_: SecurityException) {
            null
        }
    }

    private companion object {
        const val NAMA_BAWAAN = "draf-desain"
    }
}
