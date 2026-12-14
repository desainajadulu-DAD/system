package id.desainajadulu.fitur.pembayaran.layar

import android.content.Context
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import androidx.core.net.toUri
import id.desainajadulu.core.data.pembayaran.AntreanBukti
import id.desainajadulu.core.data.pembayaran.JenisBukti
import id.desainajadulu.fitur.pembayaran.model.FotoBukti
import java.io.ByteArrayOutputStream
import java.io.IOException
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext

/** Membaca foto pilihan staf menjadi JPEG siap kirim; `null` bila foto tidak bisa dibaca. */
fun interface PembacaFoto {
    suspend fun baca(foto: FotoBukti): ByteArray?
}

/**
 * Pembaca foto dari galeri atau kamera. Foto diperkecil ke sisi terpanjang [SISI_MAKS] piksel dan dikompres JPEG
 * agar unggahan ringan di jaringan seluler dan di bawah batas ukuran server.
 */
class PembacaFotoAndroid(context: Context) : PembacaFoto {
    private val resolver = context.applicationContext.contentResolver

    override suspend fun baca(foto: FotoBukti): ByteArray? = withContext(Dispatchers.IO) {
        try {
            val uri = foto.uri.toUri()
            val ukuran = BitmapFactory.Options().apply { inJustDecodeBounds = true }
            resolver.openInputStream(uri)?.use { BitmapFactory.decodeStream(it, null, ukuran) }
            val sisi = maxOf(ukuran.outWidth, ukuran.outHeight)
            if (sisi <= 0) return@withContext null
            var skala = 1
            while (sisi / (skala * 2) >= SISI_MAKS) skala *= 2
            val opsi = BitmapFactory.Options().apply { inSampleSize = skala }
            val gambar = resolver.openInputStream(uri)?.use { BitmapFactory.decodeStream(it, null, opsi) }
                ?: return@withContext null
            ByteArrayOutputStream().use { keluaran ->
                gambar.compress(Bitmap.CompressFormat.JPEG, KUALITAS, keluaran)
                gambar.recycle()
                keluaran.toByteArray()
            }
        } catch (_: IOException) {
            null
        } catch (_: SecurityException) {
            null
        }
    }

    private companion object {
        const val SISI_MAKS = 2000
        const val KUALITAS = 85
    }
}

/** Jalur antrean unggah bukti untuk layar: dibaca, dimasukkan antrean, lalu pengiriman dijadwalkan. */
class UnggahBukti(
    private val antrean: AntreanBukti,
    private val pembaca: PembacaFoto,
    private val jadwalkan: () -> Unit
) {
    /** Mengembalikan jumlah foto yang gagal dibaca dari HP (tidak masuk antrean). */
    suspend fun titipkan(jenis: JenisBukti, targetId: String, foto: List<FotoBukti>): Int {
        var gagal = 0
        foto.forEach { f ->
            val isi = pembaca.baca(f)
            if (isi == null) gagal++ else antrean.tambah(jenis, targetId, isi, TIPE_JPEG)
        }
        if (gagal < foto.size) jadwalkan()
        return gagal
    }

    suspend fun tertunda(targetIds: Collection<String>) = antrean.daftar().filter { it.targetId in targetIds }

    suspend fun buang(idLokal: String) = antrean.buang(idLokal)

    private companion object {
        const val TIPE_JPEG = "image/jpeg"
    }
}
