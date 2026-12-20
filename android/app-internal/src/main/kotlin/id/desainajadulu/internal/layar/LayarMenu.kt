package id.desainajadulu.internal.layar

import androidx.activity.compose.BackHandler
import androidx.annotation.DrawableRes
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.SnackbarHostState
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.unit.dp
import id.desainajadulu.core.data.SumberData
import id.desainajadulu.core.data.akses.Pengguna
import id.desainajadulu.core.desain.TokenDad
import id.desainajadulu.core.desain.komponen.AvatarInisial
import id.desainajadulu.core.desain.komponen.BilahAtas
import id.desainajadulu.core.desain.komponen.DialogKonfirmasi
import id.desainajadulu.core.desain.komponen.KartuDad
import id.desainajadulu.core.desain.komponen.TandaLogoDad
import id.desainajadulu.core.desain.komponen.VisualSnackbarDad
import id.desainajadulu.core.umum.formatTanggal
import id.desainajadulu.internal.R
import id.desainajadulu.internal.data.ModulData
import id.desainajadulu.internal.navigasi.PERAN_KELOLA_PENAWARAN
import id.desainajadulu.internal.navigasi.PERAN_LAPORAN_KASIR
import id.desainajadulu.internal.navigasi.PERAN_LIHAT_KATALOG
import id.desainajadulu.internal.navigasi.PERAN_LIHAT_PELANGGAN
import id.desainajadulu.internal.navigasi.PERAN_VERIFIKASI_PEMBAYARAN
import id.desainajadulu.internal.navigasi.PeranInternal
import java.time.Instant
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch

/** Batas lebar tombol di layar lebar (tablet), sama dengan lebar formulir layar akses. */
private val LEBAR_TOMBOL_MAKSIMAL = 480.dp

/** Penanda uji kepala profil di layar Lainnya. */
internal const val TAG_KARTU_AKUN = "kartu_akun"

/** Penanda uji avatar di kepala profil. */
internal const val TAG_AVATAR_PROFIL = "avatar_profil"
private val TINGGI_BARIS = 56.dp

/** Jeda tekan kembali kedua di Beranda agar aplikasi keluar. */
const val JEDA_KELUAR_MS = 2_000L

/** Beranda: tekan kembali sekali menampilkan pesan, tekan lagi dalam [JEDA_KELUAR_MS] menutup aplikasi. */
@Composable
fun LayarBeranda(sekarang: Instant, statusSnackbar: SnackbarHostState, onKeluar: () -> Unit) {
    var siapKeluar by remember { mutableStateOf(false) }
    val pesan = stringResource(R.string.keluar_tekan_lagi)
    BackHandler { if (siapKeluar) onKeluar() else siapKeluar = true }
    LaunchedEffect(siapKeluar) {
        if (siapKeluar) {
            // Snackbar lain ditutup dulu agar petunjuk keluar tidak mengantre lalu batal sebelum tampil.
            statusSnackbar.currentSnackbarData?.dismiss()
            val tampil = launch { statusSnackbar.showSnackbar(VisualSnackbarDad(pesan)) }
            delay(JEDA_KELUAR_MS)
            tampil.cancel()
            siapKeluar = false
        }
    }
    Box(
        Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(16.dp),
        contentAlignment = Alignment.Center
    ) {
        KartuDad(Modifier.widthIn(max = LEBAR_TOMBOL_MAKSIMAL), jarakIsi = TokenDad.Jarak.j5) {
            TandaLogoDad(ukuran = 56.dp, dekoratif = true)
            Text(
                stringResource(R.string.sambutan_judul),
                modifier = Modifier.padding(vertical = 12.dp).semantics { heading() },
                style = MaterialTheme.typography.headlineSmall,
                color = MaterialTheme.colorScheme.onSurface
            )
            Text(stringResource(R.string.sambutan_keterangan), style = MaterialTheme.typography.bodyLarge)
            HorizontalDivider(Modifier.padding(vertical = 16.dp), color = MaterialTheme.colorScheme.outlineVariant)
            Text(
                stringResource(R.string.sambutan_tanggal, formatTanggal(sekarang)),
                style = MaterialTheme.typography.labelLarge,
                color = MaterialTheme.colorScheme.primary
            )
        }
    }
}

