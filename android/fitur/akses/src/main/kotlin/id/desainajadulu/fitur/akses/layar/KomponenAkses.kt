package id.desainajadulu.fitur.akses.layar

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ColumnScope
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.safeDrawingPadding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.text.input.InputTransformation
import androidx.compose.foundation.text.input.TextFieldBuffer
import androidx.compose.foundation.text.input.TextFieldState
import androidx.compose.foundation.text.input.TextObfuscationMode
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedSecureTextField
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.luminance
import androidx.compose.ui.graphics.painter.Painter
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.LiveRegionMode
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.hideFromAccessibility
import androidx.compose.ui.semantics.liveRegion
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import id.desainajadulu.core.data.KodeGalatKlien
import id.desainajadulu.core.desain.TokenDad
import id.desainajadulu.fitur.akses.KodeAkses
import id.desainajadulu.fitur.akses.PengelolaAkses
import id.desainajadulu.fitur.akses.PesanAkses
import id.desainajadulu.fitur.akses.R
import id.desainajadulu.fitur.akses.keamanan.HashPin

/** Lebar maksimal isi layar akses agar tetap nyaman dibaca di tablet. */
private val LEBAR_MAKSIMAL = 480.dp
private val UKURAN_IKON_KEPALA = 56.dp
internal val UKURAN_IKON_DALAM = 28.dp

/** Lebar layar mulai tablet; di atas batas ini formulir diletakkan di kartu. */
private val BATAS_LAYAR_LEBAR = 600.dp
private const val BATAS_LUMINANS_GELAP = 0.5f

/** Penanda uji untuk kartu formulir yang hanya muncul di layar lebar (tablet). */
internal const val TAG_KARTU_AKSES = "kartu_akses"

/**
 * Kerangka bersama layar akses, berpatokan pada Now in Android dan compose-samples (keputusan I9):
 * [kepala] (ikon atau avatar), judul, keterangan, lalu [isi]; nama usaha di kaki layar. Isi diletakkan di tengah
 * tinggi layar agar tidak menempel di atas. Formulir rata kiri; layar kunci memakai [rataTengah].
 * Di layar lebar (tablet) isinya berada di kartu putih bergaris tipis di atas latar abu muda.
 */
@Composable
internal fun KerangkaLayarAkses(
    judul: String,
    keterangan: String,
    kepala: @Composable () -> Unit = { IkonKepalaAkses(painterResource(R.drawable.akses_ikon_kunci)) },
    rataTengah: Boolean = false,
    isi: @Composable ColumnScope.() -> Unit
) {
    BoxWithConstraints(Modifier.fillMaxSize()) {
        val layarLebar = maxWidth >= BATAS_LAYAR_LEBAR
        val warna = MaterialTheme.colorScheme
        // Mode gelap: kartu lebih terang dari latar; mode terang: kartu putih di atas abu muda.
        val gelap = warna.background.luminance() < BATAS_LUMINANS_GELAP
        val latar = if (layarLebar && !gelap) warna.surfaceContainer else warna.background
        Surface(Modifier.fillMaxSize(), color = latar) {
            BoxWithConstraints(Modifier.fillMaxSize().safeDrawingPadding()) {
                Column(
                    modifier =
                    Modifier
                        .verticalScroll(rememberScrollState())
                        .heightIn(min = maxHeight)
                        .fillMaxWidth()
                        .padding(horizontal = TokenDad.Jarak.j5),
                    // Tiga anak (pengganjal, isi, kaki) dengan jarak sama: isi berada di tengah sisa tinggi.
                    verticalArrangement = Arrangement.SpaceBetween,
                    horizontalAlignment = Alignment.CenterHorizontally
                ) {
                    Spacer(Modifier.height(TokenDad.Jarak.j5))
                    val lebar = Modifier.widthIn(max = LEBAR_MAKSIMAL).fillMaxWidth()
                    if (layarLebar) {
                        Surface(
                            modifier = lebar.padding(vertical = TokenDad.Jarak.j5).testTag(TAG_KARTU_AKSES),
                            shape = RoundedCornerShape(TokenDad.Sudut.besar),
                            color = if (gelap) warna.surfaceContainer else warna.surface,
                            border = BorderStroke(1.dp, warna.outlineVariant)
                        ) {
                            IsiKerangka(judul, keterangan, kepala, rataTengah, Modifier.padding(TokenDad.Jarak.j6), isi)
                        }
                    } else {
                        IsiKerangka(
                            judul,
                            keterangan,
                            kepala,
                            rataTengah,
                            lebar.padding(vertical = TokenDad.Jarak.j5),
                            isi
                        )
                    }
                    KakiMerek(Modifier.padding(vertical = TokenDad.Jarak.j5))
                }
            }
        }
    }
}

