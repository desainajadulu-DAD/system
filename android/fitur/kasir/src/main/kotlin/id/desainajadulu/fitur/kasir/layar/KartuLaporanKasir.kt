package id.desainajadulu.fitur.kasir.layar

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import id.desainajadulu.core.data.kasir.LaporanKasirHarian
import id.desainajadulu.core.data.kasir.NonTunaiMenunggu
import id.desainajadulu.core.data.kasir.ProdukTerlaris
import id.desainajadulu.core.data.kasir.RingkasanVoidLaporan
import id.desainajadulu.core.data.kasir.SesiLaporan
import id.desainajadulu.core.desain.TokenDad
import id.desainajadulu.core.desain.komponen.FormatRupiah
import id.desainajadulu.core.desain.komponen.KartuDad
import id.desainajadulu.fitur.kasir.R
import id.desainajadulu.fitur.kasir.model.ArahSelisih
import id.desainajadulu.fitur.kasir.model.AturanLaporanKasir

/** Selisih tutup kasir dalam kata: "Cocok", "Kurang Rp 1.000", atau "Lebih Rp 2.000". */
@Composable
internal fun teksSelisih(selisihRp: Long): String {
    val nilai = FormatRupiah.teks(kotlin.math.abs(selisihRp))
    return when (AturanLaporanKasir.arahSelisih(selisihRp)) {
        ArahSelisih.COCOK -> stringResource(R.string.laporan_selisih_cocok)
        ArahSelisih.KURANG -> stringResource(R.string.laporan_selisih_kurang, nilai)
        ArahSelisih.LEBIH -> stringResource(R.string.laporan_selisih_lebih, nilai)
    }
}

/** Selisih kurang memakai warna galat; teksnya tetap menyebut "Kurang" agar tidak bergantung pada warna. */
@Composable
private fun warnaSelisih(selisihRp: Long): Color =
    if (selisihRp < 0) MaterialTheme.colorScheme.error else MaterialTheme.colorScheme.onSurface

@Composable
private fun teksVoidLaporan(v: RingkasanVoidLaporan): String {
    val bagian = listOfNotNull(
        v.disetujui.takeIf { it > 0 }?.let { stringResource(R.string.laporan_void_bagian_disetujui, it) },
        v.ditolak.takeIf { it > 0 }?.let { stringResource(R.string.laporan_void_bagian_ditolak, it) },
        v.menunggu.takeIf { it > 0 }?.let { stringResource(R.string.laporan_void_bagian_menunggu, it) },
        v.kedaluwarsa.takeIf { it > 0 }?.let { stringResource(R.string.laporan_void_bagian_kedaluwarsa, it) }
    )
    return if (bagian.isEmpty()) stringResource(R.string.laporan_void_tidak_ada) else bagian.joinToString(", ")
}

@Composable
private fun BarisNilai(label: String, nilai: String, warna: Color = MaterialTheme.colorScheme.onSurface) {
    Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
        Text(label, style = MaterialTheme.typography.bodyMedium, modifier = Modifier.weight(1f))
        Text(nilai, style = MaterialTheme.typography.bodyLarge, fontWeight = FontWeight.SemiBold, color = warna)
    }
}

@Composable
private fun Keterangan(teks: String) {
    Text(teks, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
}

/** Ringkasan hari: penjualan bersih, per metode, selisih kas, void, dan non-tunai yang menunggu. */
@Composable
internal fun KartuRingkasanLaporan(laporan: LaporanKasirHarian, modifier: Modifier = Modifier) {
    val t = laporan.total
    KartuDad(modifier = modifier) {
        Column(verticalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j2)) {
            Text(stringResource(R.string.laporan_penjualan_bersih), style = MaterialTheme.typography.labelLarge)
            Text(
                FormatRupiah.teks(t.penjualanBersihRp),
                style = MaterialTheme.typography.headlineMedium,
                fontWeight = FontWeight.Bold
            )
            Keterangan(stringResource(R.string.laporan_ringkas_transaksi, t.jumlahTransaksi, t.jumlahSesi))
            HorizontalDivider(Modifier.padding(vertical = TokenDad.Jarak.j1))
            t.perMetode.forEach { m ->
                BarisNilai(
                    stringResource(R.string.laporan_metode_baris, labelMetodeKode(m.metode), m.jumlahTransaksi),
                    FormatRupiah.teks(m.totalRp)
                )
            }
            HorizontalDivider(Modifier.padding(vertical = TokenDad.Jarak.j1))
            BarisNilai(
                stringResource(R.string.laporan_selisih_kas),
                teksSelisih(t.selisihRp),
                warnaSelisih(t.selisihRp)
            )
            BarisNilai(stringResource(R.string.laporan_void_disetujui), t.jumlahDibatalkan.toString())
            Keterangan(
                stringResource(
                    R.string.laporan_void_ringkas,
                    t.jumlahDibatalkan,
                    FormatRupiah.teks(t.tunaiDikembalikanRp)
                )
            )
            BarisNilai(stringResource(R.string.laporan_non_tunai_menunggu), FormatRupiah.teks(t.nonTunaiMenungguRp))
        }
    }
}

