package id.desainajadulu.fitur.kasir.layar

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import id.desainajadulu.core.data.kasir.TagihanPelunasan
import id.desainajadulu.core.desain.TokenDad
import id.desainajadulu.core.desain.WarnaStatusDad
import id.desainajadulu.core.desain.komponen.FormatRupiah
import id.desainajadulu.core.desain.komponen.KartuDad
import id.desainajadulu.core.desain.komponen.TombolUtama
import id.desainajadulu.fitur.kasir.R
import id.desainajadulu.fitur.kasir.model.MasalahPelunasan
import id.desainajadulu.fitur.kasir.model.MetodeBayar

private val UKURAN_IKON_KUNCI = 20.dp

/**
 * Ringkasan pembayaran yang baru tercatat. Statusnya selalu menunggu verifikasi: tunai diverifikasi saat tutup kasir,
 * QRIS dan transfer dari mutasi rekening (aturan "bukti bukan dana diterima").
 */
@Composable
internal fun HasilPelunasan(keadaan: KeadaanPelunasan, onSelesai: () -> Unit, modifier: Modifier) {
    val hasil = keadaan.hasilBayar ?: return
    val tunai = hasil.metode == MetodeBayar.TUNAI.name
    Column(modifier) {
        Column(
            Modifier.weight(
                1f
            ).fillMaxWidth().verticalScroll(rememberScrollState()).padding(horizontal = TokenDad.Jarak.j4),
            horizontalAlignment = Alignment.CenterHorizontally
        ) {
            Column(
                Modifier.widthIn(max = LEBAR_ISI_PELUNASAN_MAKS).fillMaxWidth(),
                verticalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j4)
            ) {
                KartuHasilBayar(hasil.nominalRp, hasil.metode)
                if (tunai) hasil.kembalianRp?.let { KotakKembalian(it) }
                KotakPelunasan(
                    stringResource(
                        if (tunai) R.string.pelunasan_hasil_info_tunai else R.string.pelunasan_hasil_info_non_tunai
                    ),
                    WarnaStatusDad.menunggu.latar,
                    WarnaStatusDad.menunggu.teks
                )
                if (hasil.kelebihanRp > 0) {
                    KotakPelunasan(
                        stringResource(R.string.pelunasan_info_kelebihan, FormatRupiah.teks(hasil.kelebihanRp)),
                        WarnaStatusDad.dikerjakan.latar,
                        WarnaStatusDad.dikerjakan.teks
                    )
                }
                keadaan.tagihan?.let { tagihan ->
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Text(
                            stringResource(R.string.pelunasan_hasil_status),
                            style = MaterialTheme.typography.bodyMedium,
                            modifier = Modifier.weight(1f)
                        )
                        ChipStatusPelunasan(tagihan.pesanan.status)
                    }
                    BarisSerahTerima(tagihan)
                }
            }
        }
        Surface(tonalElevation = TokenDad.Jarak.j1, modifier = Modifier.fillMaxWidth()) {
            Box(Modifier.padding(TokenDad.Jarak.j4), contentAlignment = Alignment.Center) {
                TombolUtama(
                    teks = stringResource(R.string.pelunasan_selesai),
                    onKlik = onSelesai,
                    modifier = Modifier.widthIn(max = LEBAR_ISI_PELUNASAN_MAKS).fillMaxWidth()
                )
            }
        }
    }
}

@Composable
private fun KartuHasilBayar(nominalRp: Long, metode: String) {
    KartuDad(Modifier.fillMaxWidth()) {
        Text(stringResource(R.string.pelunasan_hasil_judul), style = MaterialTheme.typography.titleMedium)
        Text(FormatRupiah.teks(nominalRp), style = MaterialTheme.typography.displaySmall, fontWeight = FontWeight.Bold)
        Text(
            stringResource(R.string.pelunasan_hasil_rincian, labelMetodeKode(metode)),
            style = MaterialTheme.typography.bodyMedium,
            color = MaterialTheme.colorScheme.onSurfaceVariant
        )
    }
}

