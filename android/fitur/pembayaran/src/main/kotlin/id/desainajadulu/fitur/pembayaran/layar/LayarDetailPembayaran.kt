package id.desainajadulu.fitur.pembayaran.layar

import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.core.tween
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.scaleIn
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.selection.selectable
import androidx.compose.foundation.selection.selectableGroup
import androidx.compose.foundation.selection.toggleable
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Checkbox
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.RadioButton
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.hapticfeedback.HapticFeedbackType
import androidx.compose.ui.platform.LocalHapticFeedback
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.liveRegion
import androidx.compose.ui.semantics.LiveRegionMode
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewmodel.compose.viewModel
import androidx.lifecycle.viewmodel.initializer
import androidx.lifecycle.viewmodel.viewModelFactory
import id.desainajadulu.core.data.pembayaran.DetailPembayaran
import id.desainajadulu.core.data.pembayaran.FakePembayaranRepository
import id.desainajadulu.core.data.pembayaran.MetodeBayar
import id.desainajadulu.core.data.pembayaran.PembayaranRepository
import id.desainajadulu.core.data.pembayaran.SumberCocok
import id.desainajadulu.core.data.pembayaran.TindakanBayar
import id.desainajadulu.core.desain.TokenDad
import id.desainajadulu.core.desain.komponen.BilahAtas
import id.desainajadulu.core.desain.komponen.DialogBerbahaya
import id.desainajadulu.core.desain.komponen.FormatRupiah
import id.desainajadulu.core.desain.komponen.KartuDad
import id.desainajadulu.core.desain.komponen.KerangkaMemuat
import id.desainajadulu.core.desain.komponen.LayarGalat
import id.desainajadulu.core.desain.komponen.LayarKosong
import id.desainajadulu.core.desain.komponen.TombolKedua
import id.desainajadulu.core.desain.komponen.TombolUtama
import id.desainajadulu.fitur.pembayaran.R
import id.desainajadulu.fitur.pembayaran.model.namaJenis
import id.desainajadulu.fitur.pembayaran.model.namaMetode
import id.desainajadulu.fitur.pembayaran.model.namaStatusBayar
import id.desainajadulu.fitur.pembayaran.model.tanggalBayar
import id.desainajadulu.fitur.pembayaran.model.ukuranBerkas
import id.desainajadulu.fitur.pembayaran.model.waktuBayar
import id.desainajadulu.fitur.pembayaran.model.warnaStatusBayar
import kotlinx.coroutines.delay
import id.desainajadulu.core.desain.R as RDesain

const val TAG_DETAIL_PEMBAYARAN = "detail_pembayaran"
const val TAG_CENTANG_BERHASIL = "centang_berhasil"
private const val JUMLAH_COCOK = 3
private const val LAMA_CENTANG_MS = 1200L

/**
 * Rincian dan verifikasi pembayaran (TASK-041, BYR-05 sampai BYR-08; Stitch layar 4). Tombol Verifikasi baru aktif
 * setelah ketiga pencocokan dicentang dan sumber dipilih; ini hanya pengaman di layar, server tetap memeriksa hak
 * dan pemisahan tugas. Setelah verifikasi diterima, centang besar muncul sebentar disertai getaran konfirmasi.
 */
