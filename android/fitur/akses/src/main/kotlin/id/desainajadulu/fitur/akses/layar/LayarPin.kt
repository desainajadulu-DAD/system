package id.desainajadulu.fitur.akses.layar

import androidx.activity.compose.BackHandler
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.unit.dp
import id.desainajadulu.core.desain.komponen.AvatarInisial
import id.desainajadulu.core.desain.komponen.DialogKonfirmasi
import id.desainajadulu.core.desain.komponen.TombolTeks
import id.desainajadulu.core.desain.komponen.TombolUtama
import id.desainajadulu.fitur.akses.HasilBiometrik
import id.desainajadulu.fitur.akses.KeadaanAkses
import id.desainajadulu.fitur.akses.KodeAkses
import id.desainajadulu.fitur.akses.PemintaBiometrik
import id.desainajadulu.fitur.akses.PesanAkses
import id.desainajadulu.fitur.akses.ProsesAkses
import id.desainajadulu.fitur.akses.R
import id.desainajadulu.fitur.akses.TeksBiometrik

private val UKURAN_AVATAR_KUNCI = 72.dp

/** Penanda uji avatar di layar kunci. */
internal const val TAG_AVATAR_KUNCI = "avatar_kunci"

/**
 * Membuat PIN 6 angka dalam dua langkah (buat, lalu ulangi). Tombol kembali di langkah kedua kembali ke
 * langkah pertama; di langkah pertama menutup aplikasi dan sesi tanpa PIN dihapus saat aplikasi dibuka lagi.
 */
@Composable
internal fun LayarBuatPin(proses: ProsesAkses, isian: IsianAksesViewModel, onSimpan: (pin: String) -> Unit) {
    val ulangi = isian.pinPertama != null
    BackHandler(enabled = ulangi && !proses.sedangMemproses) { isian.ulangiBuatPin() }
    KerangkaLayarAkses(
        judul = stringResource(if (ulangi) R.string.akses_judul_ulangi_pin else R.string.akses_judul_buat_pin),
        keterangan =
        stringResource(if (ulangi) R.string.akses_keterangan_ulangi_pin else R.string.akses_keterangan_buat_pin)
    ) {
        isian.galatPin?.let { TeksGalat(stringResource(it)) }
        proses.galat?.let { TeksGalat(teksPesan(it)) }
        PapanPin(
            pin = isian.pin,
            onUbah = { isian.ketikPinBaru(it, onSimpan) },
            aktif = !proses.sedangMemproses
        )
    }
}

/** Tawaran membuka aplikasi dengan sidik jari setelah PIN dibuat. Tombol kembali sama dengan "Nanti saja". */
@Composable
internal fun LayarTawarBiometrik(proses: ProsesAkses, peminta: PemintaBiometrik, onPilih: (aktif: Boolean) -> Unit) {
    var pesanGagal by rememberSaveable { mutableStateOf<String?>(null) }
    val teks =
        TeksBiometrik(
            judul = stringResource(R.string.akses_biometrik_judul_aktifkan),
            subjudul = stringResource(R.string.akses_biometrik_subjudul),
            tombolBatal = stringResource(R.string.akses_biometrik_batal)
        )
    BackHandler(enabled = !proses.sedangMemproses) { onPilih(false) }
    KerangkaLayarAkses(
        judul = stringResource(R.string.akses_judul_tawar_biometrik),
        kepala = { IkonKepalaAkses(painterResource(R.drawable.akses_ikon_sidik_jari)) },
        keterangan = stringResource(R.string.akses_keterangan_tawar_biometrik)
    ) {
        pesanGagal?.let { TeksGalat(it) }
        TombolUtama(
            teks = stringResource(R.string.akses_aktifkan_biometrik),
            onKlik = {
                pesanGagal = null
                peminta.minta(teks) { hasil ->
                    when (hasil) {
                        HasilBiometrik.Berhasil -> onPilih(true)
                        HasilBiometrik.Dibatalkan -> Unit
                        is HasilBiometrik.Gagal -> pesanGagal = hasil.pesan
                    }
                }
            },
            modifier = Modifier.fillMaxWidth(),
            memuat = proses.sedangMemproses
        )
        TombolTeks(
            teks = stringResource(R.string.akses_nanti_saja),
            onKlik = { onPilih(false) },
            modifier = Modifier.align(Alignment.CenterHorizontally),
            aktif = !proses.sedangMemproses
        )
    }
}

