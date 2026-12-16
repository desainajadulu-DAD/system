package id.desainajadulu.fitur.absensi.layar

import android.content.Context
import android.graphics.BitmapFactory
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.Image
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
import androidx.compose.foundation.selection.selectable
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.RadioButton
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.drawWithContent
import androidx.compose.ui.graphics.PathEffect
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewmodel.compose.viewModel
import androidx.lifecycle.viewmodel.initializer
import androidx.lifecycle.viewmodel.viewModelFactory
import id.desainajadulu.core.data.absensi.AbsensiRepository
import id.desainajadulu.core.data.absensi.CatatanAbsen
import id.desainajadulu.core.data.absensi.FakeAbsensiRepository
import id.desainajadulu.core.data.absensi.HariIniAbsensi
import id.desainajadulu.core.data.absensi.JenisAbsen
import id.desainajadulu.core.data.absensi.JenisLokasiAbsen
import id.desainajadulu.core.data.absensi.KodeTindakanAbsen
import id.desainajadulu.core.data.absensi.LokasiAbsen
import id.desainajadulu.core.desain.TokenDad
import id.desainajadulu.core.desain.WarnaStatusDad
import id.desainajadulu.core.desain.komponen.BilahAtas
import id.desainajadulu.core.desain.komponen.KartuDad
import id.desainajadulu.core.desain.komponen.KerangkaMemuat
import id.desainajadulu.core.desain.komponen.LayarGalat
import id.desainajadulu.core.desain.komponen.TombolKedua
import id.desainajadulu.core.desain.komponen.TombolTeks
import id.desainajadulu.core.desain.komponen.TombolUtama
import id.desainajadulu.core.kamera.LayarKamera
import id.desainajadulu.fitur.absensi.AbsensiViewModel
import id.desainajadulu.fitur.absensi.KeadaanAbsensi
import id.desainajadulu.fitur.absensi.ProsesAbsensi
import id.desainajadulu.fitur.absensi.R
import id.desainajadulu.fitur.absensi.Swafoto
import id.desainajadulu.fitur.absensi.alasanTidakBisaAbsen
import id.desainajadulu.fitur.absensi.lokasi.PengambilLokasi
import id.desainajadulu.fitur.absensi.lokasi.PengambilLokasiAndroid
import id.desainajadulu.fitur.absensi.lokasi.punyaIzinLokasi

const val TAG_ABSENSI = "absensi_hari_ini"
const val TAG_TOMBOL_ABSEN = "tombol_absen"
const val TAG_SWAFOTO = "swafoto_absen"
const val TAG_PERINGATAN = "peringatan_absen"

private val UKURAN_SWAFOTO = 168.dp
private const val PANJANG_GARIS = 12f
private const val JARAK_GARIS = 10f

/**
 * Absensi hari ini (TASK-074; Stitch layar 2): tanggal dan jam kerja, kartu lokasi (diambil sekali saat tombol
 * ditekan), swafoto kamera depan tanpa galeri, tombol Absen masuk atau pulang dari `tindakan`, ringkasan hari ini,
 * dan tautan riwayat. Pemberitahuan privasi tampil lebih dulu bila belum disetujui (Stitch layar 1).
 *
 * [kamera] dan [izinLokasi] bisa diganti di tes.
 */
