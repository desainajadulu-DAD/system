package id.desainajadulu.fitur.pascaproduksi.umum

import androidx.annotation.StringRes
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ColumnScope
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.text.input.rememberTextFieldState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.SegmentedButton
import androidx.compose.material3.SegmentedButtonDefaults
import androidx.compose.material3.SingleChoiceSegmentedButtonRow
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.snapshotFlow
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalUriHandler
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.LifecycleResumeEffect
import id.desainajadulu.core.desain.TokenDad
import id.desainajadulu.core.desain.WarnaStatus
import id.desainajadulu.core.desain.komponen.KartuDad
import id.desainajadulu.core.desain.komponen.KolomTeks
import id.desainajadulu.core.desain.komponen.TombolKedua
import id.desainajadulu.fitur.pascaproduksi.R

/** Lebar isi maksimal agar baris tidak terlalu panjang di tablet. */
internal val LEBAR_ISI_MAKS = 720.dp

/** Pesan satu tindakan untuk snackbar; dihapus layar setelah ditampilkan. */
sealed interface PesanPasca {
    data class Berhasil(@param:StringRes val teks: Int) : PesanPasca

    /** [pesan] dari server; `null` berarti galat di sisi aplikasi (misalnya jaringan). */
    data class Gagal(val pesan: String?, @param:StringRes val teks: Int = R.string.pas_galat_umum) : PesanPasca
}

/** Kerangka isi rincian: label DEMO, isi yang bisa digulir dengan lebar maksimal, dan bilah tombol bawah. */
@Composable
internal fun KerangkaIsi(
    demo: Boolean,
    tag: String,
    bawah: (@Composable ColumnScope.() -> Unit)? = null,
    isi: @Composable ColumnScope.() -> Unit
) {
    Column(Modifier.fillMaxSize()) {
        if (demo) LabelDemo()
        Column(
            Modifier.weight(1f).fillMaxWidth().verticalScroll(rememberScrollState()).testTag(tag),
            horizontalAlignment = Alignment.CenterHorizontally
        ) {
            Column(
                Modifier.widthIn(max = LEBAR_ISI_MAKS).fillMaxWidth().padding(TokenDad.Jarak.j4),
                verticalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j3),
                content = isi
            )
        }
        if (bawah != null) {
            Surface(tonalElevation = 2.dp, modifier = Modifier.fillMaxWidth()) {
                Column(
                    Modifier.fillMaxWidth().padding(TokenDad.Jarak.j4),
                    horizontalAlignment = Alignment.CenterHorizontally
                ) {
                    Column(
                        Modifier.widthIn(max = LEBAR_ISI_MAKS).fillMaxWidth(),
                        verticalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j2),
                        content = bawah
                    )
                }
            }
        }
    }
}

@Composable
internal fun LabelDemo(modifier: Modifier = Modifier) {
    Row(
        modifier = modifier.fillMaxWidth().padding(horizontal = TokenDad.Jarak.j4, vertical = TokenDad.Jarak.j1),
        horizontalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j2),
        verticalAlignment = Alignment.CenterVertically
    ) {
        Text(
            stringResource(R.string.pas_demo),
            style = MaterialTheme.typography.labelMedium,
            fontWeight = FontWeight.Bold,
            color = MaterialTheme.colorScheme.tertiary
        )
        Text(
            stringResource(R.string.pas_demo_keterangan),
            style = MaterialTheme.typography.bodySmall,
            color = MaterialTheme.colorScheme.onSurfaceVariant
        )
    }
}

/** Chip berwarna status; teksnya dibacakan pembaca layar apa adanya. */
@Composable
internal fun ChipWarna(teks: String, warna: WarnaStatus, modifier: Modifier = Modifier) {
    Surface(
        modifier = modifier,
        shape = RoundedCornerShape(TokenDad.Sudut.kecil),
        color = warna.latar,
        contentColor = warna.teks,
        border = BorderStroke(1.dp, warna.garis)
    ) {
        Text(
            teks,
            style = MaterialTheme.typography.labelMedium,
            modifier = Modifier.padding(horizontal = TokenDad.Jarak.j2, vertical = TokenDad.Jarak.j1)
        )
    }
}