/** Layar awal menu yang isinya dibuat di task fitur berikutnya. */
@Composable
fun LayarSegera(judul: String, keterangan: String) {
    Column(Modifier.fillMaxSize()) {
        BilahAtas(judul = judul)
        KartuDad(Modifier.widthIn(max = LEBAR_TOMBOL_MAKSIMAL).padding(TokenDad.Jarak.j4)) {
            Icon(painterResource(R.drawable.ikon_produksi), null, tint = MaterialTheme.colorScheme.primary)
            Text(keterangan, Modifier.padding(top = 12.dp), style = MaterialTheme.typography.bodyLarge)
        }
    }
}

/**
 * Menu Lainnya: akun yang sedang masuk dan tombol keluar dari akun. Keluar menghapus sesi, PIN, dan sidik jari
 * di HP ini, jadi selalu dikonfirmasi dulu. [peran] `null` berarti kode peran belum dikenal aplikasi.
 */
@Composable
fun LayarLainnya(
    pengguna: Pengguna,
    peran: PeranInternal?,
    onKeluarAkun: () -> Unit,
    onBukaAsisten: () -> Unit = {},
    onBukaPelanggan: () -> Unit = {},
    onBukaKatalog: () -> Unit = {},
    onBukaLaporanKasir: () -> Unit = {},
    onBukaInquiryBaru: () -> Unit = {},
    onBukaVerifikasiPembayaran: () -> Unit = {},
    onBukaAbsensi: () -> Unit = {}
) {
    var tanyaKeluar by rememberSaveable { mutableStateOf(false) }
    Column(Modifier.fillMaxSize().verticalScroll(rememberScrollState())) {
        BilahAtas(judul = stringResource(R.string.menu_lainnya))
        Column(Modifier.padding(horizontal = TokenDad.Jarak.j4).widthIn(max = LEBAR_TOMBOL_MAKSIMAL)) {
            KartuDad(Modifier.fillMaxWidth()) {
                KepalaProfil(
                    nama = pengguna.nama,
                    peran = peran?.let { stringResource(it.label) } ?: pengguna.peran
                )
            }
            HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant)
            // TASK-073 belum menyediakan penyimpanan absensi di server.
            if (peran != null && ModulData.konfigurasiBuild().sumber == SumberData.CONTOH) {
                JudulBagian(stringResource(R.string.lainnya_kehadiran))
                BarisMenu(R.drawable.ikon_absensi, stringResource(R.string.lainnya_absensi), onBukaAbsensi)
            }
            // Katalog untuk peran yang boleh membaca master produk di server; pelanggan untuk Owner, Manager
            // (hanya melihat, keputusan N33), dan Admin.
            if (peran in PERAN_LIHAT_KATALOG || peran in PERAN_LIHAT_PELANGGAN) {
                JudulBagian(stringResource(R.string.lainnya_data))
            }
            if (peran in PERAN_LIHAT_KATALOG) {
                BarisMenu(R.drawable.ikon_katalog, stringResource(R.string.lainnya_katalog), onBukaKatalog)
            }
            if (peran in PERAN_LIHAT_PELANGGAN) {
                BarisMenu(R.drawable.ikon_pelanggan, stringResource(R.string.lainnya_pelanggan), onBukaPelanggan)
            }
            // Inquiry dan penawaran dibuat Owner dan Admin (TASK-039; matriks PNW di migrasi 0005).
            if (peran in PERAN_KELOLA_PENAWARAN) {
                JudulBagian(stringResource(R.string.lainnya_penjualan))
                BarisMenu(R.drawable.ikon_pesanan, stringResource(R.string.lainnya_inquiry_baru), onBukaInquiryBaru)
            }
            BagianKeuanganDanLaporan(peran, onBukaVerifikasiPembayaran, onBukaLaporanKasir)
            // Asisten AI hanya untuk Owner (keputusan N22); peran lain menunggu keputusan Owner.
            if (peran == PeranInternal.OWNER) {
                JudulBagian(stringResource(R.string.lainnya_alat_owner))
                BarisMenu(R.drawable.ikon_asisten, stringResource(R.string.lainnya_asisten), onBukaAsisten)
            }
            Text(
                text = stringResource(R.string.lainnya_akun),
                modifier =
                Modifier.padding(top = TokenDad.Jarak.j5, bottom = TokenDad.Jarak.j2).semantics { heading() },
                style = MaterialTheme.typography.labelLarge,
                color = MaterialTheme.colorScheme.onSurfaceVariant
            )
            BarisKeluar(onKlik = { tanyaKeluar = true })
        }
    }
    if (tanyaKeluar) {
        DialogKonfirmasi(
            judul = stringResource(R.string.lainnya_keluar_judul),
            isi = stringResource(R.string.lainnya_keluar_isi),
            teksKonfirmasi = stringResource(R.string.lainnya_keluar_konfirmasi),
            onKonfirmasi = {
                tanyaKeluar = false
                onKeluarAkun()
            },
            onTutup = { tanyaKeluar = false }
        )
    }
}

