package id.desainajadulu.fitur.kasir.layar

import android.content.ActivityNotFoundException
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.provider.Settings
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.LiveRegionMode
import androidx.compose.ui.semantics.liveRegion
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.style.TextAlign
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewmodel.compose.viewModel
import androidx.lifecycle.viewmodel.initializer
import androidx.lifecycle.viewmodel.viewModelFactory
import id.desainajadulu.core.desain.TokenDad
import id.desainajadulu.core.desain.komponen.TombolKedua
import id.desainajadulu.core.desain.komponen.TombolTeks
import id.desainajadulu.core.printer.GagalCetak
import id.desainajadulu.core.printer.HasilCetak
import id.desainajadulu.core.printer.PenyimpanPrinterAndroid
import id.desainajadulu.core.printer.PrinterBluetoothAndroid
import id.desainajadulu.core.printer.izinBluetoothDiperlukan
import id.desainajadulu.fitur.kasir.R
import id.desainajadulu.fitur.kasir.model.LabelStruk
import id.desainajadulu.fitur.kasir.model.MetodeBayar
import id.desainajadulu.fitur.kasir.model.keStruk

private const val PAKET_WHATSAPP = "com.whatsapp"

/** Ekstra WhatsApp untuk membuka percakapan nomor tertentu langsung. */
private const val EKSTRA_JID_WHATSAPP = "jid"

/** ViewModel cetak dengan printer Bluetooth dan penyimpan pilihan printer milik HP ini. */
@Composable
internal fun modelCetak(): CetakStrukViewModel {
    val aplikasi = LocalContext.current.applicationContext
    return viewModel(
        factory = viewModelFactory {
            initializer { CetakStrukViewModel(PrinterBluetoothAndroid(aplikasi), PenyimpanPrinterAndroid(aplikasi)) }
        }
    )
}

/**
 * Tombol cetak struk, status printer, pesan gagal dengan cetak ulang, dan kirim struk lewat WhatsApp
 * sebagai cadangan (KSR-04). Izin Bluetooth diminta tepat sebelum dibutuhkan.
 */
@Composable
internal fun KontrolCetakStruk(
    transaksi: TransaksiSelesai,
    namaKasir: String?,
    onPesan: (String) -> Unit,
    model: CetakStrukViewModel
) {
    val keadaan by model.keadaan.collectAsStateWithLifecycle()
    val konteks = LocalContext.current
    val struk = transaksi.keStruk(namaKasir, labelStruk(transaksi))
    val mintaIzin = pemintaIzin { model.segarkanPerangkat() }
    val denganIzin: (() -> Unit) -> Unit = { aksi ->
        if (adaIzinBluetooth(konteks)) aksi() else mintaIzin(aksi)
    }
    val pesanBerhasil = stringResource(R.string.kasir_cetak_berhasil)
    LaunchedEffect(keadaan.hasil) { if (keadaan.hasil == HasilCetak.Berhasil) onPesan(pesanBerhasil) }

    Column(
        modifier = Modifier.fillMaxWidth(),
        horizontalAlignment = Alignment.CenterHorizontally,
        verticalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j2)
    ) {
        val gagal = keadaan.hasil as? HasilCetak.Gagal
        TombolKedua(
            teks = stringResource(if (gagal != null) R.string.kasir_cetak_ulang else R.string.kasir_cetak_struk),
            onKlik = { denganIzin { model.cetak(struk) } },
            memuat = keadaan.mencetak,
            modifier = Modifier.fillMaxWidth()
        )
        if (gagal != null) PesanGagalCetak(gagal.alasan)
        val pilihan = keadaan.pilihan
        Text(
            pilihan.perangkat?.let { stringResource(R.string.kasir_printer_terpilih, it.nama, pilihan.lebar.label) }
                ?: stringResource(R.string.kasir_printer_belum),
            style = MaterialTheme.typography.bodySmall,
            color = MaterialTheme.colorScheme.onSurfaceVariant
        )
        TombolTeks(teks = stringResource(R.string.kasir_printer_ganti), onKlik = { denganIzin(model::bukaPengaturan) })
        val pesanWaGagal = stringResource(R.string.kasir_whatsapp_gagal)
        TombolTeks(
            teks = stringResource(R.string.kasir_kirim_whatsapp),
            onKlik = {
                if (!kirimWhatsapp(konteks, model.teks(struk), transaksi.pelanggan?.whatsapp)) onPesan(pesanWaGagal)
            }
        )
    }
    keadaan.atur?.let { atur ->
        DialogPengaturanPrinter(
            atur = atur,
            model = model,
            onBukaBluetooth = { bukaPengaturanBluetooth(konteks) },
            onMintaIzin = { mintaIzin {} }
        )
    }
}

