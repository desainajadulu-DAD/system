package id.desainajadulu.fitur.pelanggan.layar

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ColumnScope
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalUriHandler
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.LifecycleResumeEffect
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewmodel.compose.viewModel
import androidx.lifecycle.viewmodel.initializer
import androidx.lifecycle.viewmodel.viewModelFactory
import id.desainajadulu.core.data.pelanggan.AlamatPelanggan
import id.desainajadulu.core.data.pelanggan.DetailPelanggan
import id.desainajadulu.core.data.pelanggan.FakePelangganRepository
import id.desainajadulu.core.data.pelanggan.PelangganRepository
import id.desainajadulu.core.data.pelanggan.RiwayatPelanggan
import id.desainajadulu.core.data.pelanggan.StatusIzin
import id.desainajadulu.core.desain.TokenDad
import id.desainajadulu.core.desain.komponen.AvatarInisial
import id.desainajadulu.core.desain.komponen.BilahAtas
import id.desainajadulu.core.desain.komponen.FormatRupiah
import id.desainajadulu.core.desain.komponen.KartuDad
import id.desainajadulu.core.desain.komponen.KerangkaMemuat
import id.desainajadulu.core.desain.komponen.LayarGalat
import id.desainajadulu.core.desain.komponen.LayarKosong
import id.desainajadulu.core.desain.komponen.TombolTeks
import id.desainajadulu.core.desain.komponen.TombolUtama
import id.desainajadulu.core.desain.komponen.TombolWhatsApp
import id.desainajadulu.core.umum.Titik
import id.desainajadulu.core.umum.tampilanWhatsapp
import id.desainajadulu.core.umum.tautanBukaTitik
import id.desainajadulu.fitur.pelanggan.R

/** Lebar isi paling besar di tablet, agar baris tidak terlalu panjang dibaca. */
internal val LEBAR_ISI_MAKSIMAL = 720.dp

/**
 * Rincian pelanggan (PLG-04, TASK-025b): data, alamat dengan titik lokasi, izin, saldo, dan riwayat.
 * [bolehKelola] `false` untuk Manager (keputusan N33): tombol ubah diganti keterangan hanya melihat.
 */
@Composable
fun LayarDetailPelanggan(
    id: String,
    bolehKelola: Boolean,
    onKembali: () -> Unit,
    onUbah: () -> Unit,
    onPesan: (String) -> Unit,
    repositori: PelangganRepository? = null,
    model: DetailPelangganViewModel = viewModel(
        key = "detail-pelanggan-$id",
        factory = viewModelFactory {
            initializer { DetailPelangganViewModel(repositori ?: FakePelangganRepository(), id) }
        }
    )
) {
    val keadaan by model.keadaan.collectAsStateWithLifecycle()
    LifecycleResumeEffect(model) {
        model.muat()
        onPauseOrDispose { }
    }
    val pelanggan = keadaan.pelanggan
    Column(Modifier.fillMaxSize()) {
        BilahAtas(judul = pelanggan?.nama ?: stringResource(R.string.pelanggan_detail_judul), onKembali = onKembali)
        when {
            pelanggan != null -> IsiDetail(pelanggan, bolehKelola, onUbah, onPesan)
            keadaan.galat != null -> LayarGalat(
                judul = stringResource(R.string.pelanggan_galat_detail),
                keterangan = pesanGalat(checkNotNull(keadaan.galat)),
                onCobaLagi = model::muat,
                memuat = keadaan.memuat
            )
            else -> KerangkaMemuat(Modifier.padding(TokenDad.Jarak.j4))
        }
    }
}

@Composable
private fun IsiDetail(p: DetailPelanggan, bolehKelola: Boolean, onUbah: () -> Unit, onPesan: (String) -> Unit) {
    Column(
        modifier = Modifier
            .fillMaxSize()
            .verticalScroll(rememberScrollState())
            .padding(TokenDad.Jarak.j4)
            .widthIn(max = LEBAR_ISI_MAKSIMAL),
        verticalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j4)
    ) {
        Kepala(p)
        val pesanGagalWa = stringResource(R.string.pelanggan_whatsapp_gagal)
        TombolWhatsApp(
            nomor = p.whatsapp,
            pesan = stringResource(R.string.pelanggan_pesan_whatsapp, p.nama),
            onGagalMembuka = { onPesan(pesanGagalWa) },
            modifier = Modifier.fillMaxWidth()
        )
        if (bolehKelola) {
            TombolUtama(
                teks = stringResource(R.string.pelanggan_ubah),
                onKlik = onUbah,
                modifier = Modifier.fillMaxWidth()
            )
        } else {
            Text(
                stringResource(R.string.pelanggan_hanya_lihat),
                style = MaterialTheme.typography.bodyMedium,
                color = MaterialTheme.colorScheme.onSurfaceVariant
            )
        }
        Bagian(stringResource(R.string.pelanggan_bagian_data)) {
            Isian(stringResource(R.string.pelanggan_whatsapp), tampilanWhatsapp(p.whatsapp))
            Isian(stringResource(R.string.pelanggan_jenis), labelJenis(p.jenis))
            Isian(stringResource(R.string.pelanggan_sumber), labelSumber(p.sumber))
            Isian(
                stringResource(R.string.pelanggan_saldo),
                if (p.saldoRp > 0) {
                    stringResource(R.string.pelanggan_saldo_isi, FormatRupiah.teks(p.saldoRp))
                } else {
                    FormatRupiah.teks(0)
                }
            )
            Isian(stringResource(R.string.pelanggan_sejak), tanggalSingkat(p.dibuat))
        }
        BagianAlamatIzinRiwayat(p, onPesan)
    }
}

