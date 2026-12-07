package id.desainajadulu.core.desain.komponen

import android.content.ActivityNotFoundException
import android.content.res.Configuration
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.layout.size
import androidx.compose.material3.ExtendedFloatingActionButton
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.remember
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.painter.Painter
import androidx.compose.ui.platform.LocalUriHandler
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.tooling.preview.Preview
import androidx.compose.ui.unit.dp
import id.desainajadulu.core.desain.R
import id.desainajadulu.core.desain.TokenDad

private val UKURAN_IKON = 24.dp

/**
 * Tombol ikon tanpa tulisan. [label] wajib diisi dan dibacakan pembaca layar.
 * Keadaan relevan: Normal, Ditekan, Fokus, Nonaktif, Memuat.
 */
@Composable
fun TombolIkon(
    ikon: Painter,
    label: String,
    onKlik: () -> Unit,
    modifier: Modifier = Modifier,
    aktif: Boolean = true,
    memuat: Boolean = false,
    sumberInteraksi: MutableInteractionSource? = null
) {
    val sumber = sumberInteraksi ?: remember { MutableInteractionSource() }
    val keadaan = tentukanKeadaan(sumber, aktif, memuat = memuat)
    IconButton(
        onClick = { if (!memuat) onKlik() },
        modifier =
        modifier
            .size(TokenDad.Jarak.areaSentuhMinimal)
            .efekInteraksi(sumber, keadaan, TokenDad.Jarak.areaSentuhMinimal / 2)
            .semantics { contentDescription = label },
        enabled = aktif,
        interactionSource = sumber
    ) {
        if (memuat) IndikatorMemuat(UKURAN_IKON) else Icon(ikon, contentDescription = null)
    }
}

/**
 * Tombol aksi mengambang (FAB) untuk aksi utama layar, misalnya "Pesanan baru".
 * Keadaan relevan: Normal, Ditekan, Fokus, Memuat. FAB tidak pernah nonaktif; sembunyikan bila aksinya tidak boleh.
 */
@Composable
fun TombolAksiMengambang(
    teks: String,
    ikon: Painter,
    onKlik: () -> Unit,
    modifier: Modifier = Modifier,
    memuat: Boolean = false,
    sumberInteraksi: MutableInteractionSource? = null
) {
    val sumber = sumberInteraksi ?: remember { MutableInteractionSource() }
    val keadaan = tentukanKeadaan(sumber, aktif = true, memuat = memuat)
    ExtendedFloatingActionButton(
        text = { Text(teks) },
        icon = { if (memuat) IndikatorMemuat(UKURAN_IKON) else Icon(ikon, contentDescription = null) },
        onClick = { if (!memuat) onKlik() },
        modifier = modifier.efekInteraksi(sumber, keadaan, TokenDad.Sudut.besar),
        interactionSource = sumber
    )
}

/**
 * Tombol WhatsApp satu ketuk: membuka WhatsApp ke [nomor] dengan [pesan] siap kirim.
 * Nonaktif dengan alasan bila nomor bukan nomor HP Indonesia. [onGagalMembuka] dipanggil bila HP tidak punya
 * aplikasi yang bisa membuka tautan, agar pemanggil bisa menampilkan pesan galat.
 */
@Composable
fun TombolWhatsApp(
    nomor: String,
    pesan: String,
    onGagalMembuka: () -> Unit,
    modifier: Modifier = Modifier,
    teks: String = stringResource(R.string.dad_whatsapp_kirim),
    aktif: Boolean = true,
    alasanNonaktif: String? = null,
    sumberInteraksi: MutableInteractionSource? = null
) {
    val tautan = remember(nomor, pesan) { TautanWhatsApp.buat(nomor, pesan) }
    val pembuka = LocalUriHandler.current
    TombolDasar(
        jenis = JenisTombol.KEDUA,
        teks = teks,
        onKlik = {
            try {
                tautan?.let(pembuka::openUri)
            } catch (_: ActivityNotFoundException) {
                onGagalMembuka()
            }
        },
        modifier = modifier,
        aktif = aktif && tautan != null,
        alasanNonaktif = if (tautan ==
            null
        ) {
            stringResource(R.string.dad_whatsapp_nomor_tidak_valid)
        } else {
            alasanNonaktif
        },
        sumberInteraksi = sumberInteraksi,
        ikon = painterResource(R.drawable.dad_ikon_pesan)
    )
}

@Preview(name = "Tombol ikon, FAB, WhatsApp - terang", showBackground = true)
@Preview(name = "Tombol ikon, FAB, WhatsApp - gelap", showBackground = true, uiMode = Configuration.UI_MODE_NIGHT_YES)
@Composable
private fun PratinjauTombolKhusus() {
    LatarPratinjau {
        val tutup = painterResource(R.drawable.dad_ikon_tutup)
        KeadaanPratinjau(KeadaanKomponen.NORMAL) { TombolIkon(tutup, "Tutup", {}) }
        KeadaanPratinjau(KeadaanKomponen.DITEKAN) {
            TombolIkon(tutup, "Tutup", {}, sumberInteraksi = interaksiDitekanPratinjau())
        }
        KeadaanPratinjau(KeadaanKomponen.FOKUS) {
            TombolIkon(tutup, "Tutup", {}, sumberInteraksi = interaksiFokusPratinjau())
        }
        KeadaanPratinjau(KeadaanKomponen.NONAKTIF) { TombolIkon(tutup, "Tutup", {}, aktif = false) }
        KeadaanPratinjau(KeadaanKomponen.MEMUAT) { TombolIkon(tutup, "Tutup", {}, memuat = true) }
        val tambah = painterResource(R.drawable.dad_ikon_tambah)
        KeadaanPratinjau(KeadaanKomponen.NORMAL) { TombolAksiMengambang("Pesanan baru", tambah, {}) }
        KeadaanPratinjau(KeadaanKomponen.MEMUAT) { TombolAksiMengambang("Pesanan baru", tambah, {}, memuat = true) }
        KeadaanPratinjau(KeadaanKomponen.NORMAL) { TombolWhatsApp("081234567890", "Halo Kak", {}) }
        KeadaanPratinjau(KeadaanKomponen.NONAKTIF) { TombolWhatsApp("12", "Halo Kak", {}) }
    }
}
