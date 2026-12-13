package id.desainajadulu.fitur.pelanggan.layar

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.selection.toggleable
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.text.input.rememberTextFieldState
import androidx.compose.material3.FilterChip
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Switch
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.key
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.LiveRegionMode
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.liveRegion
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.unit.dp
import id.desainajadulu.core.desain.TokenDad
import id.desainajadulu.core.desain.komponen.KartuDad
import id.desainajadulu.core.desain.komponen.KolomTeks
import id.desainajadulu.core.desain.komponen.TombolKedua
import id.desainajadulu.core.desain.komponen.TombolTeks
import id.desainajadulu.core.umum.AlasanTanpaTitik
import id.desainajadulu.core.umum.HasilTitikMaps
import id.desainajadulu.core.umum.bacaTitikMaps
import id.desainajadulu.fitur.pelanggan.R

/** Bagian alamat (dengan titik Google Maps) dan izin pada formulir pelanggan (PLG-01). */

private val TINGGI_BARIS_IZIN = 56.dp

@Composable
internal fun BagianAlamat(keadaan: KeadaanFormulirPelanggan, model: FormulirPelangganViewModel, galat: GalatFormulir?) {
    Column(verticalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j3)) {
        Text(
            stringResource(R.string.pelanggan_bagian_alamat),
            style = MaterialTheme.typography.titleMedium,
            modifier = Modifier.semantics { heading() }
        )
        if (keadaan.isian.alamat.isEmpty()) {
            Text(
                stringResource(R.string.pelanggan_alamat_belum),
                style = MaterialTheme.typography.bodyMedium,
                color = MaterialTheme.colorScheme.onSurfaceVariant
            )
        }
        keadaan.isian.alamat.forEachIndexed { indeks, baris ->
            key(baris.kunci) {
                KartuAlamat(indeks + 1, baris, galat?.alamat?.get(baris.kunci), model)
            }
        }
        TombolKedua(
            teks = stringResource(R.string.pelanggan_tambah_alamat),
            onKlik = model::tambahAlamat,
            aktif = keadaan.bolehTambahAlamat,
            alasanNonaktif = stringResource(R.string.pelanggan_alamat_maks).takeIf { !keadaan.bolehTambahAlamat },
            modifier = Modifier.fillMaxWidth()
        )
    }
}

@Composable
private fun KartuAlamat(
    nomor: Int,
    baris: BarisAlamat,
    galat: Pair<GalatKolom?, GalatKolom?>?,
    model: FormulirPelangganViewModel
) {
    val alamat = rememberTextFieldState(baris.alamat)
    val tautan = rememberTextFieldState(baris.tautanMaps)
    Selaraskan(alamat) { t -> model.ubahAlamat(baris.kunci) { it.copy(alamat = t) } }
    Selaraskan(tautan) { t -> model.ubahAlamat(baris.kunci) { it.copy(tautanMaps = t) } }
    KartuDad(modifier = Modifier.fillMaxWidth()) {
        Column(verticalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j3)) {
            Row(verticalAlignment = Alignment.CenterVertically) {
                Text(
                    stringResource(R.string.pelanggan_alamat_ke, nomor),
                    style = MaterialTheme.typography.titleSmall,
                    modifier = Modifier.weight(1f).semantics { heading() }
                )
                TombolTeks(
                    teks = stringResource(R.string.pelanggan_hapus_alamat, nomor),
                    onKlik = { model.hapusAlamat(baris.kunci) }
                )
            }
            Row(horizontalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j2)) {
                listOf("KIRIM", "PASANG").forEach { label ->
                    FilterChip(
                        selected = baris.label == label,
                        onClick = { model.ubahAlamat(baris.kunci) { it.copy(label = label) } },
                        label = { Text(labelAlamat(label)) }
                    )
                }
            }
            KolomTeks(
                status = alamat,
                label = stringResource(R.string.pelanggan_alamat_isi),
                satuBaris = false,
                pesanGalat = galat?.first?.let { stringResource(pesanGalatKolom(it)) }
            )
            val info = infoTautan(baris.tautanMaps)
            KolomTeks(
                status = tautan,
                label = stringResource(R.string.pelanggan_tautan_maps),
                opsiKeyboard = KeyboardOptions(keyboardType = KeyboardType.Uri),
                petunjuk = "https://maps.google.com/…",
                // Tautan yang bukan Google Maps langsung ditandai, tidak menunggu Simpan.
                pesanGalat = info.second ?: galat?.second?.let { stringResource(pesanGalatKolom(it)) },
                berhasil = bacaTitikMaps(baris.tautanMaps) is HasilTitikMaps.Ada
            )
            info.first?.let {
                Text(
                    it,
                    style = MaterialTheme.typography.bodySmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                    modifier = Modifier.semantics { liveRegion = LiveRegionMode.Polite }
                )
            }
        }
    }
}

