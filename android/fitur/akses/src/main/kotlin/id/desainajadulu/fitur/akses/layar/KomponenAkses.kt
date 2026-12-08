package id.desainajadulu.fitur.akses.layar

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ColumnScope
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.safeDrawingPadding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.text.input.InputTransformation
import androidx.compose.foundation.text.input.TextFieldBuffer
import androidx.compose.foundation.text.input.TextFieldState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedSecureTextField
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.luminance
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.LiveRegionMode
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.hideFromAccessibility
import androidx.compose.ui.semantics.liveRegion
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.input.KeyboardType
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
private val UKURAN_TOMBOL_ANGKA = 72.dp
private val UKURAN_TITIK_PIN = 14.dp

/** Lebar layar mulai tablet; di atas batas ini formulir diletakkan di kartu. */
private val BATAS_LAYAR_LEBAR = 600.dp
private const val BATAS_LUMINANS_GELAP = 0.5f

/** Penanda uji untuk kartu formulir yang hanya muncul di layar lebar (tablet). */
internal const val TAG_KARTU_AKSES = "kartu_akses"

/**
 * Kerangka bersama layar akses (keputusan I9): nama usaha, judul, dan keterangan rata kiri di atas latar netral.
 * Di layar lebar (tablet) isinya berada di kartu putih bergaris tipis di atas latar abu muda.
 */
@Composable
internal fun KerangkaLayarAkses(judul: String, keterangan: String, isi: @Composable ColumnScope.() -> Unit) {
    BoxWithConstraints(Modifier.fillMaxSize()) {
        val layarLebar = maxWidth >= BATAS_LAYAR_LEBAR
        val warna = MaterialTheme.colorScheme
        // Mode gelap: kartu lebih terang dari latar; mode terang: kartu putih di atas abu muda.
        val gelap = warna.background.luminance() < BATAS_LUMINANS_GELAP
        val latar = if (layarLebar && !gelap) warna.surfaceContainer else warna.background
        Surface(Modifier.fillMaxSize(), color = latar) {
            Box(Modifier.fillMaxSize().verticalScroll(rememberScrollState()), contentAlignment = Alignment.TopCenter) {
                val lebar = Modifier.safeDrawingPadding().widthIn(max = LEBAR_MAKSIMAL).fillMaxWidth()
                if (layarLebar) {
                    Surface(
                        modifier = lebar.padding(vertical = TokenDad.Jarak.j7).testTag(TAG_KARTU_AKSES),
                        shape = RoundedCornerShape(TokenDad.Sudut.besar),
                        color = if (gelap) warna.surfaceContainer else warna.surface,
                        border = BorderStroke(1.dp, warna.outlineVariant)
                    ) {
                        IsiKerangka(judul, keterangan, Modifier.padding(TokenDad.Jarak.j6), isi)
                    }
                } else {
                    val jarak = Modifier.padding(horizontal = TokenDad.Jarak.j5, vertical = TokenDad.Jarak.j6)
                    IsiKerangka(judul, keterangan, lebar.then(jarak), isi)
                }
            }
        }
    }
}

@Composable
private fun IsiKerangka(
    judul: String,
    keterangan: String,
    modifier: Modifier,
    isi: @Composable ColumnScope.() -> Unit
) {
    Column(modifier = modifier, verticalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j4)) {
        Text(
            text = stringResource(R.string.akses_nama_usaha),
            modifier = Modifier.padding(bottom = TokenDad.Jarak.j5),
            style = MaterialTheme.typography.labelLarge,
            color = MaterialTheme.colorScheme.onSurface
        )
        Column(verticalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j2)) {
            Text(
                text = judul,
                modifier = Modifier.semantics { heading() },
                style = MaterialTheme.typography.headlineSmall,
                color = MaterialTheme.colorScheme.onSurface
            )
            Text(
                text = keterangan,
                style = MaterialTheme.typography.bodyLarge,
                color = MaterialTheme.colorScheme.onSurfaceVariant
            )
        }
        isi()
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
internal fun TeksGalat(teks: String, modifier: Modifier = Modifier) {
    Text(
        text = teks,
        modifier = modifier.fillMaxWidth().semantics { liveRegion = LiveRegionMode.Polite },
        style = MaterialTheme.typography.bodyMedium,
        color = MaterialTheme.colorScheme.error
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
            supportingText = pesanGalat?.let { { Text(it) } },
            isError = pesanGalat != null,
            keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Password, imeAction = ImeAction.Done),
            shape = RoundedCornerShape(TokenDad.Sudut.kecil)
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

/**
 * Papan PIN: enam titik penanda dan tombol angka besar (area sentuh 72 dp). Setiap tekanan mengirim isi PIN
 * baru lewat [onUbah]; pemanggil yang memutuskan apa yang terjadi saat enam angka terisi.
 */
@Composable
internal fun PapanPin(pin: String, onUbah: (String) -> Unit, aktif: Boolean, modifier: Modifier = Modifier) {
    val tambah: (String) -> Unit = { angka -> if (pin.length < HashPin.PANJANG_PIN) onUbah(pin + angka) }
    Column(
        modifier = modifier.fillMaxWidth(),
        horizontalAlignment = Alignment.CenterHorizontally,
        verticalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j3)
    ) {
        PenandaPin(pin.length, Modifier.padding(bottom = TokenDad.Jarak.j4))
        listOf(listOf("1", "2", "3"), listOf("4", "5", "6"), listOf("7", "8", "9")).forEach { baris ->
            Row(horizontalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j5)) {
                baris.forEach { angka -> TombolAngka(angka, aktif) { tambah(angka) } }
            }
        }
        Row(horizontalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j5)) {
            Box(Modifier.size(UKURAN_TOMBOL_ANGKA))
            TombolAngka("0", aktif) { tambah("0") }
            TombolHapusAngka(aktif && pin.isNotEmpty()) { onUbah(pin.dropLast(1)) }
        }
    }
}

@Composable
private fun PenandaPin(terisi: Int, modifier: Modifier = Modifier) {
    val label = stringResource(R.string.akses_pin_terisi, terisi)
    Row(
        modifier = modifier.clearAndSetSemantics { contentDescription = label },
        horizontalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j3)
    ) {
        repeat(HashPin.PANJANG_PIN) { i ->
            val warna = MaterialTheme.colorScheme.onSurface
            val titik = Modifier.size(UKURAN_TITIK_PIN).border(2.dp, warna, CircleShape)
            Box(if (i < terisi) titik.background(warna, CircleShape) else titik)
        }
    }
}

@Composable
private fun TombolAngka(angka: String, aktif: Boolean, onKlik: () -> Unit) {
    Surface(
        onClick = onKlik,
        enabled = aktif,
        modifier = Modifier.size(UKURAN_TOMBOL_ANGKA),
        shape = CircleShape,
        color = MaterialTheme.colorScheme.surfaceContainer
    ) {
        Box(contentAlignment = Alignment.Center) {
            Text(angka, style = MaterialTheme.typography.headlineSmall, color = MaterialTheme.colorScheme.onSurface)
        }
    }
}

@Composable
private fun TombolHapusAngka(aktif: Boolean, onKlik: () -> Unit) {
    Surface(
        onClick = onKlik,
        enabled = aktif,
        modifier = Modifier.size(UKURAN_TOMBOL_ANGKA),
        shape = CircleShape,
        color = MaterialTheme.colorScheme.background
    ) {
        Box(contentAlignment = Alignment.Center) {
            Icon(
                painter = painterResource(R.drawable.akses_ikon_hapus_angka),
                contentDescription = stringResource(R.string.akses_hapus_angka)
            )
        }
    }
}
