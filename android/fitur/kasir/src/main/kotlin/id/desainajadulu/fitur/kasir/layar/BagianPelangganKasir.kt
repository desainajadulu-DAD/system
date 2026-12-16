package id.desainajadulu.fitur.kasir.layar

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.text.input.TextFieldState
import androidx.compose.foundation.text.input.rememberTextFieldState
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.runtime.snapshotFlow
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import id.desainajadulu.core.desain.TokenDad
import id.desainajadulu.core.desain.komponen.KartuDad
import id.desainajadulu.core.desain.komponen.KerangkaMemuat
import id.desainajadulu.core.desain.komponen.KolomTeks
import id.desainajadulu.core.desain.komponen.LayarGalat
import id.desainajadulu.core.desain.komponen.LayarKosong
import id.desainajadulu.core.desain.komponen.LembarBawahDad
import id.desainajadulu.core.desain.komponen.TombolKedua
import id.desainajadulu.core.desain.komponen.TombolUtama
import id.desainajadulu.fitur.kasir.R
import id.desainajadulu.fitur.kasir.model.PelangganKasir

private val TINGGI_MAKS_DAFTAR = 320.dp
private val POLA_WHATSAPP = Regex("^08[0-9]{8,13}$")

/** Nomor `628…` ditampilkan `08…` seperti yang biasa dibaca kasir. */
internal fun tampilanWhatsapp(nomor: String?): String? =
    nomor?.let { if (it.startsWith("62")) "0" + it.drop(2) else it }

/** Kartu pelanggan di langkah bayar; ketuk untuk memilih atau mengganti (TASK-114). */
@Composable
internal fun KartuPelangganKasir(pelanggan: PelangganKasir?, aktif: Boolean, onPilih: () -> Unit) {
    KartuDad(modifier = Modifier.fillMaxWidth(), onKlik = onPilih, aktif = aktif) {
        Row(
            Modifier.fillMaxWidth().padding(TokenDad.Jarak.j4),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j3)
        ) {
            Column(Modifier.weight(1f)) {
                Text(
                    stringResource(R.string.kasir_pelanggan_label),
                    style = MaterialTheme.typography.labelMedium,
                    color = MaterialTheme.colorScheme.onSurfaceVariant
                )
                Text(
                    pelanggan?.let { listOfNotNull(it.nama, it.segmenPos).joinToString(" · ") }
                        ?: stringResource(R.string.kasir_pelanggan_umum),
                    style = MaterialTheme.typography.titleMedium,
                    fontWeight = FontWeight.SemiBold
                )
                Text(
                    tampilanWhatsapp(pelanggan?.whatsapp) ?: stringResource(R.string.kasir_pelanggan_umum_keterangan),
                    style = MaterialTheme.typography.bodySmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant
                )
            }
            Text(
                stringResource(
                    if (pelanggan ==
                        null
                    ) {
                        R.string.kasir_pelanggan_pilih
                    } else {
                        R.string.kasir_pelanggan_ganti
                    }
                ),
                style = MaterialTheme.typography.labelLarge,
                color = MaterialTheme.colorScheme.primary
            )
        }
    }
}

/** Lembar bawah: cari pelanggan, pilih "Pelanggan umum", atau tambah pelanggan baru. */
@Composable
internal fun LembarPilihPelanggan(
    terpilih: PelangganKasir?,
    pengendali: PengendaliPelangganKasir,
    onTutup: () -> Unit
) {
    val keadaan by pengendali.keadaan.collectAsStateWithLifecycle()
    var menambah by rememberSaveable { mutableStateOf(false) }
    LaunchedEffect(Unit) { pengendali.muatUlang() }
    LembarBawahDad(judul = stringResource(R.string.kasir_pelanggan_judul), onTutup = onTutup) {
        if (menambah) {
            FormTambahPelanggan(keadaan, pengendali, onSelesai = onTutup, onBatal = { menambah = false })
        } else {
            DaftarPilihPelanggan(keadaan, terpilih, pengendali, onTutup)
            TombolKedua(
                teks = stringResource(R.string.kasir_pelanggan_tambah),
                onKlik = { menambah = true },
                modifier = Modifier.fillMaxWidth().padding(top = TokenDad.Jarak.j3)
            )
        }
    }
}

