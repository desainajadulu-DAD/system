package id.desainajadulu.fitur.kasir.layar

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.text.input.InputTransformation
import androidx.compose.foundation.text.input.TextFieldLineLimits
import androidx.compose.foundation.text.input.maxLengthReject
import androidx.compose.foundation.text.input.rememberTextFieldState
import androidx.compose.foundation.text.input.setTextAndPlaceCursorAtEnd
import androidx.compose.foundation.text.input.then
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.snapshotFlow
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import id.desainajadulu.core.desain.R as RDesain
import id.desainajadulu.core.desain.TokenDad
import id.desainajadulu.core.desain.WarnaStatus
import id.desainajadulu.core.desain.WarnaStatusDad
import id.desainajadulu.core.desain.komponen.DialogKonfirmasi
import id.desainajadulu.core.desain.komponen.FormatRupiah
import id.desainajadulu.core.desain.komponen.KartuDad
import id.desainajadulu.core.desain.komponen.KolomTeks
import id.desainajadulu.core.desain.komponen.TombolIkon
import id.desainajadulu.core.desain.komponen.TombolUtama
import id.desainajadulu.fitur.kasir.R
import id.desainajadulu.fitur.kasir.model.HitungKas
import id.desainajadulu.fitur.kasir.model.RingkasanSesi
import kotlin.math.absoluteValue

const val TAG_LAYAR_TUTUP_KASIR = "layar_tutup_kasir"

private val LEBAR_DUA_KOLOM = 760.dp
private val LEBAR_KOLOM_RINGKASAN = 400.dp
private val LEBAR_KOLOM_JUMLAH = 56.dp
private const val DIGIT_MAKS_JUMLAH = 5

/**
 * Tutup kasir (KSR-06; `docs/desain/kasir-tutup-dan-draf.md` bagian 3). Tablet: ringkasan dan selisih di kiri,
 * hitung pecahan di kanan. HP: satu kolom bergulir. Tombol "Tutup kasir" selalu bisa ditekan; galat tampil
 * di bawah kolomnya (UI UX Pro Max: error placement), lalu kasir diminta konfirmasi.
 */
@Composable
internal fun BagianTutupKasir(keadaan: KeadaanKasir, pengendali: PengendaliTutupKasir) {
    val isian = keadaan.tutup ?: return
    Column(Modifier.fillMaxSize().testTag(TAG_LAYAR_TUTUP_KASIR)) {
        JudulBagian(judul = stringResource(R.string.kasir_tutup_judul), onKembali = pengendali::batal)
        LabelDataContoh(Modifier.padding(start = TokenDad.Jarak.j4))
        BoxWithConstraints(Modifier.weight(1f)) {
            if (maxWidth >= LEBAR_DUA_KOLOM) {
                Row(
                    modifier = Modifier.fillMaxSize().padding(TokenDad.Jarak.j4),
                    horizontalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j4)
                ) {
                    Column(
                        modifier = Modifier.widthIn(max = LEBAR_KOLOM_RINGKASAN).verticalScroll(rememberScrollState()),
                        verticalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j4)
                    ) {
                        KartuRingkasanTutup(keadaan)
                        BagianSelisihDanAlasan(keadaan, isian, pengendali)
                    }
                    DaftarPecahan(isian, pengendali, Modifier.weight(1f).verticalScroll(rememberScrollState()))
                }
            } else {
                Column(
                    modifier = Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(TokenDad.Jarak.j4),
                    verticalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j4)
                ) {
                    KartuRingkasanTutup(keadaan)
                    DaftarPecahan(isian, pengendali)
                    BagianSelisihDanAlasan(keadaan, isian, pengendali)
                }
            }
        }
    }
    if (isian.tanyaKonfirmasi) DialogKonfirmasiTutup(isian.selisihRp(keadaan.seharusnyaDiLaciRp), pengendali)
}

