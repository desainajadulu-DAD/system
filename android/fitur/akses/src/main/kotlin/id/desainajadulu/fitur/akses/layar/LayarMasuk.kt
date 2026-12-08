package id.desainajadulu.fitur.akses.layar

import androidx.activity.compose.BackHandler
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.input.KeyboardType
import id.desainajadulu.core.desain.komponen.KolomTeks
import id.desainajadulu.core.desain.komponen.TombolTeks
import id.desainajadulu.core.desain.komponen.TombolUtama
import id.desainajadulu.fitur.akses.PesanAkses
import id.desainajadulu.fitur.akses.ProsesAkses
import id.desainajadulu.fitur.akses.R

/**
 * Layar masuk dengan nomor HP dan kata sandi (AKS-02). [alasan] tampil di atas formulir bila pengguna
 * dikeluarkan, misalnya sesi dicabut Owner. Tombol kembali HP menutup aplikasi (layar akar).
 */
@Composable
internal fun LayarMasuk(
    alasan: PesanAkses?,
    proses: ProsesAkses,
    isian: IsianAksesViewModel,
    onMasuk: (nomorHp: String, kataSandi: String) -> Unit
) {
    val kirim = { if (isian.periksaMasuk()) onMasuk(isian.nomorRapi(), isian.kataSandi.text.toString()) }
    KerangkaLayarAkses(
        judul = stringResource(R.string.akses_judul_masuk),
        keterangan = stringResource(R.string.akses_keterangan_masuk)
    ) {
        alasan?.let { KotakPesan(teksPesan(it)) }
        KolomTeks(
            status = isian.nomorHp,
            label = stringResource(R.string.akses_nomor_hp),
            modifier = Modifier.fillMaxWidth(),
            petunjuk = stringResource(R.string.akses_nomor_hp_petunjuk),
            pesanGalat = isian.galatNomor?.let { stringResource(it) },
            aktif = !proses.sedangMemproses,
            ikonDepan = painterResource(R.drawable.akses_ikon_hp),
            opsiKeyboard = KeyboardOptions(keyboardType = KeyboardType.Phone, imeAction = ImeAction.Next)
        )
        KolomSandi(
            status = isian.kataSandi,
            label = stringResource(R.string.akses_kata_sandi),
            pesanGalat = isian.galatSandi?.let { stringResource(it) },
            aktif = !proses.sedangMemproses
        )
        proses.galat?.let { TeksGalat(teksPesan(it)) }
        TombolUtama(
            teks = stringResource(R.string.akses_tombol_masuk),
            onKlik = kirim,
            modifier = Modifier.fillMaxWidth(),
            memuat = proses.sedangMemproses
        )
    }
}

/** Kode verifikasi dua langkah untuk Owner dan Manager (AKS-03). Tombol kembali kembali ke layar masuk. */
@Composable
internal fun LayarDuaLangkah(
    proses: ProsesAkses,
    isian: IsianAksesViewModel,
    onVerifikasi: (kode: String) -> Unit,
    onBatal: () -> Unit
) {
    BackHandler(onBack = onBatal)
    KerangkaLayarAkses(
        judul = stringResource(R.string.akses_judul_dua_langkah),
        kepala = { IkonKepalaAkses(painterResource(R.drawable.akses_ikon_hp)) },
        keterangan = stringResource(R.string.akses_keterangan_dua_langkah)
    ) {
        KolomTeks(
            status = isian.kode,
            label = stringResource(R.string.akses_kode),
            modifier = Modifier.fillMaxWidth(),
            petunjuk = stringResource(R.string.akses_kode_petunjuk),
            pesanGalat = isian.galatKode?.let { stringResource(it) },
            aktif = !proses.sedangMemproses,
            saringanMasukan = SaringanKode
        )
        proses.galat?.let { TeksGalat(teksPesan(it)) }
        TombolUtama(
            teks = stringResource(R.string.akses_tombol_verifikasi),
            onKlik = { if (isian.periksaKode()) onVerifikasi(isian.kode.text.toString()) },
            modifier = Modifier.fillMaxWidth(),
            memuat = proses.sedangMemproses
        )
        TombolTeks(
            teks = stringResource(R.string.akses_kembali_ke_masuk),
            onKlik = onBatal,
            modifier = Modifier.align(Alignment.CenterHorizontally),
            aktif = !proses.sedangMemproses
        )
    }
}