@Composable
fun LayarAbsensi(
    onKembali: () -> Unit,
    onBukaRiwayat: () -> Unit,
    onPesan: (String, Boolean) -> Unit,
    repositori: AbsensiRepository? = null,
    pengambilLokasi: PengambilLokasi? = null,
    izinLokasi: (Context) -> Boolean = ::punyaIzinLokasi,
    kamera: @Composable (onFoto: (ByteArray) -> Unit, onTutup: () -> Unit) -> Unit = { onFoto, onTutup ->
        LayarKamera(stringResource(R.string.abs_swafoto_judul), onFoto, onTutup, swafoto = true)
    },
    model: AbsensiViewModel = viewModelAbsensi(repositori, pengambilLokasi)
) {
    val keadaan by model.keadaan.collectAsStateWithLifecycle()
    val konteks = LocalContext.current
    TampilkanPesan(keadaan.pesan, onPesan, model::pesanTerbaca)
    var bukaKamera by rememberSaveable { mutableStateOf(false) }
    val mintaIzin = rememberLauncherForActivityResult(ActivityResultContracts.RequestMultiplePermissions()) { hasil ->
        if (hasil.values.any { it }) model.absen() else model.izinLokasiDitolak()
    }
    if (bukaKamera) {
        kamera({
            model.terimaSwafoto(it)
            bukaKamera = false
        }, { bukaKamera = false })
        return
    }
    val a = keadaan.absensi
    val privasi = a != null && !a.privasi.disetujui
    Column(Modifier.fillMaxSize()) {
        BilahAtas(
            judul = stringResource(if (privasi) R.string.abs_privasi_judul else R.string.abs_judul),
            onKembali = onKembali
        )
        when {
            keadaan.memuat -> KerangkaMemuat(Modifier.padding(TokenDad.Jarak.j4))
            a == null -> LayarGalat(
                keterangan = keadaan.pesanGalat?.takeIf { it.isNotBlank() } ?: stringResource(R.string.abs_galat_muat),
                onCobaLagi = model::muat
            )
            privasi -> BagianPrivasi(
                privasi = a.privasi,
                centang = keadaan.centangPrivasi,
                memuat = keadaan.proses == ProsesAbsensi.PRIVASI,
                onCentang = model::ubahCentangPrivasi,
                onSetuju = model::setujuiPrivasi,
                onNanti = onKembali
            )
            else -> IsiAbsensi(
                a = a,
                keadaan = keadaan,
                onAmbilSwafoto = { bukaKamera = true },
                onPilihSpk = model::pilihSpk,
                onAbsen = {
                    if (izinLokasi(konteks)) {
                        model.absen()
                    } else {
                        mintaIzin.launch(
                            arrayOf(
                                android.Manifest.permission.ACCESS_FINE_LOCATION,
                                android.Manifest.permission.ACCESS_COARSE_LOCATION
                            )
                        )
                    }
                },
                onBukaRiwayat = onBukaRiwayat
            )
        }
    }
}

@Composable
private fun viewModelAbsensi(repositori: AbsensiRepository?, pengambil: PengambilLokasi?): AbsensiViewModel {
    val konteks = LocalContext.current
    return viewModel(
        key = "absensi",
        factory = viewModelFactory {
            initializer {
                AbsensiViewModel(
                    repositori ?: FakeAbsensiRepository(),
                    pengambil ?: PengambilLokasiAndroid(konteks.applicationContext)
                )
            }
        }
    )
}

@Composable
private fun IsiAbsensi(
    a: HariIniAbsensi,
    keadaan: KeadaanAbsensi,
    onAmbilSwafoto: () -> Unit,
    onPilihSpk: (String?) -> Unit,
    onAbsen: () -> Unit,
    onBukaRiwayat: () -> Unit
) {
    val jenis = a.absenBerikutnya
    val kode = if (jenis == JenisAbsen.PULANG) KodeTindakanAbsen.ABSEN_PULANG else KodeTindakanAbsen.ABSEN_MASUK
    val tindakan = a.tindakan(kode)
    val alasan = alasanTidakBisaAbsen(keadaan)
    KerangkaAbsensi(tag = TAG_ABSENSI, modifier = Modifier.fillMaxSize()) {
        KartuTanggal(a)
        if (jenis != null) {
            KartuLokasi(a, keadaan.spkId, onPilihSpk)
            KartuSwafoto(keadaan.swafoto, onAmbilSwafoto)
        }
        if (tindakan != null && jenis != null) {
            TombolUtama(
                teks = if (keadaan.proses == ProsesAbsensi.LOKASI) {
                    stringResource(R.string.abs_mengambil_lokasi)
                } else {
                    tindakan.label
                },
                onKlik = onAbsen,
                modifier = Modifier.fillMaxWidth().testTag(TAG_TOMBOL_ABSEN),
                aktif = alasan == null,
                memuat = keadaan.proses != null,
                alasanNonaktif = alasan?.let { teks(it) }
            )
        }
        keadaan.galatAbsen?.let { KotakPeringatan(teks(it), Modifier.testTag(TAG_PERINGATAN)) }
        KartuRingkasan(a.masuk, a.pulang)
        TombolTeks(stringResource(R.string.abs_lihat_riwayat), onBukaRiwayat, Modifier.fillMaxWidth())
    }
}