@Composable
fun LayarDetailPembayaran(
    idPembayaran: String,
    onKembali: () -> Unit,
    onPesan: (teks: String, berhasil: Boolean) -> Unit,
    repositori: PembayaranRepository? = null,
    unggah: UnggahBukti? = null,
    model: DetailPembayaranViewModel = viewModel(
        key = "pembayaran-$idPembayaran",
        factory = viewModelFactory {
            initializer { DetailPembayaranViewModel(repositori ?: FakePembayaranRepository(), idPembayaran, unggah) }
        }
    )
) {
    val keadaan by model.keadaan.collectAsStateWithLifecycle()
    var dialog by rememberSaveable { mutableStateOf<String?>(null) }
    MuatUlangSaatKembali(model::muat)
    EfekPesan(keadaan.pesan, onPesan, onSelesai = {
        dialog = null
        model.pesanDitampilkan()
    })
    val getar = LocalHapticFeedback.current
    LaunchedEffect(keadaan.baruDiverifikasi) {
        if (keadaan.baruDiverifikasi) {
            getar.performHapticFeedback(HapticFeedbackType.Confirm)
            delay(LAMA_CENTANG_MS)
            model.animasiSelesai()
        }
    }

    val p = keadaan.pembayaran
    Box(Modifier.fillMaxSize()) {
        Column(Modifier.fillMaxSize()) {
            BilahAtas(judul = stringResource(R.string.bayar_detail_judul), onKembali = onKembali)
            when {
                p != null -> IsiDetail(p, keadaan, model, onPilih = { dialog = it })
                keadaan.memuat -> KerangkaMemuat(Modifier.padding(TokenDad.Jarak.j4))
                keadaan.kodeGalat == KODE_TIDAK_DITEMUKAN -> LayarKosong(
                    judul = stringResource(R.string.bayar_tidak_ditemukan),
                    keterangan = keadaan.pesanGalat.orEmpty()
                )
                else -> LayarGalat(keterangan = keadaan.pesanGalat ?: stringResource(R.string.bayar_galat_muat), onCobaLagi = model::muat)
            }
        }
        CentangBerhasil(keadaan.baruDiverifikasi, Modifier.align(Alignment.Center))
    }
    val dipilih = p?.tindakan?.firstOrNull { it.kode == dialog }
    if (dipilih != null) {
        val berjalan = keadaan.tindakanBerjalan != null
        DialogBerbahaya(
            judul = stringResource(R.string.bayar_konfirmasi_judul, dipilih.label),
            isi = stringResource(
                if (dipilih.kode == TindakanBayarKode.BALIK) R.string.bayar_balik_isi else R.string.bayar_tolak_isi
            ),
            teksKonfirmasi = dipilih.label,
            onKonfirmasi = { alasan -> if (dipilih.kode == TindakanBayarKode.BALIK) model.balik(alasan) else model.tolak(alasan) },
            onTutup = { if (!berjalan) dialog = null },
            memuat = berjalan
        )
    }
}

@Composable
internal fun EfekPesan(pesan: PesanBayar?, onPesan: (String, Boolean) -> Unit, onSelesai: () -> Unit) {
    val teksGagal = stringResource(R.string.bayar_galat_simpan)
    val teksBerhasil = (pesan as? PesanBayar.Berhasil)?.let { stringResource(it.teks) }
    LaunchedEffect(pesan) {
        when (pesan) {
            is PesanBayar.Berhasil -> onPesan(teksBerhasil.orEmpty(), true)
            is PesanBayar.Gagal -> onPesan(pesan.pesan ?: teksGagal, false)
            null -> return@LaunchedEffect
        }
        onSelesai()
    }
}

@Composable
private fun CentangBerhasil(tampil: Boolean, modifier: Modifier) {
    val teks = stringResource(R.string.bayar_terverifikasi_tersimpan)
    AnimatedVisibility(
        visible = tampil,
        enter = scaleIn(tween(TokenDad.Animasi.STANDAR_MS, easing = TokenDad.Animasi.emphasizedDecelerate)) + fadeIn(),
        exit = fadeOut(tween(TokenDad.Animasi.STANDAR_MS)),
        modifier = modifier
    ) {
        Box(
            Modifier
                .size(UKURAN_CENTANG)
                .background(MaterialTheme.colorScheme.primary, CircleShape)
                .semantics { liveRegion = LiveRegionMode.Polite }
                .testTag(TAG_CENTANG_BERHASIL),
            contentAlignment = Alignment.Center
        ) {
            Icon(
                painterResource(RDesain.drawable.dad_ikon_centang),
                contentDescription = teks,
                tint = MaterialTheme.colorScheme.onPrimary,
                modifier = Modifier.size(UKURAN_IKON_CENTANG)
            )
        }
    }
}

private val UKURAN_CENTANG = 120.dp
private val UKURAN_IKON_CENTANG = 64.dp