/**
 * Verifikasi pembayaran (TASK-041, hak BYR SETUJUI) dan laporan harian kasir (TASK-119, N44): keduanya hanya untuk
 * Owner dan Manager.
 */
@Composable
private fun BagianKeuanganDanLaporan(
    peran: PeranInternal?,
    onBukaVerifikasi: () -> Unit,
    onBukaLaporanKasir: () -> Unit
) {
    if (peran in PERAN_VERIFIKASI_PEMBAYARAN) {
        JudulBagian(stringResource(R.string.lainnya_keuangan))
        BarisMenu(R.drawable.ikon_kasir, stringResource(R.string.lainnya_verifikasi_pembayaran), onBukaVerifikasi)
    }
    if (peran in PERAN_LAPORAN_KASIR) {
        JudulBagian(stringResource(R.string.lainnya_laporan))
        BarisMenu(R.drawable.ikon_laporan, stringResource(R.string.lainnya_laporan_kasir), onBukaLaporanKasir)
    }
}

/** Kepala profil (pola profil Jetchat, compose-samples): avatar inisial, nama, dan peran. */
@Composable
private fun KepalaProfil(nama: String, peran: String) {
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .padding(vertical = TokenDad.Jarak.j2)
            .testTag(TAG_KARTU_AKUN)
            // Nama dan peran dibacakan sekali sebagai satu kesatuan.
            .semantics(mergeDescendants = true) {},
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j4)
    ) {
        AvatarInisial(nama = nama, modifier = Modifier.testTag(TAG_AVATAR_PROFIL))
        Column(verticalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j1)) {
            Text(text = nama, style = MaterialTheme.typography.titleLarge)
            Text(
                text = stringResource(R.string.lainnya_peran, peran),
                style = MaterialTheme.typography.bodyMedium,
                color = MaterialTheme.colorScheme.onSurfaceVariant
            )
        }
    }
}

/** Baris "Keluar dari akun" berwarna galat, seperti tindakan berisiko di daftar pengaturan Material 3. */
@Composable
private fun JudulBagian(teks: String) {
    Text(
        text = teks,
        modifier = Modifier.padding(top = TokenDad.Jarak.j5, bottom = TokenDad.Jarak.j2).semantics { heading() },
        style = MaterialTheme.typography.labelLarge,
        color = MaterialTheme.colorScheme.onSurfaceVariant
    )
}

@Composable
internal fun BarisMenu(@DrawableRes ikon: Int, teks: String, onKlik: () -> Unit) {
    Surface(
        onClick = onKlik,
        modifier = Modifier.fillMaxWidth().heightIn(min = TINGGI_BARIS),
        shape = MaterialTheme.shapes.medium
    ) {
        Row(
            modifier = Modifier.padding(horizontal = TokenDad.Jarak.j3),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j4)
        ) {
            Icon(painterResource(ikon), contentDescription = null, tint = MaterialTheme.colorScheme.primary)
            Text(text = teks, style = MaterialTheme.typography.bodyLarge)
        }
    }
}

@Composable
private fun BarisKeluar(onKlik: () -> Unit) {
    Surface(
        onClick = onKlik,
        modifier = Modifier.fillMaxWidth().heightIn(min = TINGGI_BARIS),
        shape = MaterialTheme.shapes.medium,
        contentColor = MaterialTheme.colorScheme.error
    ) {
        Row(
            modifier = Modifier.padding(horizontal = TokenDad.Jarak.j3),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j4)
        ) {
            Icon(painterResource(R.drawable.ikon_keluar), contentDescription = null)
            Text(text = stringResource(R.string.lainnya_keluar), style = MaterialTheme.typography.bodyLarge)
        }
    }
}