@Composable
private fun KartuTanggal(a: HariIniAbsensi) {
    val (label, warna) = when {
        a.libur -> stringResource(R.string.abs_libur) to WarnaStatusDad.draf
        a.masuk == null -> stringResource(R.string.abs_status_belum_masuk) to WarnaStatusDad.menunggu
        a.pulang == null -> stringResource(R.string.abs_status_belum_pulang) to WarnaStatusDad.dikerjakan
        else -> stringResource(R.string.abs_status_selesai) to WarnaStatusDad.selesai
    }
    KartuDad(Modifier.fillMaxWidth()) {
        Row(verticalAlignment = Alignment.Top, horizontalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j3)) {
            Text(
                tanggalPanjang(a.tanggal),
                style = MaterialTheme.typography.titleLarge,
                modifier = Modifier.weight(1f).semantics { heading() }
            )
            ChipWarna(label, warna)
        }
        a.jamKerja?.let {
            BarisIkon(
                R.drawable.abs_ikon_jam,
                stringResource(R.string.abs_jam_kerja, jamKerja(it.masuk), jamKerja(it.pulang)),
                Modifier.padding(top = TokenDad.Jarak.j2)
            )
        }
    }
}

@Composable
private fun KartuLokasi(a: HariIniAbsensi, spkId: String?, onPilihSpk: (String?) -> Unit) {
    val teal = WarnaStatusDad.dikerjakan
    KartuDad(Modifier.fillMaxWidth()) {
        Row(horizontalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j3)) {
            KotakIkon(R.drawable.abs_ikon_lokasi, teal.latar, teal.teks)
            Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j1)) {
                Keterangan(stringResource(R.string.abs_lokasi_keterangan))
                val pilihSpk = a.spkProyek.firstOrNull { it.id == spkId }
                Text(
                    pilihSpk?.let { stringResource(R.string.abs_riwayat_proyek, it.nomor) }
                        ?: a.lokasiKerja.joinToString(" · ") { it.nama },
                    style = MaterialTheme.typography.titleMedium
                )
            }
        }
        if (a.spkProyek.isNotEmpty()) {
            Column(Modifier.padding(top = TokenDad.Jarak.j2)) {
                Keterangan(stringResource(R.string.abs_lokasi_proyek))
                PilihanLokasi(stringResource(R.string.abs_lokasi_pilih_kerja), spkId == null) { onPilihSpk(null) }
                a.spkProyek.forEach { s ->
                    PilihanLokasi("${s.nomor} · ${s.judul}", spkId == s.id) { onPilihSpk(s.id) }
                }
            }
        }
    }
}

@Composable
private fun PilihanLokasi(teks: String, dipilih: Boolean, onPilih: () -> Unit) {
    Row(
        Modifier.fillMaxWidth().heightIn(min = TokenDad.Jarak.areaSentuhMinimal)
            .selectable(dipilih, role = Role.RadioButton, onClick = onPilih),
        verticalAlignment = Alignment.CenterVertically
    ) {
        RadioButton(selected = dipilih, onClick = null)
        Text(teks, style = MaterialTheme.typography.bodyMedium, modifier = Modifier.padding(start = TokenDad.Jarak.j2))
    }
}

