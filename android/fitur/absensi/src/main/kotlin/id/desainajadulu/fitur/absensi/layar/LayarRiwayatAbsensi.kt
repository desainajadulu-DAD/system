package id.desainajadulu.fitur.absensi.layar

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.style.TextAlign
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewmodel.compose.viewModel
import androidx.lifecycle.viewmodel.initializer
import androidx.lifecycle.viewmodel.viewModelFactory
import id.desainajadulu.core.data.absensi.AbsensiRepository
import id.desainajadulu.core.data.absensi.FakeAbsensiRepository
import id.desainajadulu.core.data.absensi.HariRiwayatAbsen
import id.desainajadulu.core.data.absensi.RingkasanAbsensi
import id.desainajadulu.core.data.absensi.StatusHariAbsen
import id.desainajadulu.core.desain.TokenDad
import id.desainajadulu.core.desain.WarnaStatus
import id.desainajadulu.core.desain.WarnaStatusDad
import id.desainajadulu.core.desain.komponen.BilahAtas
import id.desainajadulu.core.desain.komponen.KartuDad
import id.desainajadulu.core.desain.komponen.KerangkaMemuat
import id.desainajadulu.core.desain.komponen.LayarGalat
import id.desainajadulu.core.desain.komponen.LayarKosong
import id.desainajadulu.core.desain.komponen.TombolIkon
import id.desainajadulu.fitur.absensi.R
import id.desainajadulu.fitur.absensi.RiwayatAbsensiViewModel

const val TAG_RIWAYAT = "riwayat_absensi"
const val TAG_BULAN = "bulan_riwayat"

/**
 * Riwayat absensi sendiri (TASK-074; Stitch layar 3): pemilih bulan, ringkasan Hadir, Terlambat, Izin, dan Alpa,
 * lalu kartu per hari dengan jam masuk dan pulang serta lokasinya. Swafoto dan koordinat tidak ditampilkan.
 */
@Composable
fun LayarRiwayatAbsensi(
    onKembali: () -> Unit,
    repositori: AbsensiRepository? = null,
    model: RiwayatAbsensiViewModel = viewModel(
        key = "riwayat-absensi",
        factory = viewModelFactory { initializer { RiwayatAbsensiViewModel(repositori ?: FakeAbsensiRepository()) } }
    )
) {
    val keadaan by model.keadaan.collectAsStateWithLifecycle()
    Column(Modifier.fillMaxSize()) {
        BilahAtas(judul = stringResource(R.string.abs_riwayat_judul), onKembali = onKembali)
        KerangkaAbsensi(tag = TAG_RIWAYAT, modifier = Modifier.weight(1f)) {
            PemilihBulan(
                teks = namaBulan(keadaan.bulan),
                bisaMaju = keadaan.bisaMaju(model.sekarang()),
                onSebelumnya = model::sebelumnya,
                onBerikutnya = model::berikutnya
            )
            val r = keadaan.riwayat
            when {
                keadaan.memuat -> KerangkaMemuat()
                r == null -> LayarGalat(
                    keterangan =
                    keadaan.pesanGalat?.takeIf { it.isNotBlank() } ?: stringResource(R.string.abs_galat_muat),
                    onCobaLagi = model::muat
                )
                else -> {
                    PetakRingkasan(r.ringkasan)
                    if (r.hari.isEmpty()) {
                        LayarKosong(
                            judul = stringResource(R.string.abs_riwayat_kosong),
                            keterangan = stringResource(R.string.abs_riwayat_kosong_ket)
                        )
                    }
                    r.hari.forEach { KartuHari(it) }
                }
            }
        }
    }
}

@Composable
private fun PemilihBulan(teks: String, bisaMaju: Boolean, onSebelumnya: () -> Unit, onBerikutnya: () -> Unit) {
    KartuDad(Modifier.fillMaxWidth()) {
        Row(verticalAlignment = Alignment.CenterVertically) {
            TombolIkon(
                painterResource(R.drawable.abs_ikon_sebelumnya),
                stringResource(R.string.abs_bulan_sebelumnya),
                onSebelumnya
            )
            Text(
                teks,
                style = MaterialTheme.typography.titleMedium,
                textAlign = TextAlign.Center,
                modifier = Modifier.weight(1f).testTag(TAG_BULAN).semantics { heading() }
            )
            TombolIkon(
                painterResource(R.drawable.abs_ikon_berikutnya),
                stringResource(R.string.abs_bulan_berikutnya),
                onBerikutnya,
                aktif = bisaMaju
            )
        }
    }
}

