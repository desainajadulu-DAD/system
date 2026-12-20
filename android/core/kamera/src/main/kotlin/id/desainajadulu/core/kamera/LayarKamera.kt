package id.desainajadulu.core.kamera

import android.Manifest
import android.content.Context
import android.content.pm.PackageManager
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.Matrix
import android.net.Uri
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.PickVisualMediaRequest
import androidx.activity.result.contract.ActivityResultContracts
import androidx.camera.core.CameraSelector
import androidx.camera.core.ImageCapture
import androidx.camera.core.ImageCaptureException
import androidx.camera.core.ImageProxy
import androidx.camera.view.LifecycleCameraController
import androidx.camera.view.PreviewView
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.viewinterop.AndroidView
import androidx.core.content.ContextCompat
import androidx.lifecycle.compose.LocalLifecycleOwner
import id.desainajadulu.core.desain.TokenDad
import id.desainajadulu.core.desain.komponen.BilahAtas
import id.desainajadulu.core.desain.komponen.TombolKedua
import id.desainajadulu.core.desain.komponen.TombolTeks
import id.desainajadulu.core.desain.komponen.TombolUtama
import id.desainajadulu.core.kamera.R
import java.io.ByteArrayOutputStream
import java.io.IOException
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext

/**
 * Kamera bersama dengan CameraX (TASK-056, TASK-057). Foto diperkecil dan dikompres JPEG di HP lalu diserahkan ke
 * [onFoto]; pemanggil mengirimnya langsung atau lewat antrean unggah. Bila izin kamera ditolak, foto bisa dipilih dari
 * galeri.
 *
 * Mode [swafoto] (TASK-074, absensi) memakai kamera depan, tidak menawarkan galeri, dan memperkecil foto ke sisi
 * [SISI_MAKS_SWAFOTO] piksel agar kecil saat dikirim.
 */
@Composable
fun LayarKamera(judul: String, onFoto: (ByteArray) -> Unit, onTutup: () -> Unit, swafoto: Boolean = false) {
    val konteks = LocalContext.current
    var izin by remember { mutableStateOf(punyaIzinKamera(konteks)) }
    var memproses by remember { mutableStateOf(false) }
    var gagal by remember { mutableStateOf(false) }
    val cakupan = rememberCoroutineScope()
    val mintaIzin = rememberLauncherForActivityResult(ActivityResultContracts.RequestPermission()) { izin = it }
    val galeri = rememberLauncherForActivityResult(ActivityResultContracts.PickVisualMedia()) { uri: Uri? ->
        if (uri != null) {
            memproses = true
            cakupan.launch {
                val isi = withContext(Dispatchers.IO) { bacaFotoGaleri(konteks, uri) }
                memproses = false
                if (isi == null) gagal = true else onFoto(isi)
            }
        }
    }
    val pilihGaleri: (() -> Unit)? = if (swafoto) {
        null
    } else {
        { galeri.launch(PickVisualMediaRequest(ActivityResultContracts.PickVisualMedia.ImageOnly)) }
    }
    Column(Modifier.fillMaxSize()) {
        BilahAtas(judul = judul, onKembali = onTutup)
        if (izin) {
            PratinjauKamera(
                memproses = memproses,
                gagal = gagal,
                onMulai = {
                    memproses = true
                    gagal = false
                },
                onHasil = { isi ->
                    memproses = false
                    if (isi == null) gagal = true else onFoto(isi)
                },
                onGaleri = pilihGaleri,
                swafoto = swafoto,
                modifier = Modifier.weight(1f)
            )
        } else {
            Column(
                Modifier.fillMaxWidth().padding(TokenDad.Jarak.j4),
                verticalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j3)
            ) {
                Keterangan(stringResource(if (swafoto) R.string.kmr_izin_swafoto else R.string.kmr_izin))
                TombolUtama(
                    stringResource(R.string.kmr_izinkan),
                    { mintaIzin.launch(Manifest.permission.CAMERA) },
                    Modifier.fillMaxWidth()
                )
                if (pilihGaleri != null) {
                    TombolKedua(stringResource(R.string.kmr_galeri), pilihGaleri, Modifier.fillMaxWidth())
                }
                TombolTeks(stringResource(R.string.kmr_tutup), onTutup)
            }
        }
    }
}