@Composable
private fun KartuSwafoto(swafoto: Swafoto?, onAmbil: () -> Unit) {
    val gambar = remember(swafoto) {
        swafoto?.let { BitmapFactory.decodeByteArray(it.jpeg, 0, it.jpeg.size)?.asImageBitmap() }
    }
    val warna = MaterialTheme.colorScheme
    KartuDad(Modifier.fillMaxWidth().testTag(TAG_SWAFOTO)) {
        Column(
            Modifier.fillMaxWidth(),
            horizontalAlignment = Alignment.CenterHorizontally,
            verticalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j3)
        ) {
            val garis = warna.outline
            Box(
                Modifier.size(UKURAN_SWAFOTO).clip(CircleShape).background(warna.surfaceContainer)
                    .drawWithContent {
                        drawContent()
                        val tebal = 2.dp.toPx()
                        drawCircle(
                            color = garis,
                            radius = size.minDimension / 2 - tebal / 2,
                            style = Stroke(
                                width = tebal,
                                pathEffect = PathEffect.dashPathEffect(floatArrayOf(PANJANG_GARIS, JARAK_GARIS))
                            )
                        )
                    },
                contentAlignment = Alignment.Center
            ) {
                if (gambar != null) {
                    Image(
                        gambar,
                        contentDescription = null,
                        contentScale = ContentScale.Crop,
                        modifier = Modifier.fillMaxSize()
                    )
                } else {
                    Icon(painterResource(R.drawable.abs_ikon_kamera), contentDescription = null, tint = warna.primary)
                }
            }
            Text(
                stringResource(if (swafoto == null) R.string.abs_swafoto_belum else R.string.abs_swafoto_siap),
                style = MaterialTheme.typography.bodyMedium,
                color = warna.onSurfaceVariant
            )
            TombolKedua(
                stringResource(if (swafoto == null) R.string.abs_swafoto_ambil else R.string.abs_swafoto_ulang),
                onAmbil,
                Modifier.fillMaxWidth()
            )
        }
    }
}

@Composable
private fun KartuRingkasan(masuk: CatatanAbsen?, pulang: CatatanAbsen?) {
    KartuDad(Modifier.fillMaxWidth()) {
        Text(
            stringResource(R.string.abs_ringkasan),
            style = MaterialTheme.typography.titleMedium,
            modifier = Modifier.padding(bottom = TokenDad.Jarak.j2).semantics { heading() }
        )
        BarisRingkasan(R.drawable.abs_ikon_masuk, stringResource(R.string.abs_masuk), masuk)
        HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant)
        BarisRingkasan(R.drawable.abs_ikon_pulang, stringResource(R.string.abs_pulang), pulang)
    }
}

@Composable
private fun BarisRingkasan(ikon: Int, label: String, catatan: CatatanAbsen?) {
    Row(
        Modifier.fillMaxWidth().padding(vertical = TokenDad.Jarak.j3),
        horizontalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j3),
        verticalAlignment = Alignment.CenterVertically
    ) {
        Icon(painterResource(ikon), contentDescription = null, tint = MaterialTheme.colorScheme.onSurfaceVariant)
        Column(Modifier.weight(1f)) {
            Text(label, style = MaterialTheme.typography.bodyLarge)
            catatan?.let { Keterangan(namaLokasi(it.lokasi)) }
        }
        catatan?.terlambatMenit?.let {
            ChipWarna(stringResource(R.string.abs_terlambat_menit, it), WarnaStatusDad.menunggu)
        }
        Text(
            catatan?.let { jamWib(it.waktu) } ?: stringResource(R.string.abs_kosong_nilai),
            style = MaterialTheme.typography.titleMedium
        )
    }
}

@Composable
internal fun namaLokasi(lokasi: LokasiAbsen): String {
    val spk = lokasi.spkNomor
    return if (lokasi.jenis == JenisLokasiAbsen.PROYEK && spk != null) {
        stringResource(R.string.abs_riwayat_proyek, spk)
    } else {
        lokasi.nama
    }
}