@Composable
internal fun KotakKembalian(kembalianRp: Long) {
    Surface(
        color = WarnaStatusDad.selesai.latar,
        shape = MaterialTheme.shapes.medium,
        modifier = Modifier.fillMaxWidth()
    ) {
        Row(Modifier.padding(TokenDad.Jarak.j4), verticalAlignment = Alignment.CenterVertically) {
            Text(
                stringResource(R.string.kasir_kembalian),
                style = MaterialTheme.typography.titleMedium,
                color = WarnaStatusDad.selesai.teks,
                modifier = Modifier.weight(1f)
            )
            Text(
                FormatRupiah.teks(kembalianRp),
                style = MaterialTheme.typography.headlineSmall,
                fontWeight = FontWeight.Bold,
                color = WarnaStatusDad.selesai.teks
            )
        }
    }
}

/** Serah terima selalu tampil dengan alasannya; pencatatannya menunggu TASK-054. */
@Composable
internal fun BarisSerahTerima(tagihan: TagihanPelunasan) {
    val alasan = tagihan.serahTerima.alasan ?: return
    Surface(
        color = MaterialTheme.colorScheme.surfaceVariant,
        shape = MaterialTheme.shapes.medium,
        modifier = Modifier.fillMaxWidth()
    ) {
        Row(
            Modifier.padding(TokenDad.Jarak.j4),
            horizontalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j3),
            verticalAlignment = Alignment.CenterVertically
        ) {
            Icon(
                painterResource(R.drawable.kasir_ikon_kunci),
                contentDescription = null,
                tint = MaterialTheme.colorScheme.onSurfaceVariant,
                modifier = Modifier.size(UKURAN_IKON_KUNCI)
            )
            Text(
                alasan,
                style = MaterialTheme.typography.bodyMedium,
                color = MaterialTheme.colorScheme.onSurfaceVariant
            )
        }
    }
}

@Composable
internal fun TombolTerima(keadaan: KeadaanPelunasan, onKirim: () -> Unit) {
    Surface(tonalElevation = TokenDad.Jarak.j1, modifier = Modifier.fillMaxWidth()) {
        Box(Modifier.padding(TokenDad.Jarak.j4), contentAlignment = Alignment.Center) {
            TombolUtama(
                teks =
                keadaan.nominalRp?.takeIf {
                    it > 0
                }?.let { stringResource(R.string.pelunasan_terima, FormatRupiah.teks(it)) }
                    ?: stringResource(R.string.pelunasan_terima_kosong),
                onKlik = onKirim,
                aktif = keadaan.bisaKirim || keadaan.memproses,
                memuat = keadaan.memproses,
                alasanNonaktif = keadaan.masalah?.let { alasanMasalah(it) },
                modifier = Modifier.widthIn(max = LEBAR_ISI_PELUNASAN_MAKS).fillMaxWidth()
            )
        }
    }
}

@Composable
private fun alasanMasalah(masalah: MasalahPelunasan): String = stringResource(
    when (masalah) {
        MasalahPelunasan.KASIR_BELUM_DIBUKA -> R.string.pelunasan_alasan_kasir_belum_dibuka
        MasalahPelunasan.TIDAK_MENERIMA -> R.string.pelunasan_alasan_tidak_menerima
        MasalahPelunasan.NOMINAL_KOSONG -> R.string.pelunasan_alasan_nominal_kosong
        MasalahPelunasan.KELEBIHAN_TANPA_PELANGGAN -> R.string.pelunasan_alasan_kelebihan_tanpa_pelanggan
        MasalahPelunasan.DITERIMA_KOSONG -> R.string.pelunasan_alasan_diterima_kosong
        MasalahPelunasan.DITERIMA_KURANG -> R.string.pelunasan_alasan_diterima_kurang
    }
)

@Composable
internal fun KotakPelunasan(teks: String, latar: Color, warna: Color) {
    Surface(color = latar, shape = MaterialTheme.shapes.medium, modifier = Modifier.fillMaxWidth()) {
        Text(
            teks,
            style = MaterialTheme.typography.bodyMedium,
            color = warna,
            modifier = Modifier.padding(TokenDad.Jarak.j4)
        )
    }
}