@Composable
internal fun JudulBagian(teks: String, modifier: Modifier = Modifier) {
    Text(teks, style = MaterialTheme.typography.titleSmall, modifier = modifier.semantics { heading() })
}

@Composable
internal fun Keterangan(teks: String, modifier: Modifier = Modifier) {
    Text(
        teks,
        style = MaterialTheme.typography.bodySmall,
        color = MaterialTheme.colorScheme.onSurfaceVariant,
        modifier = modifier
    )
}

/** Memuat ulang saat layar kembali tampil (misalnya setelah kembali dari rincian), tidak pada tampil pertama. */
@Composable
internal fun MuatUlangSaatKembali(muat: () -> Unit) {
    val pertama = remember { mutableStateOf(true) }
    LifecycleResumeEffect(Unit) {
        if (pertama.value) pertama.value = false else muat()
        onPauseOrDispose {}
    }
}

@Composable
internal fun TampilkanPesan(pesan: PesanPasca?, onPesan: (String, Boolean) -> Unit, onTerbaca: () -> Unit) {
    val konteks = LocalContext.current
    LaunchedEffect(pesan) {
        when (pesan) {
            null -> Unit
            is PesanPasca.Berhasil -> onPesan(konteks.getString(pesan.teks), true)
            is PesanPasca.Gagal -> onPesan(pesan.pesan ?: konteks.getString(pesan.teks), false)
        }
        if (pesan != null) onTerbaca()
    }
}

/** [KolomTeks] yang isinya disimpan di ViewModel sebagai teks biasa; [nilai] hanya dipakai sebagai isi awal. */
@Composable
internal fun KolomTeksIkat(
    nilai: String,
    onUbah: (String) -> Unit,
    label: String,
    modifier: Modifier = Modifier,
    petunjuk: String? = null,
    pesanGalat: String? = null,
    satuBaris: Boolean = true,
    opsiKeyboard: KeyboardOptions = KeyboardOptions.Default
) {
    val status = rememberTextFieldState(nilai)
    LaunchedEffect(status) {
        snapshotFlow { status.text.toString() }.collect { if (it != nilai) onUbah(it) }
    }
    KolomTeks(
        status,
        label,
        modifier,
        petunjuk = petunjuk,
        pesanGalat = pesanGalat,
        satuBaris = satuBaris,
        opsiKeyboard = opsiKeyboard
    )
}

/** Pilihan satu dari beberapa (segmented button), area sentuh minimal 48 dp. */
@Composable
internal fun PilihanSegmen(
    pilihan: List<Pair<String, String>>,
    terpilih: String?,
    onPilih: (String) -> Unit,
    modifier: Modifier = Modifier,
    aktif: Boolean = true
) {
    SingleChoiceSegmentedButtonRow(modifier.fillMaxWidth()) {
        pilihan.forEachIndexed { i, (kode, label) ->
            SegmentedButton(
                selected = kode == terpilih,
                onClick = { onPilih(kode) },
                shape = SegmentedButtonDefaults.itemShape(i, pilihan.size),
                enabled = aktif,
                label = { Text(label, maxLines = 2) }
            )
        }
    }
}

/** Kartu alamat dengan tombol **Buka di Google Maps**; gagal membuka tautan tidak menghentikan aplikasi. */
@Composable
internal fun KartuLokasi(
    judul: String,
    alamat: String,
    tautan: String,
    onPesan: (String, Boolean) -> Unit,
    atas: @Composable ColumnScope.() -> Unit = {}
) {
    val pembuka = LocalUriHandler.current
    val gagal = stringResource(R.string.pas_maps_gagal)
    KartuDad(Modifier.fillMaxWidth()) {
        atas()
        JudulBagian(judul)
        Text(alamat, style = MaterialTheme.typography.bodyLarge)
        TombolKedua(
            teks = stringResource(R.string.pas_buka_maps),
            onKlik = { runCatching { pembuka.openUri(tautan) }.onFailure { onPesan(gagal, false) } },
            modifier = Modifier.fillMaxWidth()
        )
    }
}