@Composable
private fun PetakRingkasan(r: RingkasanAbsensi) {
    Column(verticalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j2)) {
        Row(horizontalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j2)) {
            Petak(stringResource(R.string.abs_ringkasan_hadir), r.hadir, WarnaStatusDad.dikerjakan, Modifier.weight(1f))
            Petak(
                stringResource(R.string.abs_ringkasan_terlambat),
                r.terlambat,
                WarnaStatusDad.menunggu,
                Modifier.weight(1f)
            )
        }
        Row(horizontalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j2)) {
            Petak(stringResource(R.string.abs_ringkasan_izin), r.izin, WarnaIzin, Modifier.weight(1f))
            Petak(stringResource(R.string.abs_ringkasan_alpa), r.alpa, WarnaStatusDad.draf, Modifier.weight(1f))
        }
        if (r.sakit > 0 || r.cuti > 0) {
            Keterangan(
                "${stringResource(R.string.abs_ringkasan_sakit)} ${r.sakit} · " +
                    "${stringResource(R.string.abs_ringkasan_cuti)} ${r.cuti}"
            )
        }
    }
}

@Composable
private fun Petak(label: String, jumlah: Int, warna: WarnaStatus, modifier: Modifier = Modifier) {
    Surface(
        modifier = modifier.semantics(mergeDescendants = true) { contentDescription = "$label $jumlah" },
        shape = RoundedCornerShape(TokenDad.Sudut.besar),
        color = warna.latar,
        contentColor = warna.teks
    ) {
        Row(
            Modifier.padding(horizontal = TokenDad.Jarak.j4, vertical = TokenDad.Jarak.j3),
            verticalAlignment = Alignment.CenterVertically
        ) {
            Text(label, style = MaterialTheme.typography.labelLarge, modifier = Modifier.weight(1f))
            Text("($jumlah)", style = MaterialTheme.typography.titleMedium)
        }
    }
}

@Composable
private fun labelStatus(h: HariRiwayatAbsen): String = when (h.status) {
    StatusHariAbsen.TEPAT_WAKTU -> stringResource(R.string.abs_status_tepat)
    StatusHariAbsen.TERLAMBAT -> h.terlambatMenit?.let { stringResource(R.string.abs_terlambat_menit, it) }
        ?: stringResource(R.string.abs_ringkasan_terlambat)
    StatusHariAbsen.BELUM_ABSEN -> stringResource(R.string.abs_status_belum_absen)
    StatusHariAbsen.BELUM_PULANG -> stringResource(R.string.abs_status_belum_pulang_pendek)
    StatusHariAbsen.LIBUR -> stringResource(R.string.abs_status_libur)
    StatusHariAbsen.IZIN -> stringResource(R.string.abs_ringkasan_izin)
    StatusHariAbsen.SAKIT -> stringResource(R.string.abs_ringkasan_sakit)
    StatusHariAbsen.CUTI -> stringResource(R.string.abs_ringkasan_cuti)
    StatusHariAbsen.ALPA -> stringResource(R.string.abs_ringkasan_alpa)
    else -> h.status
}

@Composable
private fun KartuHari(h: HariRiwayatAbsen) {
    KartuDad(Modifier.fillMaxWidth()) {
        Row(
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j2)
        ) {
            Text(tanggalPendek(h.tanggal), style = MaterialTheme.typography.titleMedium, modifier = Modifier.weight(1f))
            ChipWarna(labelStatus(h), warnaStatusHari(h.status))
        }
        if (h.masuk != null || h.pulang != null) {
            val kosong = stringResource(R.string.abs_kosong_nilai)
            BarisIkon(
                R.drawable.abs_ikon_jam,
                stringResource(
                    R.string.abs_riwayat_jam,
                    h.masuk?.let(::jamWib) ?: kosong,
                    h.pulang?.let(::jamWib) ?: kosong
                ),
                Modifier.padding(top = TokenDad.Jarak.j2)
            )
        }
        h.lokasi?.let {
            BarisIkon(R.drawable.abs_ikon_lokasi, namaLokasi(it), Modifier.padding(top = TokenDad.Jarak.j1))
        }
    }
}