@Composable
private fun DaftarPilihPelanggan(
    keadaan: KeadaanPilihPelanggan,
    terpilih: PelangganKasir?,
    pengendali: PengendaliPelangganKasir,
    onTutup: () -> Unit
) {
    val kata = rememberTextFieldState(keadaan.kataCari)
    LaunchedEffect(kata) {
        snapshotFlow { kata.text.toString() }.collect {
            if (it !=
                keadaan.kataCari
            ) {
                pengendali.cari(it)
            }
        }
    }
    val pilih: (PelangganKasir?) -> Unit = {
        pengendali.pilih(it)
        onTutup()
    }
    KolomTeks(
        status = kata,
        label = stringResource(R.string.kasir_pelanggan_cari),
        ikonDepan = painterResource(R.drawable.kasir_ikon_cari),
        modifier = Modifier.fillMaxWidth()
    )
    BarisPelanggan(
        judul = stringResource(R.string.kasir_pelanggan_umum),
        keterangan = stringResource(R.string.kasir_pelanggan_umum_keterangan),
        terpilih = terpilih == null,
        onKlik = { pilih(null) }
    )
    val galat = keadaan.galatMuat
    when {
        keadaan.memuat && keadaan.hasil.isEmpty() -> KerangkaMemuat(Modifier.fillMaxWidth())
        galat != null -> LayarGalat(
            keterangan = galat.ifBlank { stringResource(R.string.kasir_pelanggan_galat_muat) },
            onCobaLagi = pengendali::muatUlang
        )
        keadaan.hasil.isEmpty() -> LayarKosong(
            judul = stringResource(R.string.kasir_pelanggan_kosong_judul),
            keterangan = stringResource(R.string.kasir_pelanggan_kosong_keterangan)
        )
        else -> LazyColumn(
            Modifier.fillMaxWidth().heightIn(max = TINGGI_MAKS_DAFTAR),
            verticalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j2)
        ) {
            items(keadaan.hasil, key = { it.id }) { p ->
                BarisPelanggan(p.nama, tampilanWhatsapp(p.whatsapp).orEmpty(), terpilih?.id == p.id) { pilih(p) }
            }
        }
    }
}

@Composable
private fun BarisPelanggan(judul: String, keterangan: String, terpilih: Boolean, onKlik: () -> Unit) {
    KartuDad(modifier = Modifier.fillMaxWidth().padding(top = TokenDad.Jarak.j2), onKlik = onKlik) {
        Row(Modifier.fillMaxWidth().padding(TokenDad.Jarak.j3), verticalAlignment = Alignment.CenterVertically) {
            Column(Modifier.weight(1f)) {
                Text(judul, style = MaterialTheme.typography.titleSmall, fontWeight = FontWeight.SemiBold)
                if (keterangan.isNotBlank()) {
                    Text(
                        keterangan,
                        style = MaterialTheme.typography.bodySmall,
                        color = MaterialTheme.colorScheme.onSurfaceVariant
                    )
                }
            }
            if (terpilih) {
                Text(
                    stringResource(R.string.kasir_pelanggan_terpilih),
                    style = MaterialTheme.typography.labelMedium,
                    color = MaterialTheme.colorScheme.primary
                )
            }
        }
    }
}

@Composable
private fun FormTambahPelanggan(
    keadaan: KeadaanPilihPelanggan,
    pengendali: PengendaliPelangganKasir,
    onSelesai: () -> Unit,
    onBatal: () -> Unit
) {
    val nama = rememberTextFieldState()
    val nomor = rememberTextFieldState()
    var sudahDicoba by rememberSaveable { mutableStateOf(false) }
    LaunchedEffect(nama, nomor) {
        snapshotFlow { nama.text.toString() to nomor.text.toString() }.collect { pengendali.bersihkanGalatTambah() }
    }
    val galatNama = sudahDicoba && nama.text.isBlank()
    val galatNomor = sudahDicoba && !POLA_WHATSAPP.matches(nomorBersih(nomor))
    Column(verticalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j3)) {
        KolomTeks(
            status = nama,
            label = stringResource(R.string.kasir_pelanggan_nama),
            pesanGalat = if (galatNama) stringResource(R.string.kasir_pelanggan_nama_wajib) else null,
            modifier = Modifier.fillMaxWidth()
        )
        KolomTeks(
            status = nomor,
            label = stringResource(R.string.kasir_pelanggan_whatsapp),
            petunjuk = stringResource(R.string.kasir_pelanggan_whatsapp_petunjuk),
            pesanGalat = if (galatNomor) stringResource(R.string.kasir_pelanggan_whatsapp_salah) else null,
            opsiKeyboard = KeyboardOptions(keyboardType = KeyboardType.Phone),
            modifier = Modifier.fillMaxWidth()
        )
        keadaan.galatTambah?.let {
            Text(
                it.ifBlank { stringResource(R.string.kasir_pelanggan_galat_tambah) },
                style = MaterialTheme.typography.bodyMedium,
                color = MaterialTheme.colorScheme.error
            )
        }
        TombolUtama(
            teks = stringResource(R.string.kasir_pelanggan_simpan),
            onKlik = {
                sudahDicoba = true
                val sah = nama.text.isNotBlank() && POLA_WHATSAPP.matches(nomorBersih(nomor))
                if (sah) pengendali.tambah(nama.text.toString(), nomorBersih(nomor), onSelesai)
            },
            memuat = keadaan.menyimpan,
            modifier = Modifier.fillMaxWidth()
        )
        TextButton(onClick = onBatal, modifier = Modifier.fillMaxWidth()) {
            Text(stringResource(R.string.kasir_kembali_ke_daftar_pelanggan))
        }
    }
}

private fun nomorBersih(nomor: TextFieldState): String = nomor.text.filter { it.isDigit() }.toString().let {
    if (it.startsWith("62")) "0" + it.drop(2) else it
}