/** Satu sesi kasir: kasir, status verifikasi, penjualan, void, dan hasil tutup kasir. */
@Composable
internal fun KartuSesiLaporan(sesi: SesiLaporan, modifier: Modifier = Modifier) {
    KartuDad(modifier = modifier) {
        Column(verticalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j1)) {
            Row(verticalAlignment = Alignment.Top) {
                Column(Modifier.weight(1f)) {
                    Text(
                        sesi.nomor,
                        style = MaterialTheme.typography.titleSmall,
                        modifier = Modifier.semantics {
                            heading()
                        }
                    )
                    Keterangan(
                        stringResource(R.string.laporan_sesi_kasir_jam, sesi.kasir.nama, jamVoid(sesi.dibukaPada))
                    )
                }
                Text(
                    FormatRupiah.teks(sesi.penjualanBersihRp),
                    style = MaterialTheme.typography.titleMedium,
                    fontWeight = FontWeight.Bold
                )
            }
            Text(labelStatusSesi(sesi), style = MaterialTheme.typography.bodyMedium)
            Keterangan(stringResource(R.string.laporan_sesi_transaksi, sesi.jumlahTransaksi, sesi.jumlahDibatalkan))
            Keterangan(stringResource(R.string.laporan_sesi_void, teksVoidLaporan(sesi.ringkasanVoid)))
            val penutupan = sesi.penutupan
            if (penutupan == null) {
                Text(stringResource(R.string.laporan_sesi_belum_ditutup), style = MaterialTheme.typography.bodyMedium)
            } else {
                Text(
                    teksSelisih(penutupan.selisihRp),
                    style = MaterialTheme.typography.bodyMedium,
                    fontWeight = FontWeight.SemiBold,
                    color = warnaSelisih(penutupan.selisihRp)
                )
                Keterangan(
                    stringResource(
                        R.string.laporan_sesi_laci,
                        FormatRupiah.teks(penutupan.seharusnyaRp),
                        FormatRupiah.teks(penutupan.uangFisikRp)
                    )
                )
                penutupan.alasanSelisih?.let { Keterangan(it) }
            }
        }
    }
}

@Composable
private fun labelStatusSesi(sesi: SesiLaporan): String {
    val pemverifikasi = sesi.diverifikasiOleh
    return when {
        pemverifikasi != null -> stringResource(R.string.laporan_status_terverifikasi, pemverifikasi.nama)
        sesi.status == "DIBUKA" -> stringResource(R.string.laporan_status_dibuka)
        else -> stringResource(R.string.laporan_status_ditutup)
    }
}

/** Produk terlaris hari itu, menurut nilai penjualan; transaksi yang dibatalkan tidak dihitung. */
@Composable
internal fun KartuProdukTerlaris(produk: List<ProdukTerlaris>, modifier: Modifier = Modifier) {
    Column(modifier, verticalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j2)) {
        JudulBagian(stringResource(R.string.laporan_bagian_produk))
        KartuDad {
            if (produk.isEmpty()) Keterangan(stringResource(R.string.laporan_produk_kosong))
            produk.forEach { p ->
                BarisNilai(
                    stringResource(R.string.laporan_produk_baris, p.namaProduk, p.jumlah, p.satuan),
                    FormatRupiah.teks(p.totalRp)
                )
                Keterangan(p.namaVarian)
            }
        }
    }
}

/** Pembayaran QRIS dan transfer yang belum dicocokkan dengan mutasi; dana belum dianggap masuk. */
@Composable
internal fun KartuNonTunai(daftar: List<NonTunaiMenunggu>, modifier: Modifier = Modifier) {
    Column(modifier, verticalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j2)) {
        JudulBagian(stringResource(R.string.laporan_bagian_non_tunai))
        Keterangan(stringResource(R.string.laporan_non_tunai_keterangan))
        KartuDad {
            if (daftar.isEmpty()) Keterangan(stringResource(R.string.laporan_non_tunai_kosong))
            daftar.forEach { n ->
                BarisNilai(n.nomorPesanan, FormatRupiah.teks(n.nominalRp))
                Keterangan(
                    stringResource(
                        R.string.laporan_non_tunai_baris,
                        labelMetodeKode(n.metode),
                        n.dicatatOleh.nama,
                        jamVoid(n.dicatatPada)
                    )
                )
            }
        }
    }
}
