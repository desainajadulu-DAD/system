package id.desainajadulu.fitur.kasir.layar

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.widthIn
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import id.desainajadulu.core.data.kasir.LaporanHarianKasir
import id.desainajadulu.core.data.kasir.NonTunaiMenunggu
import id.desainajadulu.core.data.kasir.ProdukTerlaris
import id.desainajadulu.core.data.kasir.SesiLaporan
import id.desainajadulu.core.desain.TokenDad
import id.desainajadulu.core.desain.WarnaStatusDad
import id.desainajadulu.core.desain.komponen.FormatRupiah
import id.desainajadulu.core.desain.komponen.KartuDad
import id.desainajadulu.fitur.kasir.R

private val LEBAR_ANGKA_MIN = 150.dp

/** Selisih bertanda: `-Rp 2.000` (uang kurang), `+Rp 1.000` (lebih), `Rp 0`. */
internal fun teksSelisih(nilai: Long): String = when {
    nilai == 0L -> FormatRupiah.teks(0)
    nilai < 0 -> "-" + FormatRupiah.teks(-nilai)
    else -> "+" + FormatRupiah.teks(nilai)
}

@Composable
private fun warnaSelisih(nilai: Long?): Color =
    if (nilai != null && nilai < 0) MaterialTheme.colorScheme.error else MaterialTheme.colorScheme.onSurface

@Composable
internal fun JudulBagianLaporan(teks: String, modifier: Modifier = Modifier) {
    Text(
        teks,
        style = MaterialTheme.typography.titleMedium,
        modifier = modifier.padding(top = TokenDad.Jarak.j3).semantics { heading() }
    )
}

/** Satu angka ringkasan: label, angka besar, dan keterangan. */
@Composable
private fun KartuAngka(label: String, angka: String, keterangan: String?, warnaAngka: Color = Color.Unspecified) {
    KartuDad(Modifier.widthIn(min = LEBAR_ANGKA_MIN)) {
        Text(label, style = MaterialTheme.typography.labelMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
        Text(angka, style = MaterialTheme.typography.titleLarge, fontWeight = FontWeight.Bold, color = warnaAngka)
        if (keterangan != null) {
            Text(
                keterangan,
                style = MaterialTheme.typography.bodySmall,
                color = MaterialTheme.colorScheme.onSurfaceVariant
            )
        }
    }
}

@OptIn(ExperimentalLayoutApi::class)
@Composable
internal fun RingkasanLaporan(laporan: LaporanHarianKasir, modifier: Modifier = Modifier) {
    val r = laporan.ringkasan
    FlowRow(
        modifier,
        horizontalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j3),
        verticalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j3)
    ) {
        KartuAngka(
            stringResource(R.string.laporan_penjualan_bersih),
            FormatRupiah.teks(r.penjualanBersihRp),
            stringResource(R.string.laporan_transaksi_dari_sesi, r.jumlahTransaksi - r.jumlahVoid, r.jumlahSesi)
        )
        r.perMetode.forEach {
            KartuAngka(
                labelMetodeKode(it.metode),
                FormatRupiah.teks(it.totalRp),
                stringResource(R.string.laporan_jumlah_transaksi, it.jumlahTransaksi)
            )
        }
        val sesiTerbuka = if (r.sesiBelumDitutup > 0) {
            stringResource(R.string.laporan_sesi_belum_ditutup, r.sesiBelumDitutup)
        } else {
            stringResource(R.string.laporan_semua_ditutup)
        }
        KartuAngka(
            stringResource(R.string.laporan_selisih),
            teksSelisih(r.selisihRp),
            sesiTerbuka,
            warnaSelisih(r.selisihRp)
        )
        KartuAngka(
            stringResource(R.string.laporan_void),
            r.jumlahVoid.toString(),
            stringResource(R.string.laporan_void_rincian, FormatRupiah.teks(r.voidRp)) +
                if (r.voidMenunggu > 0) "; " + stringResource(R.string.laporan_void_menunggu, r.voidMenunggu) else ""
        )
        KartuAngka(
            stringResource(R.string.laporan_non_tunai),
            FormatRupiah.teks(r.nonTunaiMenungguRp),
            stringResource(R.string.laporan_non_tunai_rincian, laporan.nonTunaiMenunggu.size)
        )
    }
}

@Composable
private fun BarisNilai(label: String, nilai: String, warna: Color = MaterialTheme.colorScheme.onSurface) {
    Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
        Text(label, style = MaterialTheme.typography.bodyMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
        Text(nilai, style = MaterialTheme.typography.bodyMedium, fontWeight = FontWeight.Medium, color = warna)
    }
}