@Composable
private fun IsiDetail(p: DetailPembayaran, keadaan: KeadaanDetailBayar, model: DetailPembayaranViewModel, onPilih: (String) -> Unit) {
    Column(Modifier.fillMaxSize()) {
        if (p.demo) LabelDemo()
        Column(
            Modifier.weight(1f).fillMaxWidth().verticalScroll(rememberScrollState()).testTag(TAG_DETAIL_PEMBAYARAN),
            horizontalAlignment = Alignment.CenterHorizontally
        ) {
            Column(
                Modifier.widthIn(max = LEBAR_ISI_MAKS).fillMaxWidth().padding(TokenDad.Jarak.j4),
                verticalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j3)
            ) {
                KartuKepala(p)
                KartuRincian(p)
                KartuBukti(p)
                KartuBuktiTertunda(keadaan.buktiTertunda, onBuang = model::buangTertunda)
                p.verifikasi?.let { v ->
                    KartuDad(Modifier.fillMaxWidth()) {
                        JudulBagian(stringResource(R.string.bayar_keputusan))
                        BarisNilai(stringResource(R.string.bayar_diputuskan_oleh), "${v.oleh.nama} · ${waktuBayar(v.pada)}")
                        v.sumber?.let { BarisNilai(stringResource(R.string.bayar_sumber), stringResource(namaSumber(it))) }
                        v.alasanTolak?.let { BarisNilai(stringResource(R.string.bayar_alasan_tolak), it) }
                    }
                }
                p.pembalik?.let { b ->
                    KartuDad(Modifier.fillMaxWidth()) {
                        JudulBagian(stringResource(R.string.bayar_dibalik_judul))
                        BarisNilai(stringResource(R.string.bayar_diputuskan_oleh), "${b.oleh.nama} · ${waktuBayar(b.pada)}")
                        BarisNilai(stringResource(R.string.bayar_alasan), b.alasan)
                    }
                }
                p.tindakan.firstOrNull { it.kode == TindakanBayarKode.VERIFIKASI }?.let { t ->
                    BagianCocokkan(p, t, keadaan.tindakanBerjalan == t.kode, model::verifikasi)
                }
            }
        }
        val lain = p.tindakan.filter { it.kode != TindakanBayarKode.VERIFIKASI }
        if (lain.isNotEmpty()) {
            HorizontalDivider()
            Row(
                Modifier
                    .widthIn(max = LEBAR_ISI_MAKS)
                    .fillMaxWidth()
                    .padding(horizontal = TokenDad.Jarak.j4, vertical = TokenDad.Jarak.j2)
                    .align(Alignment.CenterHorizontally),
                horizontalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j2)
            ) {
                lain.forEach { t ->
                    TombolKedua(
                        teks = t.label,
                        onKlik = { onPilih(t.kode) },
                        modifier = Modifier.weight(1f),
                        aktif = t.boleh && keadaan.tindakanBerjalan == null,
                        memuat = keadaan.tindakanBerjalan == t.kode,
                        alasanNonaktif = t.alasanTidakBoleh
                    )
                }
            }
        }
    }
}

@Composable
private fun KartuKepala(p: DetailPembayaran) {
    KartuDad(Modifier.fillMaxWidth()) {
        Text(
            stringResource(R.string.bayar_pesanan_pelanggan, p.pesanan.nomor, p.pesanan.pelanggan.nama),
            style = MaterialTheme.typography.labelLarge
        )
        Text(FormatRupiah.teks(p.nominalRp), style = MaterialTheme.typography.headlineMedium, fontWeight = FontWeight.Bold)
        Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j2)) {
            ChipBayar(namaStatusBayar(p.status, p.pembalik != null), warnaStatusBayar(p.status, p.pembalik != null))
            Text(
                stringResource(R.string.bayar_jenis_metode, stringResource(namaJenis(p.jenis)), stringResource(namaMetode(p.metode))),
                style = MaterialTheme.typography.bodyMedium
            )
        }
    }
}

@Composable
private fun KartuRincian(p: DetailPembayaran) {
    KartuDad(Modifier.fillMaxWidth()) {
        JudulBagian(stringResource(R.string.bayar_rincian))
        BarisNilai(stringResource(R.string.bayar_tanggal), tanggalBayar(p.tanggalBayar))
        p.rekeningTujuan?.let { BarisNilai(stringResource(R.string.bayar_rekening), it.label) }
        BarisNilai(stringResource(R.string.bayar_nama_pengirim), p.namaPengirim ?: stringResource(R.string.bayar_tidak_diisi))
        p.catatan?.let { BarisNilai(stringResource(R.string.bayar_catatan), it) }
        BarisNilai(stringResource(R.string.bayar_dicatat_oleh), "${p.dicatatOleh.nama} · ${waktuBayar(p.dicatatPada)}")
    }
}

