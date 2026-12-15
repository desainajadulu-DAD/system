package id.desainajadulu.fitur.desain.layar

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.selection.toggleable
import androidx.compose.material3.Checkbox
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.Role
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewmodel.compose.viewModel
import androidx.lifecycle.viewmodel.initializer
import androidx.lifecycle.viewmodel.viewModelFactory
import id.desainajadulu.core.data.desain.ButirCek
import id.desainajadulu.core.data.desain.CekSiapCetak
import id.desainajadulu.core.data.desain.DesainRepository
import id.desainajadulu.core.data.desain.DetailDesain
import id.desainajadulu.core.data.desain.FakeDesainRepository
import id.desainajadulu.core.data.desain.KodeTindakanDesain
import id.desainajadulu.core.data.desain.StatusDesain
import id.desainajadulu.core.desain.TokenDad
import id.desainajadulu.core.desain.komponen.BilahAtas
import id.desainajadulu.core.desain.komponen.KartuDad
import id.desainajadulu.core.desain.komponen.KerangkaMemuat
import id.desainajadulu.core.desain.komponen.LayarGalat
import id.desainajadulu.core.desain.komponen.LayarKosong
import id.desainajadulu.core.desain.komponen.TombolUtama
import id.desainajadulu.fitur.desain.R

const val TAG_SIAP_CETAK = "siap_cetak_desain"

/**
 * Cek siap cetak (TASK-055, DSN-05; Stitch layar 3): file final versi yang disetujui pelanggan, lalu daftar butir dari
 * server yang wajib dicentang semuanya sebelum tombol aktif. Server tetap memeriksa ulang semua butir.
 */
@Composable
fun LayarSiapCetak(
    idDesain: String,
    onKembali: () -> Unit,
    onSelesai: () -> Unit,
    onPesan: (String, Boolean) -> Unit,
    repositori: DesainRepository? = null,
    model: DetailDesainViewModel = viewModel(
        key = "siap-cetak-$idDesain",
        factory = viewModelFactory {
            initializer { DetailDesainViewModel(repositori ?: FakeDesainRepository(), idDesain) }
        }
    )
) {
    val keadaan by model.keadaan.collectAsStateWithLifecycle()
    TampilkanPesan(keadaan.pesan, onPesan, model::pesanTerbaca)
    Column(Modifier.fillMaxSize()) {
        BilahAtas(judul = stringResource(R.string.dsn_siap_cetak_judul), onKembali = onKembali)
        val d = keadaan.desain
        val cek = d?.cekSiapCetak
        when {
            keadaan.memuat -> KerangkaMemuat(Modifier.padding(TokenDad.Jarak.j4))
            d == null -> LayarGalat(
                keterangan = keadaan.pesanGalat ?: stringResource(R.string.dsn_galat_rincian),
                onCobaLagi = model::muat
            )
            cek == null || d.status != StatusDesain.DISETUJUI -> LayarKosong(
                judul = stringResource(R.string.dsn_siap_cetak_judul),
                keterangan = stringResource(R.string.dsn_siap_cetak_bukan_cetak)
            )
            else -> IsiSiapCetak(d, cek, keadaan, model, onSelesai)
        }
    }
}

@Composable
private fun IsiSiapCetak(
    d: DetailDesain,
    cek: CekSiapCetak,
    keadaan: KeadaanDetailDesain,
    model: DetailDesainViewModel,
    onSelesai: () -> Unit
) {
    val sisa = cek.butir.count { it.kode !in keadaan.dicentang }
    val tindakan = d.tindakan(KodeTindakanDesain.TANDAI_SIAP_CETAK)
    KerangkaIsi(
        demo = d.demo,
        tag = TAG_SIAP_CETAK,
        bawah = tindakan?.let {
            {
                TombolUtama(
                    teks = it.label,
                    onKlik = { model.tandaiSiapCetak(onSelesai) },
                    modifier = Modifier.fillMaxWidth(),
                    aktif = it.boleh && sisa == 0 && keadaan.proses == null,
                    memuat = keadaan.proses == it.kode,
                    alasanNonaktif = it.alasanTidakBoleh
                        ?: if (sisa > 0) stringResource(R.string.dsn_siap_cetak_sisa, sisa) else null
                )
            }
        }
    ) {
        Text(d.pesanan.judul, style = MaterialTheme.typography.titleLarge)
        Text(
            stringResource(R.string.dsn_siap_cetak_petunjuk),
            style = MaterialTheme.typography.bodyMedium,
            color = MaterialTheme.colorScheme.onSurfaceVariant
        )
        d.versi.firstOrNull()?.let { v ->
            KartuDad {
                JudulBagian(stringResource(R.string.dsn_file_final, v.nomor))
                v.berkas.forEach { BarisBerkas(it) }
            }
        }
        KartuDad {
            cek.butir.forEach { b ->
                BarisCek(b, b.kode in keadaan.dicentang, aktif = tindakan != null) { model.centang(b.kode, it) }
            }
        }
    }
}

@Composable
private fun BarisCek(b: ButirCek, dicentang: Boolean, aktif: Boolean, onUbah: (Boolean) -> Unit) {
    Row(
        Modifier
            .fillMaxWidth()
            .heightIn(min = TokenDad.Jarak.areaSentuhMinimal)
            .toggleable(value = dicentang, enabled = aktif, role = Role.Checkbox, onValueChange = onUbah)
            .padding(vertical = TokenDad.Jarak.j1),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j2)
    ) {
        // Baris yang menangani ketukan; kotak centang hanya tampilan agar tidak dibacakan dua kali.
        Checkbox(checked = dicentang, onCheckedChange = null, enabled = aktif)
        Column(Modifier.weight(1f)) {
            Text(b.label, style = MaterialTheme.typography.bodyLarge)
            b.keterangan?.let {
                Text(it, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
            }
        }
    }
}