@Composable
private fun IsiKerangka(
    judul: String,
    keterangan: String,
    kepala: @Composable () -> Unit,
    rataTengah: Boolean,
    modifier: Modifier,
    isi: @Composable ColumnScope.() -> Unit
) {
    val rata = if (rataTengah) Alignment.CenterHorizontally else Alignment.Start
    val rataTeks = if (rataTengah) TextAlign.Center else TextAlign.Start
    Column(
        modifier = modifier,
        verticalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j4),
        horizontalAlignment = rata
    ) {
        Box(Modifier.padding(bottom = TokenDad.Jarak.j2)) { kepala() }
        Column(verticalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j2), horizontalAlignment = rata) {
            Text(
                text = judul,
                modifier = Modifier.semantics { heading() },
                style = MaterialTheme.typography.headlineSmall,
                color = MaterialTheme.colorScheme.onSurface,
                textAlign = rataTeks
            )
            Text(
                text = keterangan,
                style = MaterialTheme.typography.bodyLarge,
                color = MaterialTheme.colorScheme.onSurfaceVariant,
                textAlign = rataTeks
            )
        }
        Spacer(Modifier.height(TokenDad.Jarak.j1))
        isi()
    }
}

/** Ikon kepala layar formulir: ikon di petak bersudut warna wadah utama (pola M3 dan Now in Android). */
@Composable
internal fun IkonKepalaAkses(ikon: Painter) {
    Surface(
        modifier = Modifier.size(UKURAN_IKON_KEPALA),
        shape = RoundedCornerShape(TokenDad.Sudut.besar),
        color = MaterialTheme.colorScheme.primaryContainer,
        contentColor = MaterialTheme.colorScheme.onPrimaryContainer
    ) {
        Box(contentAlignment = Alignment.Center) {
            Icon(ikon, contentDescription = null, modifier = Modifier.size(UKURAN_IKON_DALAM))
        }
    }
}

/** Nama usaha dan tagline di kaki layar akses, sebagai penanda merek sampai logo transparan tersedia (H2). */
@Composable
private fun KakiMerek(modifier: Modifier = Modifier) {
    Column(modifier = modifier, horizontalAlignment = Alignment.CenterHorizontally) {
        Text(
            text = stringResource(R.string.akses_nama_usaha),
            style = MaterialTheme.typography.labelLarge,
            color = MaterialTheme.colorScheme.onSurface
        )
        Text(
            text = stringResource(R.string.akses_tagline_usaha),
            style = MaterialTheme.typography.labelMedium,
            color = MaterialTheme.colorScheme.onSurfaceVariant
        )
    }
}

/** Kotak pesan penting di atas formulir, misalnya alasan pengguna dikeluarkan. Dibacakan pembaca layar. */
@Composable
internal fun KotakPesan(teks: String, modifier: Modifier = Modifier) {
    Surface(
        modifier = modifier.fillMaxWidth().semantics { liveRegion = LiveRegionMode.Polite },
        color = MaterialTheme.colorScheme.errorContainer,
        contentColor = MaterialTheme.colorScheme.onErrorContainer,
        shape = RoundedCornerShape(TokenDad.Sudut.sedang)
    ) {
        Text(teks, modifier = Modifier.padding(TokenDad.Jarak.j4), style = MaterialTheme.typography.bodyMedium)
    }
}