/** Alamat dengan titik lokasi, izin, dan riwayat pelanggan. */
@Composable
private fun BagianAlamatIzinRiwayat(p: DetailPelanggan, onPesan: (String) -> Unit) {
    Bagian(stringResource(R.string.pelanggan_bagian_alamat)) {
        if (p.alamat.isEmpty()) {
            LayarKosong(
                judul = stringResource(R.string.pelanggan_alamat_kosong_judul),
                keterangan = stringResource(R.string.pelanggan_alamat_kosong_isi)
            )
        } else {
            p.alamat.forEachIndexed { i, a ->
                if (i > 0) HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant)
                BarisAlamatDetail(a, onPesan)
            }
        }
    }
    Bagian(stringResource(R.string.pelanggan_bagian_izin)) {
        Isian(stringResource(R.string.pelanggan_izin_promosi), teksIzin(p.izin.promosiWhatsapp))
        Isian(stringResource(R.string.pelanggan_izin_portofolio), teksIzin(p.izin.portofolio))
    }
    Bagian(stringResource(R.string.pelanggan_bagian_riwayat)) {
        if (p.riwayat.isEmpty()) {
            LayarKosong(
                judul = stringResource(R.string.pelanggan_riwayat_kosong_judul),
                keterangan = stringResource(R.string.pelanggan_riwayat_kosong_isi)
            )
        } else {
            p.riwayat.forEachIndexed { i, r ->
                if (i > 0) HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant)
                BarisRiwayat(r)
            }
        }
    }
}

@Composable
private fun Kepala(p: DetailPelanggan) {
    Row(
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j4),
        modifier = Modifier.semantics(mergeDescendants = true) {}
    ) {
        AvatarInisial(nama = p.nama)
        Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j1)) {
            Text(p.nama, style = MaterialTheme.typography.titleLarge)
            Text(
                p.namaUsaha ?: labelJenis(p.jenis),
                style = MaterialTheme.typography.bodyMedium,
                color = MaterialTheme.colorScheme.onSurfaceVariant
            )
            if (p.saldoRp > 0) LencanaSaldo(p.saldoRp)
        }
    }
}

@Composable
private fun Bagian(judul: String, isi: @Composable ColumnScope.() -> Unit) {
    KartuDad(modifier = Modifier.fillMaxWidth()) {
        Text(
            judul,
            style = MaterialTheme.typography.titleMedium,
            modifier = Modifier.padding(bottom = TokenDad.Jarak.j2).semantics { heading() }
        )
        Column(verticalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j3), content = isi)
    }
}

@Composable
private fun Isian(label: String, nilai: String) {
    Column(Modifier.fillMaxWidth().semantics(mergeDescendants = true) {}) {
        Text(label, style = MaterialTheme.typography.labelMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
        Text(nilai, style = MaterialTheme.typography.bodyLarge)
    }
}

@Composable
private fun BarisAlamatDetail(a: AlamatPelanggan, onPesan: (String) -> Unit) {
    val pembuka = LocalUriHandler.current
    val pesanGagal = stringResource(R.string.pelanggan_maps_gagal)
    Column(verticalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j1)) {
        Isian(labelAlamat(a.label), a.alamat)
        val titik = a.titik
        if (titik == null) {
            Text(
                stringResource(R.string.pelanggan_tanpa_titik),
                style = MaterialTheme.typography.bodySmall,
                color = MaterialTheme.colorScheme.onSurfaceVariant
            )
        } else {
            TombolTeks(
                teks = stringResource(R.string.pelanggan_buka_maps),
                onKlik = {
                    // Tidak semua HP punya aplikasi yang bisa membuka tautan; jangan biarkan aplikasi berhenti.
                    runCatching { pembuka.openUri(tautanBukaTitik(Titik(titik.lintang, titik.bujur))) }
                        .onFailure { onPesan(pesanGagal) }
                }
            )
        }
    }
}

@Composable
private fun BarisRiwayat(r: RiwayatPelanggan) {
    Row(
        modifier = Modifier.fillMaxWidth().semantics(mergeDescendants = true) {},
        horizontalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j3)
    ) {
        Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j1)) {
            Text(
                stringResource(R.string.pelanggan_riwayat_judul, labelRiwayat(r.jenis), r.nomor),
                style = MaterialTheme.typography.titleSmall
            )
            Text(r.ringkasan, style = MaterialTheme.typography.bodyMedium)
            Text(
                "${tanggalSingkat(r.waktu)} · ${r.status}",
                style = MaterialTheme.typography.bodySmall,
                color = MaterialTheme.colorScheme.onSurfaceVariant
            )
        }
        r.nilaiRp?.let { Text(FormatRupiah.teks(it), style = MaterialTheme.typography.titleSmall) }
    }
}

@Composable
private fun teksIzin(izin: StatusIzin): String {
    val waktu = izin.diubahPada ?: return stringResource(R.string.pelanggan_izin_belum)
    return stringResource(
        if (izin.aktif) R.string.pelanggan_izin_ya else R.string.pelanggan_izin_tidak,
        tanggalSingkat(waktu)
    )
}