@Composable
private fun StatusSesi(sesi: SesiLaporan) {
    val (teks, warna) = when (sesi.status) {
        "DIBUKA" -> stringResource(R.string.laporan_status_dibuka) to WarnaStatusDad.dikerjakan
        "DITUTUP" -> stringResource(R.string.laporan_status_ditutup) to WarnaStatusDad.menunggu
        else -> stringResource(R.string.laporan_status_terverifikasi, sesi.diverifikasiOleh?.nama.orEmpty()) to
            WarnaStatusDad.selesai
    }
    Text(teks, style = MaterialTheme.typography.labelLarge, color = warna.teks)
}

/** Kartu satu sesi kasir: penjualan, void, dan hasil tutup kasir. */
@Composable
internal fun KartuSesiLaporan(sesi: SesiLaporan, modifier: Modifier = Modifier) {
    KartuDad(modifier) {
        Column(verticalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j1)) {
            Text(
                stringResource(R.string.laporan_sesi_kasir, sesi.nomor, jamVoid(sesi.dibukaPada)),
                style = MaterialTheme.typography.titleSmall,
                modifier = Modifier.semantics { heading() }
            )
            Text(sesi.kasir.nama, style = MaterialTheme.typography.bodyMedium)
            StatusSesi(sesi)
            BarisNilai(
                stringResource(R.string.laporan_penjualan_bersih) + " · " +
                    stringResource(R.string.laporan_jumlah_transaksi, sesi.jumlahTransaksi),
                FormatRupiah.teks(sesi.penjualanBersihRp)
            )
            if (sesi.jumlahVoid > 0 || sesi.voidMenunggu > 0) {
                BarisNilai(
                    stringResource(R.string.laporan_void_sesi) +
                        if (sesi.voidMenunggu >
                            0
                        ) {
                            " · " + stringResource(R.string.laporan_void_menunggu, sesi.voidMenunggu)
                        } else {
                            ""
                        },
                    FormatRupiah.teks(sesi.voidRp)
                )
            }
            BarisNilai(stringResource(R.string.laporan_seharusnya), FormatRupiah.teks(sesi.seharusnyaDiLaciRp))
            BarisNilai(
                stringResource(R.string.laporan_uang_fisik),
                sesi.uangFisikRp?.let { FormatRupiah.teks(it) } ?: stringResource(R.string.laporan_belum_ditutup)
            )
            sesi.selisihRp?.let {
                BarisNilai(stringResource(R.string.laporan_selisih_sesi), teksSelisih(it), warnaSelisih(it))
            }
            sesi.alasanSelisih?.let {
                Text(it, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
            }
        }
    }
}

@Composable
internal fun BagianProdukTerlaris(produk: List<ProdukTerlaris>, modifier: Modifier = Modifier) {
    Column(modifier, verticalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j2)) {
        JudulBagianLaporan(stringResource(R.string.laporan_judul_produk))
        if (produk.isEmpty()) {
            Text(
                stringResource(R.string.laporan_produk_kosong),
                style = MaterialTheme.typography.bodyMedium
            )
        }
        produk.forEach {
            BarisNilai(
                "${it.namaProduk} · ${it.namaVarian} · ${FormatRupiah.ribuan(it.jumlah.toLong())} ${it.satuan}",
                FormatRupiah.teks(it.totalRp)
            )
        }
    }
}

@Composable
internal fun BagianNonTunai(daftar: List<NonTunaiMenunggu>, modifier: Modifier = Modifier) {
    Column(modifier, verticalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j2)) {
        JudulBagianLaporan(stringResource(R.string.laporan_judul_non_tunai))
        Text(
            stringResource(R.string.laporan_non_tunai_keterangan),
            style = MaterialTheme.typography.bodySmall,
            color = MaterialTheme.colorScheme.onSurfaceVariant
        )
        if (daftar.isEmpty()) {
            Text(
                stringResource(R.string.laporan_non_tunai_kosong),
                style = MaterialTheme.typography.bodyMedium
            )
        }
        daftar.forEach {
            BarisNilai(
                "${it.nomorPesanan} · ${labelMetodeKode(
                    it.metode
                )} · ${jamVoid(it.dicatatPada)} · ${it.dicatatOleh.nama}",
                FormatRupiah.teks(it.nominalRp)
            )
        }
    }
}
