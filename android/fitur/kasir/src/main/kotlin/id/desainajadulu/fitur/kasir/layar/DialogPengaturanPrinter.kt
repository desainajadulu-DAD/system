package id.desainajadulu.fitur.kasir.layar

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.selection.selectable
import androidx.compose.foundation.selection.selectableGroup
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.FilterChip
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.RadioButton
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.Role
import androidx.lifecycle.compose.LifecycleResumeEffect
import id.desainajadulu.core.desain.TokenDad
import id.desainajadulu.core.desain.komponen.TombolTeks
import id.desainajadulu.core.printer.LebarKertas
import id.desainajadulu.core.printer.izinBluetoothDiperlukan
import id.desainajadulu.fitur.kasir.R

/**
 * Pilih printer yang sudah dipasangkan dan lebar kertas. Pemasangan (pairing) dilakukan di pengaturan Bluetooth
 * HP, jadi aplikasi tidak perlu izin pemindaian (keputusan N37). Daftar disegarkan saat kasir kembali dari sana.
 */
@Composable
internal fun DialogPengaturanPrinter(
    atur: AturPrinter,
    model: CetakStrukViewModel,
    onBukaBluetooth: () -> Unit,
    onMintaIzin: () -> Unit
) {
    LifecycleResumeEffect(model) {
        model.segarkanPerangkat()
        onPauseOrDispose { }
    }
    AlertDialog(
        onDismissRequest = model::tutupPengaturan,
        title = { Text(stringResource(R.string.kasir_printer_judul)) },
        text = {
            Column(
                Modifier.verticalScroll(rememberScrollState()),
                verticalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j2)
            ) {
                Text(stringResource(R.string.kasir_printer_lebar), style = MaterialTheme.typography.labelLarge)
                Row(horizontalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j2)) {
                    LebarKertas.entries.forEach { lebar ->
                        FilterChip(
                            selected = atur.lebar == lebar,
                            onClick = { model.pilihLebar(lebar) },
                            label = { Text(lebar.label) }
                        )
                    }
                }
                Text(stringResource(R.string.kasir_printer_daftar), style = MaterialTheme.typography.labelLarge)
                DaftarPerangkat(atur, model)
                if (izinBluetoothDiperlukan().isNotEmpty() && atur.perangkat.isEmpty()) {
                    TombolTeks(teks = stringResource(R.string.kasir_printer_izinkan), onKlik = onMintaIzin)
                }
                TombolTeks(teks = stringResource(R.string.kasir_printer_buka_pengaturan), onKlik = onBukaBluetooth)
            }
        },
        confirmButton = {
            TombolTeks(
                teks = stringResource(R.string.kasir_printer_simpan),
                onKlik = model::simpanPengaturan,
                aktif = atur.terpilih != null
            )
        },
        dismissButton = {
            TombolTeks(teks = stringResource(R.string.kasir_printer_batal), onKlik = model::tutupPengaturan)
        }
    )
}

@Composable
private fun DaftarPerangkat(atur: AturPrinter, model: CetakStrukViewModel) {
    if (atur.perangkat.isEmpty()) {
        Text(
            stringResource(R.string.kasir_printer_kosong),
            style = MaterialTheme.typography.bodyMedium,
            color = MaterialTheme.colorScheme.onSurfaceVariant
        )
        return
    }
    Column(Modifier.selectableGroup()) {
        atur.perangkat.forEach { p ->
            val dipilih = atur.terpilih?.alamat == p.alamat
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .selectable(selected = dipilih, onClick = { model.pilihPerangkat(p) }, role = Role.RadioButton),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j2)
            ) {
                RadioButton(selected = dipilih, onClick = null)
                Column {
                    Text(p.nama, style = MaterialTheme.typography.bodyLarge)
                    Text(
                        p.alamat,
                        style = MaterialTheme.typography.bodySmall,
                        color = MaterialTheme.colorScheme.onSurfaceVariant
                    )
                }
            }
        }
    }
}