/**
 * Layar kunci saat aplikasi dibuka lagi: PIN atau sidik jari (AKS-02). Bila sidik jari aktif, dialognya muncul
 * sekali secara otomatis. Tombol kembali HP menutup aplikasi.
 */
@Composable
internal fun LayarBukaKunci(
    keadaan: KeadaanAkses.Terkunci,
    proses: ProsesAkses,
    isian: IsianAksesViewModel,
    peminta: PemintaBiometrik,
    aksi: AksiBukaKunci
) {
    var pesanGagal by rememberSaveable { mutableStateOf<String?>(null) }
    var sudahDitawarkan by rememberSaveable { mutableStateOf(false) }
    var tanyaLupaPin by rememberSaveable { mutableStateOf(false) }
    val teks = TeksBiometrik(
        stringResource(R.string.akses_biometrik_judul),
        stringResource(R.string.akses_biometrik_subjudul),
        stringResource(R.string.akses_biometrik_pakai_pin)
    )
    val mintaBiometrik = {
        pesanGagal = null
        peminta.minta(teks) { hasil ->
            when (hasil) {
                HasilBiometrik.Berhasil -> aksi.bukaDenganBiometrik()
                HasilBiometrik.Dibatalkan -> Unit
                is HasilBiometrik.Gagal -> pesanGagal = hasil.pesan
            }
        }
    }
    LaunchedEffect(keadaan.biometrikAktif) {
        if (keadaan.biometrikAktif && !sudahDitawarkan) {
            sudahDitawarkan = true
            mintaBiometrik()
        }
    }
    KerangkaLayarAkses(
        judul = stringResource(R.string.akses_judul_buka, keadaan.pengguna.nama),
        keterangan = stringResource(R.string.akses_keterangan_buka),
        kepala = { AvatarKunci(keadaan.pengguna.nama) },
        rataTengah = true
    ) {
        GalatBukaKunci(proses.galat, keadaan.sisaPercobaan, pesanGagal)
        PapanPin(
            pin = isian.pin,
            onUbah = {
                aksi.hapusGalat()
                isian.ketikPin(it, aksi::bukaDenganPin)
            },
            aktif = !proses.sedangMemproses,
            onBiometrik = mintaBiometrik.takeIf { keadaan.biometrikAktif }
        )
        TombolTeks(
            teks = stringResource(R.string.akses_lupa_pin),
            onKlik = { tanyaLupaPin = true },
            modifier = Modifier.align(Alignment.CenterHorizontally)
        )
    }
    if (tanyaLupaPin) {
        DialogLupaPin(
            onKonfirmasi = {
                tanyaLupaPin = false
                aksi.lupaPin()
            },
            onTutup = { tanyaLupaPin = false }
        )
    }
}

/** Avatar inisial pengguna di kepala layar kunci. */
@Composable
private fun AvatarKunci(nama: String) {
    AvatarInisial(nama = nama, modifier = Modifier.testTag(TAG_AVATAR_KUNCI), ukuran = UKURAN_AVATAR_KUNCI)
}

/** Konfirmasi "Lupa PIN": sesi di HP dihapus dan pengguna masuk lagi dengan kata sandi. */
@Composable
private fun DialogLupaPin(onKonfirmasi: () -> Unit, onTutup: () -> Unit) {
    DialogKonfirmasi(
        judul = stringResource(R.string.akses_lupa_pin_judul),
        isi = stringResource(R.string.akses_lupa_pin_isi),
        teksKonfirmasi = stringResource(R.string.akses_lupa_pin_konfirmasi),
        onKonfirmasi = onKonfirmasi,
        onTutup = onTutup
    )
}

/** Satu pesan galat layar kunci: PIN salah dengan sisa percobaan, galat lain, atau galat sidik jari. */
@Composable
private fun GalatBukaKunci(galat: PesanAkses?, sisaPercobaan: Int, pesanBiometrik: String?) {
    when {
        galat?.kode == KodeAkses.PIN_SALAH ->
            TeksGalat(stringResource(R.string.akses_pin_salah, sisaPercobaan), rataTengah = true)
        galat != null -> TeksGalat(teksPesan(galat), rataTengah = true)
        pesanBiometrik != null -> TeksGalat(pesanBiometrik, rataTengah = true)
    }
}

/** Aksi layar kunci, dipisah agar daftar parameter layar tetap pendek. */
internal interface AksiBukaKunci {
    fun bukaDenganPin(pin: String)

    fun bukaDenganBiometrik()

    fun lupaPin()

    fun hapusGalat()
}