/** Saldo awal + tunai masuk = seharusnya di laci. Non-tunai dipisah karena tidak masuk laci. */
@Composable
private fun KartuRingkasanTutup(keadaan: KeadaanKasir) {
    val ringkasan = keadaan.ringkasan
    KartuDad(modifier = Modifier.fillMaxWidth()) {
        Text(
            stringResource(R.string.kasir_tutup_ringkasan),
            style = MaterialTheme.typography.titleMedium,
            fontWeight = FontWeight.ExtraBold
        )
        BarisNilai(stringResource(R.string.kasir_tutup_saldo_awal), keadaan.saldoAwalRp ?: 0)
        BarisNilai(stringResource(R.string.kasir_tutup_tunai_masuk, ringkasan.jumlahTransaksi), ringkasan.tunaiMasukRp)
        HorizontalDivider(Modifier.padding(vertical = TokenDad.Jarak.j2))
        BarisNilai(stringResource(R.string.kasir_tutup_seharusnya), keadaan.seharusnyaDiLaciRp, tebal = true)
        Text(
            stringResource(R.string.kasir_tutup_non_tunai, FormatRupiah.teks(ringkasan.nonTunaiMenungguRp)),
            style = MaterialTheme.typography.bodySmall,
            color = MaterialTheme.colorScheme.onSurfaceVariant,
            modifier = Modifier.padding(top = TokenDad.Jarak.j2)
        )
        InfoVoidTutup(ringkasan)
    }
}

/** Void ikut dihitung tutup kasir (TASK-117): tunai yang dikembalikan sudah dikurangkan dari tunai masuk. */
@Composable
private fun InfoVoidTutup(ringkasan: RingkasanSesi) {
    if (ringkasan.jumlahVoid > 0) {
        Text(
            stringResource(
                R.string.kasir_tutup_void,
                ringkasan.jumlahVoid,
                FormatRupiah.teks(ringkasan.tunaiDikembalikanRp)
            ),
            style = MaterialTheme.typography.bodySmall,
            color = MaterialTheme.colorScheme.onSurfaceVariant,
            modifier = Modifier.padding(top = TokenDad.Jarak.j1)
        )
    }
    if (ringkasan.voidMenunggu > 0) {
        Text(
            stringResource(R.string.kasir_tutup_void_menunggu, ringkasan.voidMenunggu),
            style = MaterialTheme.typography.bodySmall,
            color = MaterialTheme.colorScheme.error,
            modifier = Modifier.padding(top = TokenDad.Jarak.j1)
        )
    }
}

@Composable
private fun BarisNilai(label: String, nilaiRp: Long, tebal: Boolean = false) {
    Row(Modifier.fillMaxWidth().padding(vertical = TokenDad.Jarak.j1), verticalAlignment = Alignment.CenterVertically) {
        Text(
            label,
            style = if (tebal) MaterialTheme.typography.titleSmall else MaterialTheme.typography.bodyMedium,
            fontWeight = if (tebal) FontWeight.Bold else null,
            modifier = Modifier.weight(1f)
        )
        Text(
            FormatRupiah.teks(nilaiRp),
            style = if (tebal) MaterialTheme.typography.titleLarge else MaterialTheme.typography.bodyLarge,
            fontWeight = if (tebal) FontWeight.ExtraBold else FontWeight.SemiBold,
            color = if (tebal) MaterialTheme.colorScheme.primary else MaterialTheme.colorScheme.onSurface
        )
    }
}

/** Hitung uang per pecahan: tombol kurang/tambah 48 dp dan kolom angka untuk jumlah besar (koin). */
@Composable
private fun DaftarPecahan(isian: KeadaanTutup, pengendali: PengendaliTutupKasir, modifier: Modifier = Modifier) {
    KartuDad(modifier = modifier.fillMaxWidth()) {
        Row(verticalAlignment = Alignment.CenterVertically) {
            Text(
                stringResource(R.string.kasir_tutup_hitung),
                style = MaterialTheme.typography.titleMedium,
                fontWeight = FontWeight.ExtraBold,
                modifier = Modifier.weight(1f)
            )
            Text(
                FormatRupiah.teks(isian.uangFisikRp),
                style = MaterialTheme.typography.titleLarge,
                fontWeight = FontWeight.ExtraBold,
                color = MaterialTheme.colorScheme.primary
            )
        }
        Text(
            stringResource(R.string.kasir_tutup_hitung_petunjuk),
            style = MaterialTheme.typography.bodySmall,
            color = MaterialTheme.colorScheme.onSurfaceVariant,
            modifier = Modifier.padding(bottom = TokenDad.Jarak.j2)
        )
        HitungKas.PECAHAN_RUPIAH.forEach { pecahan ->
            BarisPecahan(pecahan, isian.rincian[pecahan] ?: 0, onUbah = { pengendali.ubahJumlah(pecahan, it) })
        }
    }
}

