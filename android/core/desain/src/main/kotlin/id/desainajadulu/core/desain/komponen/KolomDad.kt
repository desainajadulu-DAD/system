package id.desainajadulu.core.desain.komponen

import android.content.res.Configuration
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.text.input.InputTransformation
import androidx.compose.foundation.text.input.OutputTransformation
import androidx.compose.foundation.text.input.TextFieldLineLimits
import androidx.compose.foundation.text.input.TextFieldState
import androidx.compose.foundation.text.input.rememberTextFieldState
import androidx.compose.foundation.text.input.setTextAndPlaceCursorAtEnd
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberUpdatedState
import androidx.compose.runtime.snapshotFlow
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.painter.Painter
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.hideFromAccessibility
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.tooling.preview.Preview
import androidx.compose.ui.unit.dp
import id.desainajadulu.core.desain.R
import id.desainajadulu.core.desain.TokenDad
import id.desainajadulu.core.desain.WarnaStatusDad

// Keadaan relevan untuk kolom isian: Normal, Fokus, Nonaktif (dengan alasan), Memuat, Galat, Kosong, Berhasil.
// Ditekan tidak relevan: menekan kolom langsung memberi fokus.

private val UKURAN_PENANDA = 20.dp

/**
 * Kolom teks dengan label di atas, petunjuk saat kosong, dan pesan galat di bawah.
 * Isi kolom disimpan di [status] (buat dengan `rememberTextFieldState()` atau di ViewModel).
 * [label] juga menjadi label pembaca layar. Saat [memuat], kolom hanya bisa dibaca.
 */
@Composable
fun KolomTeks(
    status: TextFieldState,
    label: String,
    modifier: Modifier = Modifier,
    petunjuk: String? = null,
    pesanGalat: String? = null,
    aktif: Boolean = true,
    alasanNonaktif: String? = null,
    memuat: Boolean = false,
    berhasil: Boolean = false,
    awalan: String? = null,
    opsiKeyboard: KeyboardOptions = KeyboardOptions.Default,
    saringanMasukan: InputTransformation? = null,
    tampilan: OutputTransformation? = null,
    satuBaris: Boolean = true,
    ikonDepan: Painter? = null,
    sumberInteraksi: MutableInteractionSource? = null
) {
    val sumber = sumberInteraksi ?: remember { MutableInteractionSource() }
    val keadaan =
        tentukanKeadaan(
            sumber,
            aktif,
            memuat = memuat,
            galat = pesanGalat != null,
            berhasil = berhasil,
            kosong = status.text.isEmpty()
        )
    val pesanBawah = pesanGalat ?: alasanNonaktif.takeIf { !aktif }

    Column(modifier = modifier) {
        Text(
            text = label,
            style = MaterialTheme.typography.labelMedium,
            color = MaterialTheme.colorScheme.onSurface,
            // Label sudah dibacakan lewat kolomnya; jangan dibacakan dua kali.
            modifier = Modifier.padding(bottom = TokenDad.Jarak.j1).semantics { hideFromAccessibility() }
        )
        OutlinedTextField(
            state = status,
            modifier =
            Modifier
                .fillMaxWidth()
                .heightIn(min = TokenDad.Jarak.areaSentuhMinimal)
                .semantics {
                    contentDescription = label
                    keadaanKomponen = keadaan
                },
            enabled = aktif,
            readOnly = memuat,
            placeholder = petunjuk?.let { { Text(it) } },
            // Ikon depan hanya hiasan; arti kolom sudah dibacakan dari labelnya.
            leadingIcon = ikonDepan?.let { { Icon(it, contentDescription = null) } },
            trailingIcon =
            when {
                memuat -> {
                    { IndikatorMemuat(UKURAN_PENANDA) }
                }
                berhasil -> {
                    { TandaCentang(Modifier.size(UKURAN_PENANDA), WarnaStatusDad.selesai.teks) }
                }
                else -> null
            },
            prefix = awalan?.let { { Text(it) } },
            supportingText = pesanBawah?.let { { Text(it) } },
            isError = pesanGalat != null,
            inputTransformation = saringanMasukan,
            outputTransformation = tampilan,
            keyboardOptions = opsiKeyboard,
            lineLimits = if (satuBaris) TextFieldLineLimits.SingleLine else TextFieldLineLimits.Default,
            shape = RoundedCornerShape(TokenDad.Sudut.kecil),
            interactionSource = sumber
        )
    }
}

/**
 * Kolom rupiah: hanya bilangan bulat, pemisah ribuan otomatis, nilai disimpan sebagai `Long` (`null` bila kosong).
 * Ketikan yang bukan bilangan bulat (misalnya koma pecahan) dibatalkan sehingga isi lama tetap.
 * Tempelan berformat seperti `Rp 1.250.000` dibaca angkanya.
 */