@Composable
private fun PratinjauKamera(
    memproses: Boolean,
    gagal: Boolean,
    onMulai: () -> Unit,
    onHasil: (ByteArray?) -> Unit,
    onGaleri: (() -> Unit)?,
    swafoto: Boolean,
    modifier: Modifier = Modifier
) {
    val konteks = LocalContext.current
    val pemilik = LocalLifecycleOwner.current
    val pengendali = remember {
        LifecycleCameraController(konteks).apply {
            setEnabledUseCases(LifecycleCameraController.IMAGE_CAPTURE)
            if (swafoto) cameraSelector = CameraSelector.DEFAULT_FRONT_CAMERA
        }
    }
    Column(modifier.fillMaxSize()) {
        Box(Modifier.weight(1f).fillMaxWidth()) {
            AndroidView(
                factory = { k ->
                    PreviewView(k).apply {
                        controller = pengendali
                        pengendali.bindToLifecycle(pemilik)
                    }
                },
                modifier = Modifier.fillMaxSize()
            )
        }
        Column(
            Modifier.fillMaxWidth().padding(TokenDad.Jarak.j4),
            verticalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j2)
        ) {
            if (gagal) Keterangan(stringResource(R.string.kmr_gagal))
            TombolUtama(
                teks = stringResource(if (memproses) R.string.kmr_memproses else R.string.kmr_jepret),
                onKlik = {
                    onMulai()
                    pengendali.takePicture(
                        ContextCompat.getMainExecutor(konteks),
                        object : ImageCapture.OnImageCapturedCallback() {
                            override fun onCaptureSuccess(gambar: ImageProxy) {
                                val sisi = if (swafoto) SISI_MAKS_SWAFOTO else SISI_MAKS
                                val isi = gambar.use { kompresFoto(it.toBitmap(), it.imageInfo.rotationDegrees, sisi) }
                                onHasil(isi)
                            }

                            override fun onError(galat: ImageCaptureException) = onHasil(null)
                        }
                    )
                },
                modifier = Modifier.fillMaxWidth(),
                memuat = memproses
            )
            if (onGaleri != null) TombolKedua(stringResource(R.string.kmr_galeri), onGaleri, Modifier.fillMaxWidth())
        }
    }
}

@Composable
private fun Keterangan(teks: String) {
    Text(teks, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
}

private fun punyaIzinKamera(konteks: Context) =
    ContextCompat.checkSelfPermission(konteks, Manifest.permission.CAMERA) == PackageManager.PERMISSION_GRANTED

private const val SISI_MAKS = 2000

/** Sisi terpanjang swafoto absensi; cukup untuk mengenali wajah dan jauh di bawah batas kontrak 1,5 MB base64. */
const val SISI_MAKS_SWAFOTO = 800
private const val KUALITAS = 85

/** Memutar sesuai sensor, memperkecil ke sisi terpanjang [sisiMaks] piksel, lalu kompres JPEG. */
fun kompresFoto(asli: Bitmap, putar: Int = 0, sisiMaks: Int = SISI_MAKS): ByteArray {
    val skala = minOf(1f, sisiMaks.toFloat() / maxOf(asli.width, asli.height))
    val matriks = Matrix().apply {
        postScale(skala, skala)
        postRotate(putar.toFloat())
    }
    val hasil = Bitmap.createBitmap(asli, 0, 0, asli.width, asli.height, matriks, true)
    return ByteArrayOutputStream().use { keluaran ->
        hasil.compress(Bitmap.CompressFormat.JPEG, KUALITAS, keluaran)
        keluaran.toByteArray()
    }
}

private fun bacaFotoGaleri(konteks: Context, uri: Uri): ByteArray? = try {
    konteks.contentResolver.openInputStream(uri)?.use { BitmapFactory.decodeStream(it) }?.let { kompresFoto(it) }
} catch (_: IOException) {
    null
} catch (_: SecurityException) {
    null
}
