package id.desainajadulu.fitur.pembayaran.layar

import android.content.Context
import android.graphics.BitmapFactory
import android.net.Uri
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.PickVisualMediaRequest
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.DatePicker
import androidx.compose.material3.DatePickerDialog
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.SelectableDates
import androidx.compose.material3.Text
import androidx.compose.material3.rememberDatePickerState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.produceState
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.ImageBitmap
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.unit.dp
import androidx.core.content.FileProvider
import androidx.core.net.toUri
import id.desainajadulu.core.desain.R as RDesain
import id.desainajadulu.core.desain.TokenDad
import id.desainajadulu.core.desain.komponen.TombolIkon
import id.desainajadulu.core.desain.komponen.TombolKedua
import id.desainajadulu.core.desain.komponen.TombolTeks
import id.desainajadulu.fitur.pembayaran.R
import id.desainajadulu.fitur.pembayaran.model.AturanPembayaran
import id.desainajadulu.fitur.pembayaran.model.FotoBukti
import id.desainajadulu.fitur.pembayaran.model.tanggalBayar
import java.io.File
import java.io.IOException
import java.time.Instant
import java.time.LocalDate
import java.time.ZoneOffset
import java.util.UUID
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext

private val UKURAN_MINI = 72.dp
private const val SISI_MINI_PX = 192

/**
 * Pemilih foto bukti: galeri (pemilih foto sistem, tanpa izin penyimpanan) atau kamera (berkas sementara lewat
 * FileProvider, tanpa izin kamera aplikasi). Batas [AturanPembayaran.FOTO_MAKSIMAL] foto.
 */
@Composable
internal fun PemilihFotoBukti(
    foto: List<FotoBukti>,
    onTambah: (List<FotoBukti>) -> Unit,
    onHapus: (String) -> Unit,
    pesanGalat: String?,
    aktif: Boolean = true
) {
    Column(verticalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j2)) {
        Text(
            stringResource(R.string.bayar_foto_label, foto.size, AturanPembayaran.FOTO_MAKSIMAL),
            style = MaterialTheme.typography.labelLarge
        )
        if (foto.isNotEmpty()) {
            FlowRow(
                horizontalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j2),
                verticalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j2)
            ) {
                foto.forEachIndexed { i, f -> FotoMini(f, i + 1, aktif, onHapus) }
            }
        }
        TombolAmbilFoto(aktif = aktif, penuh = foto.size >= AturanPembayaran.FOTO_MAKSIMAL, onTambah = onTambah)
        Text(
            pesanGalat ?: stringResource(R.string.bayar_foto_petunjuk),
            style = MaterialTheme.typography.bodySmall,
            color = if (pesanGalat !=
                null
            ) {
                MaterialTheme.colorScheme.error
            } else {
                MaterialTheme.colorScheme.onSurfaceVariant
            }
        )
    }
}

/** Tombol galeri dan kamera; nonaktif bila batas foto tercapai, dengan alasannya. */
@Composable
private fun TombolAmbilFoto(aktif: Boolean, penuh: Boolean, onTambah: (List<FotoBukti>) -> Unit) {
    val konteks = LocalContext.current
    var uriKamera by rememberSaveable { mutableStateOf<String?>(null) }
    val galeri = rememberLauncherForActivityResult(
        ActivityResultContracts.PickMultipleVisualMedia(AturanPembayaran.FOTO_MAKSIMAL)
    ) { daftar -> if (daftar.isNotEmpty()) onTambah(daftar.map { FotoBukti(it.toString(), TIPE_GAMBAR) }) }
    val kamera = rememberLauncherForActivityResult(ActivityResultContracts.TakePicture()) { berhasil ->
        val uri = uriKamera
        if (berhasil && uri != null) onTambah(listOf(FotoBukti(uri, TIPE_JPEG)))
        uriKamera = null
    }
    val alasanPenuh = stringResource(R.string.bayar_foto_penuh, AturanPembayaran.FOTO_MAKSIMAL).takeIf { penuh }
    Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j2)) {
        TombolKedua(
            teks = stringResource(R.string.bayar_foto_galeri),
            onKlik = { galeri.launch(PickVisualMediaRequest(ActivityResultContracts.PickVisualMedia.ImageOnly)) },
            modifier = Modifier.weight(1f),
            aktif = aktif && !penuh,
            alasanNonaktif = alasanPenuh
        )
        TombolKedua(
            teks = stringResource(R.string.bayar_foto_kamera),
            onKlik = {
                buatBerkasKamera(konteks)?.let { uri ->
                    uriKamera = uri.toString()
                    kamera.launch(uri)
                }
            },
            modifier = Modifier.weight(1f),
            aktif = aktif && !penuh,
            alasanNonaktif = alasanPenuh
        )
    }
}