@Composable
private fun KartuBukti(p: DetailPembayaran) {
    KartuDad(Modifier.fillMaxWidth()) {
        JudulBagian(stringResource(R.string.bayar_bukti_judul, p.bukti.size))
        if (p.bukti.isEmpty()) {
            Text(
                stringResource(if (p.metode == MetodeBayar.TUNAI) R.string.bayar_bukti_tunai else R.string.bayar_bukti_kosong),
                style = MaterialTheme.typography.bodyMedium
            )
        }
        p.bukti.forEachIndexed { i, b ->
            BarisNilai(stringResource(R.string.bayar_foto_ke, i + 1), "${ukuranBerkas(b.ukuranByte)} · ${waktuBayar(b.diunggahPada)}")
        }
        Text(
            stringResource(R.string.bayar_bukti_bukan_dana),
            style = MaterialTheme.typography.bodySmall,
            color = MaterialTheme.colorScheme.onSurfaceVariant
        )
    }
}

/**
 * "Cocokkan dulu" (Stitch layar 4): tiga pencocokan dengan mutasi rekening atau tutup kasir, lalu sumber verifikasi.
 * Bila server tidak mengizinkan (misalnya pencatat sendiri), alasannya tampil dan tombol nonaktif.
 */
@Composable
private fun BagianCocokkan(p: DetailPembayaran, t: TindakanBayar, berjalan: Boolean, onVerifikasi: (String) -> Unit) {
    var cocok by rememberSaveable(p.id) { mutableStateOf(List(JUMLAH_COCOK) { false }) }
    var sumber by rememberSaveable(p.id) {
        mutableStateOf(if (p.metode == MetodeBayar.TUNAI) SumberCocok.TUTUP_KASIR else SumberCocok.MUTASI_REKENING)
    }
    val label = listOf(
        stringResource(R.string.bayar_cocok_nominal, FormatRupiah.teks(p.nominalRp)),
        stringResource(R.string.bayar_cocok_tanggal),
        stringResource(R.string.bayar_cocok_pengirim)
    )
    KartuDad(Modifier.fillMaxWidth()) {
        JudulBagian(stringResource(R.string.bayar_cocok_judul))
        if (!t.boleh) {
            Text(t.alasanTidakBoleh.orEmpty(), style = MaterialTheme.typography.bodyMedium, color = MaterialTheme.colorScheme.error)
        }
        label.forEachIndexed { i, teks ->
            Row(
                Modifier
                    .fillMaxWidth()
                    .heightIn(min = TokenDad.Jarak.areaSentuhMinimal)
                    .toggleable(
                        value = cocok[i],
                        enabled = t.boleh && !berjalan,
                        role = Role.Checkbox,
                        onValueChange = { v -> cocok = cocok.toMutableList().also { it[i] = v } }
                    ),
                verticalAlignment = Alignment.CenterVertically
            ) {
                Checkbox(checked = cocok[i], onCheckedChange = null, enabled = t.boleh && !berjalan)
                Text(teks, style = MaterialTheme.typography.bodyMedium, modifier = Modifier.padding(start = TokenDad.Jarak.j2))
            }
        }
        Text(stringResource(R.string.bayar_sumber), style = MaterialTheme.typography.labelLarge)
        Column(Modifier.selectableGroup()) {
            listOf(SumberCocok.MUTASI_REKENING, SumberCocok.TUTUP_KASIR).forEach { s ->
                Row(
                    Modifier
                        .fillMaxWidth()
                        .heightIn(min = TokenDad.Jarak.areaSentuhMinimal)
                        .selectable(selected = sumber == s, enabled = t.boleh && !berjalan, role = Role.RadioButton, onClick = { sumber = s }),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    RadioButton(selected = sumber == s, onClick = null, enabled = t.boleh && !berjalan)
                    Text(stringResource(namaSumber(s)), style = MaterialTheme.typography.bodyMedium, modifier = Modifier.padding(start = TokenDad.Jarak.j2))
                }
            }
        }
        val lengkap = cocok.all { it }
        TombolUtama(
            teks = t.label,
            onKlik = { onVerifikasi(sumber) },
            modifier = Modifier.fillMaxWidth(),
            aktif = t.boleh && lengkap,
            memuat = berjalan,
            alasanNonaktif = t.alasanTidakBoleh ?: stringResource(R.string.bayar_cocok_belum).takeIf { !lengkap }
        )
    }
}

private fun namaSumber(kode: String) = when (kode) {
    SumberCocok.MUTASI_REKENING -> R.string.bayar_sumber_mutasi
    SumberCocok.TUTUP_KASIR -> R.string.bayar_sumber_kasir
    else -> R.string.bayar_tidak_dikenal
}