@Composable
private fun BarisPecahan(pecahanRp: Long, jumlah: Int, onUbah: (Int) -> Unit) {
    val nama = FormatRupiah.teks(pecahanRp)
    Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
        Text(
            nama,
            style = MaterialTheme.typography.bodyLarge,
            fontWeight = FontWeight.SemiBold,
            modifier = Modifier.weight(1f)
        )
        Surface(shape = CircleShape, color = MaterialTheme.colorScheme.surfaceContainerLow) {
            Row(verticalAlignment = Alignment.CenterVertically) {
                TombolIkon(
                    ikon = painterResource(R.drawable.kasir_ikon_kurang),
                    label = stringResource(R.string.kasir_tutup_kurangi, nama),
                    onKlik = { onUbah(jumlah - 1) },
                    aktif = jumlah > 0
                )
                KolomJumlah(jumlah, stringResource(R.string.kasir_tutup_jumlah_lembar, nama), onUbah)
                TombolIkon(
                    ikon = painterResource(RDesain.drawable.dad_ikon_tambah),
                    label = stringResource(R.string.kasir_tutup_tambahi, nama),
                    onKlik = { onUbah(jumlah + 1) }
                )
            }
        }
    }
}

/** Kolom angka jumlah lembar atau keping; hanya menerima digit. Kosong dianggap nol. */
@Composable
private fun KolomJumlah(jumlah: Int, label: String, onUbah: (Int) -> Unit) {
    val status = rememberTextFieldState(if (jumlah == 0) "" else jumlah.toString())
    // Tombol kurang/tambah mengubah angka dari luar: samakan isi kolom bila berbeda.
    LaunchedEffect(jumlah) {
        if ((status.text.toString().toIntOrNull() ?: 0) != jumlah) {
            status.setTextAndPlaceCursorAtEnd(if (jumlah == 0) "" else jumlah.toString())
        }
    }
    LaunchedEffect(status) {
        snapshotFlow { status.text.toString().toIntOrNull() ?: 0 }.collect(onUbah)
    }
    BasicTextField(
        state = status,
        inputTransformation = InputTransformation.maxLengthReject(DIGIT_MAKS_JUMLAH).then {
            if (!asCharSequence().all(Char::isDigit)) revertAllChanges()
        },
        lineLimits = TextFieldLineLimits.SingleLine,
        keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
        textStyle =
        MaterialTheme.typography.bodyLarge.copy(
            textAlign = TextAlign.Center,
            fontWeight = FontWeight.Bold,
            color = MaterialTheme.colorScheme.onSurface
        ),
        cursorBrush = SolidColor(MaterialTheme.colorScheme.primary),
        modifier = Modifier.widthIn(min = LEBAR_KOLOM_JUMLAH, max = LEBAR_KOLOM_JUMLAH).semantics {
            contentDescription = label
        },
        decorator = { isi ->
            Box(contentAlignment = Alignment.Center) {
                if (status.text.isEmpty()) {
                    Text(
                        "0",
                        style = MaterialTheme.typography.bodyLarge,
                        color = MaterialTheme.colorScheme.onSurfaceVariant
                    )
                }
                isi()
            }
        }
    )
}