@Composable
private fun FotoMini(foto: FotoBukti, nomor: Int, aktif: Boolean, onHapus: (String) -> Unit) {
    val konteks = LocalContext.current
    val gambar by produceState<ImageBitmap?>(null, foto.uri) {
        value = withContext(Dispatchers.IO) { bacaMini(konteks, foto.uri.toUri()) }
    }
    Box(
        Modifier
            .size(UKURAN_MINI)
            .clip(RoundedCornerShape(TokenDad.Sudut.kecil))
            .background(MaterialTheme.colorScheme.surfaceContainerHigh)
    ) {
        val g = gambar
        if (g != null) {
            Image(g, contentDescription = null, contentScale = ContentScale.Crop, modifier = Modifier.size(UKURAN_MINI))
        } else {
            Text(
                stringResource(R.string.bayar_foto_ke, nomor),
                style = MaterialTheme.typography.labelSmall,
                modifier = Modifier.align(Alignment.Center)
            )
        }
        if (aktif) {
            TombolIkon(
                ikon = painterResource(RDesain.drawable.dad_ikon_tutup),
                label = stringResource(R.string.bayar_foto_hapus, nomor),
                onKlik = { onHapus(foto.uri) },
                modifier = Modifier.align(Alignment.TopEnd)
            )
        }
    }
}

private fun bacaMini(konteks: Context, uri: Uri): ImageBitmap? = try {
    val resolver = konteks.contentResolver
    val ukuran = BitmapFactory.Options().apply { inJustDecodeBounds = true }
    resolver.openInputStream(uri)?.use { BitmapFactory.decodeStream(it, null, ukuran) }
    var skala = 1
    while (maxOf(ukuran.outWidth, ukuran.outHeight) / (skala * 2) >= SISI_MINI_PX) skala *= 2
    resolver.openInputStream(uri)?.use {
        BitmapFactory.decodeStream(it, null, BitmapFactory.Options().apply { inSampleSize = skala })
    }?.asImageBitmap()
} catch (_: IOException) {
    null
} catch (_: SecurityException) {
    null
}

private fun buatBerkasKamera(konteks: Context): Uri? = try {
    val folder = File(konteks.cacheDir, "foto-bukti").apply { mkdirs() }
    val berkas = File(folder, "kamera-${UUID.randomUUID()}.jpg")
    FileProvider.getUriForFile(konteks, "${konteks.packageName}.bukti", berkas)
} catch (_: IllegalArgumentException) {
    null
}

private const val TIPE_GAMBAR = "image/*"
private const val TIPE_JPEG = "image/jpeg"

/**
 * Kolom tanggal yang membuka pemilih tanggal. Tanggal setelah [hariIni] tidak bisa dipilih: pembayaran dan transfer
 * dicatat setelah terjadi.
 */
@OptIn(ExperimentalMaterial3Api::class)
@Composable
internal fun KolomTanggal(
    label: String,
    tanggal: LocalDate,
    hariIni: LocalDate,
    onPilih: (LocalDate) -> Unit,
    pesanGalat: String?,
    aktif: Boolean = true
) {
    var terbuka by rememberSaveable { mutableStateOf(false) }
    Column(verticalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j1)) {
        Text(label, style = MaterialTheme.typography.labelLarge)
        TombolKedua(
            teks = tanggalBayar(tanggal),
            onKlik = { terbuka = true },
            modifier = Modifier.fillMaxWidth(),
            aktif = aktif
        )
        if (pesanGalat != null) {
            Text(pesanGalat, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.error)
        }
    }
    if (!terbuka) return
    val batas = hariIni.atStartOfDay().toInstant(ZoneOffset.UTC).toEpochMilli()
    val status = rememberDatePickerState(
        initialSelectedDateMillis = tanggal.atStartOfDay().toInstant(ZoneOffset.UTC).toEpochMilli(),
        selectableDates = object : SelectableDates {
            override fun isSelectableDate(utcTimeMillis: Long) = utcTimeMillis <= batas

            override fun isSelectableYear(year: Int) = year <= hariIni.year
        }
    )
    DatePickerDialog(
        onDismissRequest = { terbuka = false },
        confirmButton = {
            TombolTeks(
                teks = stringResource(R.string.bayar_pilih),
                onKlik = {
                    status.selectedDateMillis?.let { ms ->
                        onPilih(Instant.ofEpochMilli(ms).atZone(ZoneOffset.UTC).toLocalDate())
                    }
                    terbuka = false
                }
            )
        },
        dismissButton = {
            TombolTeks(
                teks = stringResource(R.string.bayar_batal),
                onKlik = { terbuka = false }
            )
        }
    ) { DatePicker(state = status) }
}
