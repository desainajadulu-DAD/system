package id.desainajadulu.fitur.pelanggan.layar

import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.text.input.clearText
import androidx.compose.foundation.text.input.rememberTextFieldState
import androidx.compose.material3.FilterChip
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.snapshotFlow
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.style.TextOverflow
import androidx.lifecycle.compose.LifecycleResumeEffect
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewmodel.compose.viewModel
import androidx.lifecycle.viewmodel.initializer
import androidx.lifecycle.viewmodel.viewModelFactory
import id.desainajadulu.core.data.pelanggan.FakePelangganRepository
import id.desainajadulu.core.data.pelanggan.JenisPelanggan
import id.desainajadulu.core.data.pelanggan.PelangganRepository
import id.desainajadulu.core.data.pelanggan.RingkasanPelanggan
import id.desainajadulu.core.desain.R as RDesain
import id.desainajadulu.core.desain.TokenDad
import id.desainajadulu.core.desain.komponen.AvatarInisial
import id.desainajadulu.core.desain.komponen.BilahAtas
import id.desainajadulu.core.desain.komponen.DaftarDad
import id.desainajadulu.core.desain.komponen.FormatRupiah
import id.desainajadulu.core.desain.komponen.KartuDad
import id.desainajadulu.core.desain.komponen.KolomTeks
import id.desainajadulu.core.desain.komponen.LayarKosong
import id.desainajadulu.core.desain.komponen.TombolAksiMengambang
import id.desainajadulu.core.umum.tampilanWhatsapp
import id.desainajadulu.fitur.pelanggan.R

const val TAG_DAFTAR_PELANGGAN = "daftar_pelanggan"

/**
 * Daftar pelanggan (PLG-01, TASK-025b). [bolehKelola] `false` untuk Manager: hanya melihat (keputusan N33),
 * jadi tombol tambah tidak ditampilkan. Data dimuat ulang setiap layar tampil lagi, misalnya setelah
 * pelanggan baru disimpan.
 */
@Composable
fun LayarDaftarPelanggan(
    bolehKelola: Boolean,
    onKembali: () -> Unit,
    onBukaPelanggan: (String) -> Unit,
    onTambah: () -> Unit,
    repositori: PelangganRepository? = null,
    model: DaftarPelangganViewModel = viewModel(
        factory = viewModelFactory {
            initializer { DaftarPelangganViewModel(repositori ?: FakePelangganRepository()) }
        }
    )
) {
    val keadaan by model.keadaan.collectAsStateWithLifecycle()
    val kataCari = rememberTextFieldState(keadaan.kataCari)
    LaunchedEffect(kataCari) { snapshotFlow { kataCari.text.toString() }.collect(model::ubahKataCari) }
    LifecycleResumeEffect(model) {
        model.muat()
        onPauseOrDispose { }
    }

    Column(Modifier.fillMaxSize()) {
        BilahAtas(judul = stringResource(R.string.pelanggan_judul), onKembali = onKembali)
        KolomTeks(
            status = kataCari,
            label = stringResource(R.string.pelanggan_cari),
            petunjuk = stringResource(R.string.pelanggan_cari_petunjuk),
            modifier = Modifier.fillMaxWidth().padding(horizontal = TokenDad.Jarak.j4)
        )
        SaringanJenis(terpilih = keadaan.jenis, onPilih = model::pilihJenis)
        Box(Modifier.weight(1f)) {
            DaftarDad(
                item = keadaan.pelanggan,
                kunci = { it.id },
                memuat = keadaan.memuat,
                pesanGalat = keadaan.galat?.let { pesanGalat(it) },
                onCobaLagi = model::muat,
                modifier = Modifier.fillMaxSize().testTag(TAG_DAFTAR_PELANGGAN),
                kosong = {
                    KosongDaftar(
                        adaSaringan = keadaan.kataCari.isNotBlank() || keadaan.jenis != null,
                        bolehKelola = bolehKelola,
                        onHapusPencarian = {
                            kataCari.clearText()
                            model.pilihJenis(null)
                        }
                    )
                }
            ) { pelanggan ->
                BarisPelanggan(pelanggan, onKlik = { onBukaPelanggan(pelanggan.id) })
            }
            if (bolehKelola) {
                TombolAksiMengambang(
                    teks = stringResource(R.string.pelanggan_tambah),
                    ikon = painterResource(RDesain.drawable.dad_ikon_tambah),
                    onKlik = onTambah,
                    modifier = Modifier.align(Alignment.BottomEnd).padding(TokenDad.Jarak.j4)
                )
            }
        }
    }
}

@Composable
private fun SaringanJenis(terpilih: String?, onPilih: (String?) -> Unit) {
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .horizontalScroll(rememberScrollState())
            .padding(horizontal = TokenDad.Jarak.j4, vertical = TokenDad.Jarak.j2),
        horizontalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j2)
    ) {
        FilterChip(
            selected = terpilih == null,
            onClick = { onPilih(null) },
            label = { Text(stringResource(R.string.pelanggan_semua_jenis)) }
        )
        JenisPelanggan.SEMUA.forEach { jenis ->
            FilterChip(selected = terpilih == jenis, onClick = { onPilih(jenis) }, label = { Text(labelJenis(jenis)) })
        }
    }
}

@Composable
private fun KosongDaftar(adaSaringan: Boolean, bolehKelola: Boolean, onHapusPencarian: () -> Unit) {
    if (adaSaringan) {
        LayarKosong(
            judul = stringResource(R.string.pelanggan_tidak_cocok_judul),
            keterangan = stringResource(R.string.pelanggan_tidak_cocok_isi),
            teksAksi = stringResource(R.string.pelanggan_hapus_pencarian),
            onAksi = onHapusPencarian
        )
    } else {
        LayarKosong(
            judul = stringResource(R.string.pelanggan_kosong_judul),
            keterangan = stringResource(
                if (bolehKelola) R.string.pelanggan_kosong_kelola else R.string.pelanggan_kosong_lihat
            )
        )
    }
}

@Composable
private fun BarisPelanggan(p: RingkasanPelanggan, onKlik: () -> Unit) {
    val keterangan = p.namaUsaha ?: labelJenis(p.jenis)
    val nomor = tampilanWhatsapp(p.whatsapp)
    val bacaan = stringResource(R.string.pelanggan_baris_bacaan, p.nama, keterangan, nomor)
    KartuDad(
        onKlik = onKlik,
        modifier = Modifier
            .fillMaxWidth()
            .padding(vertical = TokenDad.Jarak.j1)
            .semantics(mergeDescendants = true) { contentDescription = bacaan }
    ) {
        Row(
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j3)
        ) {
            AvatarInisial(nama = p.nama)
            Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j1)) {
                Text(
                    p.nama,
                    style = MaterialTheme.typography.titleMedium,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis
                )
                Text(
                    keterangan,
                    style = MaterialTheme.typography.bodyMedium,
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis
                )
                Text(
                    nomor,
                    style = MaterialTheme.typography.bodySmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant
                )
            }
            if (p.saldoRp > 0) LencanaSaldo(p.saldoRp)
        }
    }
}

/** Saldo kelebihan bayar ditonjolkan agar staf ingat memakainya di pesanan berikutnya. */
@Composable
internal fun LencanaSaldo(saldoRp: Long, modifier: Modifier = Modifier) {
    Text(
        text = stringResource(R.string.pelanggan_saldo_lencana, FormatRupiah.teks(saldoRp)),
        modifier = modifier,
        style = MaterialTheme.typography.labelMedium,
        color = MaterialTheme.colorScheme.tertiary
    )
}