/** Teks galat di bawah formulir. Dibacakan pembaca layar saat muncul. */
@Composable
internal fun TeksGalat(teks: String, modifier: Modifier = Modifier, rataTengah: Boolean = false) {
    Text(
        text = teks,
        modifier = modifier.fillMaxWidth().semantics { liveRegion = LiveRegionMode.Polite },
        style = MaterialTheme.typography.bodyMedium,
        color = MaterialTheme.colorScheme.error,
        textAlign = if (rataTengah) TextAlign.Center else TextAlign.Start
    )
}

/** Teks untuk satu [PesanAkses]: pesan server bila ada, selain itu teks aplikasi sesuai kode. */
@Composable
internal fun teksPesan(pesan: PesanAkses): String = pesan.pesan ?: when (pesan.kode) {
    KodeGalatKlien.JARINGAN_GAGAL -> stringResource(R.string.akses_galat_jaringan)
    KodeGalatKlien.RESPONS_TIDAK_DIKENALI -> stringResource(R.string.akses_galat_respons)
    KodeAkses.PIN_TERLALU_SERING_SALAH ->
        stringResource(R.string.akses_galat_pin_terlalu_sering, PengelolaAkses.BATAS_GAGAL_PIN)
    KodeAkses.SESI_RUSAK -> stringResource(R.string.akses_galat_sesi_rusak)
    else -> stringResource(R.string.akses_galat_umum)
}

/**
 * Kolom kata sandi: isi disamarkan, label di atas seperti `KolomTeks`, dan pesan galat di bawah.
 * Keadaan relevan: Normal, Fokus, Nonaktif (saat memproses), Galat, Kosong.
 */
@Composable
internal fun KolomSandi(
    status: TextFieldState,
    label: String,
    pesanGalat: String?,
    aktif: Boolean,
    modifier: Modifier = Modifier
) {
    var tampil by rememberSaveable { mutableStateOf(false) }
    Column(modifier.fillMaxWidth()) {
        Text(
            text = label,
            style = MaterialTheme.typography.labelMedium,
            modifier = Modifier.padding(bottom = TokenDad.Jarak.j1).semantics { hideFromAccessibility() }
        )
        OutlinedSecureTextField(
            state = status,
            modifier =
            Modifier
                .fillMaxWidth()
                .heightIn(min = TokenDad.Jarak.areaSentuhMinimal)
                .semantics { contentDescription = label },
            enabled = aktif,
            textObfuscationMode = if (tampil) TextObfuscationMode.Visible else TextObfuscationMode.RevealLastTyped,
            leadingIcon = { Icon(painterResource(R.drawable.akses_ikon_kunci), contentDescription = null) },
            trailingIcon = { TombolLihatSandi(tampil, aktif) { tampil = !tampil } },
            supportingText = pesanGalat?.let { { Text(it) } },
            isError = pesanGalat != null,
            keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Password, imeAction = ImeAction.Done),
            shape = RoundedCornerShape(TokenDad.Sudut.kecil)
        )
    }
}

/** Tombol mata di kolom kata sandi: menampilkan atau menyembunyikan isi kolom. */
@Composable
private fun TombolLihatSandi(tampil: Boolean, aktif: Boolean, onKlik: () -> Unit) {
    IconButton(onClick = onKlik, enabled = aktif) {
        Icon(
            painter = painterResource(if (tampil) R.drawable.akses_ikon_sembunyi else R.drawable.akses_ikon_lihat),
            contentDescription =
            stringResource(if (tampil) R.string.akses_sembunyikan_sandi else R.string.akses_tampilkan_sandi)
        )
    }
}

/** Saringan kolom kode verifikasi: hanya angka, paling banyak 6. */
internal object SaringanKode : InputTransformation {
    override val keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.NumberPassword)

    override fun TextFieldBuffer.transformInput() {
        val teks = asCharSequence()
        if (teks.length > HashPin.PANJANG_PIN || !teks.all { it in '0'..'9' }) revertAllChanges()
    }
}