/** Keterangan di bawah kolom tautan Maps: titik yang terbaca, atau cara mendapatkan tautan yang benar. */
@Composable
private fun infoTautan(tautan: String): Pair<String?, String?> {
    if (tautan.isBlank()) return stringResource(R.string.pelanggan_tautan_petunjuk_kosong) to null
    return when (val hasil = bacaTitikMaps(tautan)) {
        is HasilTitikMaps.Ada ->
            stringResource(
                R.string.pelanggan_titik_terbaca,
                hasil.titik.lintang.toString(),
                hasil.titik.bujur.toString()
            ) to
                null
        is HasilTitikMaps.TanpaTitik -> when (hasil.alasan) {
            AlasanTanpaTitik.BUKAN_TAUTAN,
            AlasanTanpaTitik.BUKAN_GOOGLE_MAPS -> null to stringResource(pesanTanpaTitik(hasil.alasan))
            else -> stringResource(R.string.pelanggan_tautan_disimpan, stringResource(pesanTanpaTitik(hasil.alasan))) to
                null
        }
    }
}

@Composable
internal fun BagianIzin(promosi: Boolean, portofolio: Boolean, model: FormulirPelangganViewModel) {
    Column(verticalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j2)) {
        Text(
            stringResource(R.string.pelanggan_bagian_izin),
            style = MaterialTheme.typography.titleMedium,
            modifier = Modifier.semantics { heading() }
        )
        Text(
            stringResource(R.string.pelanggan_izin_keterangan),
            style = MaterialTheme.typography.bodyMedium,
            color = MaterialTheme.colorScheme.onSurfaceVariant
        )
        BarisIzin(
            judul = stringResource(R.string.pelanggan_izin_promosi),
            keterangan = stringResource(R.string.pelanggan_izin_promosi_ket),
            aktif = promosi,
            onUbah = { v -> model.ubah { it.copy(promosiWhatsapp = v) } }
        )
        BarisIzin(
            judul = stringResource(R.string.pelanggan_izin_portofolio),
            keterangan = stringResource(R.string.pelanggan_izin_portofolio_ket),
            aktif = portofolio,
            onUbah = { v -> model.ubah { it.copy(portofolio = v) } }
        )
    }
}

/** Seluruh baris bisa diketuk dan dibacakan sebagai satu sakelar. */
@Composable
private fun BarisIzin(judul: String, keterangan: String, aktif: Boolean, onUbah: (Boolean) -> Unit) {
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .heightIn(min = TINGGI_BARIS_IZIN)
            .toggleable(value = aktif, role = Role.Switch, onValueChange = onUbah),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j3)
    ) {
        Column(Modifier.weight(1f)) {
            Text(judul, style = MaterialTheme.typography.bodyLarge)
            Text(
                keterangan,
                style = MaterialTheme.typography.bodySmall,
                color = MaterialTheme.colorScheme.onSurfaceVariant
            )
        }
        Switch(checked = aktif, onCheckedChange = null)
    }
}