@Composable
private fun PesanGagalCetak(alasan: GagalCetak) {
    val pesan = when (alasan) {
        GagalCetak.TIDAK_ADA_BLUETOOTH -> R.string.kasir_cetak_tidak_ada_bluetooth
        GagalCetak.BLUETOOTH_MATI -> R.string.kasir_cetak_bluetooth_mati
        GagalCetak.TANPA_IZIN -> R.string.kasir_cetak_tanpa_izin
        GagalCetak.BELUM_DIPILIH -> R.string.kasir_cetak_belum_dipilih
        GagalCetak.TIDAK_TERSAMBUNG -> R.string.kasir_cetak_tidak_tersambung
    }
    Column(
        Modifier.fillMaxWidth().semantics(mergeDescendants = true) { liveRegion = LiveRegionMode.Polite },
        horizontalAlignment = Alignment.CenterHorizontally
    ) {
        Text(
            stringResource(pesan),
            style = MaterialTheme.typography.bodyMedium,
            color = MaterialTheme.colorScheme.error,
            textAlign = TextAlign.Center
        )
        Text(
            stringResource(R.string.kasir_cetak_tersimpan),
            style = MaterialTheme.typography.bodySmall,
            color = MaterialTheme.colorScheme.onSurfaceVariant,
            textAlign = TextAlign.Center
        )
    }
}

@Composable
private fun labelStruk(t: TransaksiSelesai): LabelStruk {
    val tunai = t.metode == MetodeBayar.TUNAI
    return LabelStruk(
        metode = labelMetode(t.metode),
        kembalian = stringResource(R.string.kasir_kembalian),
        status = stringResource(if (tunai) R.string.kasir_struk_lunas else R.string.kasir_struk_menunggu),
        penutup = stringResource(R.string.kasir_struk_penutup)
    )
}

/** Meminta izin Bluetooth lalu menjalankan aksi yang tertunda bila diizinkan. */
@Composable
private fun pemintaIzin(setelahDiizinkan: () -> Unit): (() -> Unit) -> Unit {
    val tertunda = remember { AksiTertunda() }
    val peluncur = rememberLauncherForActivityResult(ActivityResultContracts.RequestMultiplePermissions()) { hasil ->
        if (hasil.values.all { it }) {
            setelahDiizinkan()
            tertunda.aksi?.invoke()
        }
        tertunda.aksi = null
    }
    return { aksi ->
        tertunda.aksi = aksi
        peluncur.launch(izinBluetoothDiperlukan().toTypedArray())
    }
}

/** Aksi yang menunggu jawaban izin; disimpan di luar state karena tidak memengaruhi tampilan. */
private class AksiTertunda(var aksi: (() -> Unit)? = null)

private fun adaIzinBluetooth(konteks: Context): Boolean = izinBluetoothDiperlukan().all {
    konteks.checkSelfPermission(it) == PackageManager.PERMISSION_GRANTED
}

private fun bukaPengaturanBluetooth(konteks: Context) {
    runCatching { konteks.startActivity(Intent(Settings.ACTION_BLUETOOTH_SETTINGS)) }
}

/**
 * WhatsApp lebih dulu, langsung ke percakapan pelanggan bila [nomor] (`628…`) ada (TASK-114); bila WhatsApp tidak
 * terpasang, pilihan aplikasi berbagi lain. `false` bila tidak ada sama sekali.
 */
private fun kirimWhatsapp(konteks: Context, teks: String, nomor: String?): Boolean {
    val kirim = Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_TEXT, teks)
    return try {
        val keWhatsapp = Intent(kirim).setPackage(PAKET_WHATSAPP)
        nomor?.let { keWhatsapp.putExtra(EKSTRA_JID_WHATSAPP, "$it@s.whatsapp.net") }
        konteks.startActivity(keWhatsapp)
        true
    } catch (_: ActivityNotFoundException) {
        runCatching { konteks.startActivity(Intent.createChooser(kirim, null)) }.isSuccess
    }
}