@Composable
fun KolomRupiah(
    nilai: Long?,
    onNilaiBerubah: (Long?) -> Unit,
    label: String,
    modifier: Modifier = Modifier,
    petunjuk: String? = null,
    pesanGalat: String? = null,
    aktif: Boolean = true,
    alasanNonaktif: String? = null,
    memuat: Boolean = false,
    berhasil: Boolean = false,
    sumberInteraksi: MutableInteractionSource? = null
) {
    val status = rememberTextFieldState(nilai?.toString().orEmpty())
    val nilaiTerbaru by rememberUpdatedState(nilai)
    val laporkan by rememberUpdatedState(onNilaiBerubah)

    // Ketikan pengguna -> nilai Long. Saringan menjamin isi kolom selalu angka saja.
    LaunchedEffect(status) {
        snapshotFlow { status.text.toString() }.collect { teks ->
            val baru = teks.toLongOrNull()
            if (baru != nilaiTerbaru) laporkan(baru)
        }
    }
    // Nilai dari luar (misalnya data dimuat ulang) -> isi kolom.
    LaunchedEffect(nilai) {
        if (status.text.toString().toLongOrNull() != nilai) {
            status.setTextAndPlaceCursorAtEnd(nilai?.toString().orEmpty())
        }
    }

    KolomTeks(
        status = status,
        label = label,
        modifier = modifier,
        petunjuk = petunjuk,
        pesanGalat = pesanGalat,
        aktif = aktif,
        alasanNonaktif = alasanNonaktif,
        memuat = memuat,
        berhasil = berhasil,
        awalan = stringResource(R.string.dad_rupiah_awalan),
        saringanMasukan = SaringanRupiah,
        tampilan = TampilanRibuan,
        sumberInteraksi = sumberInteraksi
    )
}

@Preview(name = "Kolom - terang", showBackground = true)
@Preview(name = "Kolom - gelap", showBackground = true, uiMode = Configuration.UI_MODE_NIGHT_YES)
@Composable
private fun PratinjauKolom() {
    LatarPratinjau {
        KeadaanPratinjau(KeadaanKomponen.KOSONG) {
            KolomTeks(rememberTextFieldState(), label = "Nama pelanggan", petunjuk = "Contoh: Budi")
        }
        KeadaanPratinjau(KeadaanKomponen.NORMAL) { KolomTeks(rememberTextFieldState("Budi"), label = "Nama pelanggan") }
        KeadaanPratinjau(KeadaanKomponen.FOKUS) {
            KolomTeks(
                rememberTextFieldState("Budi"),
                label = "Nama pelanggan",
                sumberInteraksi = interaksiFokusPratinjau()
            )
        }
        KeadaanPratinjau(KeadaanKomponen.NONAKTIF) {
            KolomTeks(
                rememberTextFieldState("Budi"),
                label = "Nama pelanggan",
                aktif = false,
                alasanNonaktif = "Pesanan sudah dikunci"
            )
        }
        KeadaanPratinjau(KeadaanKomponen.MEMUAT) {
            KolomTeks(rememberTextFieldState("Budi"), label = "Nama pelanggan", memuat = true)
        }
        KeadaanPratinjau(KeadaanKomponen.GALAT) {
            KolomTeks(rememberTextFieldState(), label = "Nama pelanggan", pesanGalat = "Nama wajib diisi")
        }
        KeadaanPratinjau(KeadaanKomponen.BERHASIL) {
            KolomTeks(rememberTextFieldState("Budi"), label = "Nama pelanggan", berhasil = true)
        }
    }
}

@Preview(name = "Kolom rupiah - terang", showBackground = true)
@Preview(name = "Kolom rupiah - gelap", showBackground = true, uiMode = Configuration.UI_MODE_NIGHT_YES)
@Composable
private fun PratinjauKolomRupiah() {
    LatarPratinjau {
        KeadaanPratinjau(KeadaanKomponen.KOSONG) { KolomRupiah(null, {}, label = "Harga", petunjuk = "0") }
        KeadaanPratinjau(KeadaanKomponen.NORMAL) { KolomRupiah(1_250_000, {}, label = "Harga") }
        KeadaanPratinjau(KeadaanKomponen.FOKUS) {
            KolomRupiah(1_250_000, {}, label = "Harga", sumberInteraksi = interaksiFokusPratinjau())
        }
        KeadaanPratinjau(KeadaanKomponen.NONAKTIF) {
            KolomRupiah(1_250_000, {}, label = "Harga", aktif = false, alasanNonaktif = "Penawaran sudah terkirim")
        }
        KeadaanPratinjau(KeadaanKomponen.MEMUAT) { KolomRupiah(1_250_000, {}, label = "Harga", memuat = true) }
        KeadaanPratinjau(KeadaanKomponen.GALAT) {
            KolomRupiah(0, {}, label = "Harga", pesanGalat = "Harga harus lebih dari nol")
        }
        KeadaanPratinjau(KeadaanKomponen.BERHASIL) { KolomRupiah(1_250_000, {}, label = "Harga", berhasil = true) }
    }
}