/** Selisih ditampilkan dengan ikon, kata, dan warna (bukan warna saja), lalu alasan dan tombol tutup. */
@Composable
private fun BagianSelisihDanAlasan(keadaan: KeadaanKasir, isian: KeadaanTutup, pengendali: PengendaliTutupKasir) {
    val selisih = isian.selisihRp(keadaan.seharusnyaDiLaciRp)
    val alasan = rememberTextFieldState(isian.alasan)
    LaunchedEffect(alasan) { snapshotFlow { alasan.text.toString() }.collect(pengendali::ubahAlasan) }
    Column(verticalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j3)) {
        KotakSelisih(selisih)
        if (selisih != 0L) {
            KolomTeks(
                status = alasan,
                label = stringResource(R.string.kasir_tutup_alasan),
                petunjuk = stringResource(R.string.kasir_tutup_alasan_petunjuk),
                pesanGalat =
                if (isian.sudahDicoba && isian.alasanKurang(keadaan.seharusnyaDiLaciRp)) {
                    stringResource(R.string.kasir_tutup_alasan_wajib)
                } else {
                    null
                },
                modifier = Modifier.fillMaxWidth()
            )
        }
        TombolUtama(
            teks = stringResource(R.string.kasir_tutup_tombol),
            onKlik = pengendali::ajukan,
            memuat = isian.menyimpan,
            modifier = Modifier.fillMaxWidth()
        )
        Text(
            stringResource(R.string.kasir_tutup_catatan_permanen),
            style = MaterialTheme.typography.bodySmall,
            color = MaterialTheme.colorScheme.onSurfaceVariant
        )
    }
}

@Composable
internal fun KotakSelisih(selisihRp: Long, modifier: Modifier = Modifier) {
    val (warna, ikon, teks) =
        when {
            selisihRp == 0L ->
                Triple(
                    WarnaStatusDad.selesai,
                    RDesain.drawable.dad_ikon_centang,
                    stringResource(R.string.kasir_tutup_pas)
                )
            selisihRp < 0 ->
                Triple(
                    WarnaStatusDad.bermasalah,
                    RDesain.drawable.dad_ikon_galat,
                    stringResource(R.string.kasir_tutup_kurang, FormatRupiah.teks(selisihRp.absoluteValue))
                )
            else ->
                Triple(
                    WarnaStatusDad.menunggu,
                    RDesain.drawable.dad_ikon_galat,
                    stringResource(R.string.kasir_tutup_lebih, FormatRupiah.teks(selisihRp))
                )
        }
    KotakStatus(warna, ikon, stringResource(R.string.kasir_tutup_selisih), teks, modifier)
}

@Composable
private fun KotakStatus(warna: WarnaStatus, ikon: Int, label: String, teks: String, modifier: Modifier = Modifier) {
    Surface(
        shape = RoundedCornerShape(SUDUT_KARTU_KASIR),
        color = warna.latar,
        border = BorderStroke(1.dp, warna.garis),
        modifier = modifier.fillMaxWidth().semantics(mergeDescendants = true) {}
    ) {
        Row(
            modifier = Modifier.padding(TokenDad.Jarak.j4),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j3)
        ) {
            Icon(painterResource(ikon), contentDescription = null, tint = warna.teks)
            Text(label, style = MaterialTheme.typography.bodyMedium, color = warna.teks, modifier = Modifier.weight(1f))
            Text(
                teks,
                style = MaterialTheme.typography.titleMedium,
                fontWeight = FontWeight.ExtraBold,
                color = warna.teks
            )
        }
    }
}

/** Konfirmasi spesifik dengan nominal; tombol "Tutup kasir" dan "Hitung ulang" (UI UX Pro Max). */
@Composable
private fun DialogKonfirmasiTutup(selisihRp: Long, pengendali: PengendaliTutupKasir) {
    val isi =
        when {
            selisihRp == 0L -> stringResource(R.string.kasir_tutup_konfirmasi_pas)
            selisihRp < 0 ->
                stringResource(R.string.kasir_tutup_konfirmasi_kurang, FormatRupiah.teks(selisihRp.absoluteValue))
            else -> stringResource(R.string.kasir_tutup_konfirmasi_lebih, FormatRupiah.teks(selisihRp))
        }
    DialogKonfirmasi(
        judul = stringResource(R.string.kasir_tutup_konfirmasi_judul),
        isi = isi,
        teksKonfirmasi = stringResource(R.string.kasir_tutup_tombol),
        teksBatal = stringResource(R.string.kasir_tutup_hitung_ulang),
        onKonfirmasi = pengendali::konfirmasi,
        onTutup = pengendali::hitungUlang
    )
}
