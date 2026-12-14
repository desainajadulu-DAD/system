package id.desainajadulu.fitur.pembayaran.layar

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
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
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.LifecycleResumeEffect
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewmodel.compose.viewModel
import androidx.lifecycle.viewmodel.initializer
import androidx.lifecycle.viewmodel.viewModelFactory
import id.desainajadulu.core.data.pembayaran.FakePembayaranRepository
import id.desainajadulu.core.data.pembayaran.KeuanganPesanan
import id.desainajadulu.core.data.pembayaran.PembayaranRepository
import id.desainajadulu.core.desain.TokenDad
import id.desainajadulu.core.desain.komponen.BilahAtas
import id.desainajadulu.core.desain.komponen.FormatRupiah
import id.desainajadulu.core.desain.komponen.KartuDad
import id.desainajadulu.core.desain.komponen.KerangkaMemuat
import id.desainajadulu.core.desain.komponen.LayarGalat
import id.desainajadulu.core.desain.komponen.LayarKosong
import id.desainajadulu.core.desain.komponen.TombolKedua
import id.desainajadulu.core.desain.komponen.TombolUtama
import id.desainajadulu.fitur.pembayaran.R

const val TAG_KEUANGAN_PESANAN = "keuangan_pesanan"
internal val LEBAR_ISI_MAKS = 720.dp

/**
 * Ringkasan pembayaran pesanan (TASK-041, BYR-01; Stitch layar 1). Pembayaran yang menunggu verifikasi tidak
 * dihitung lunas: bukti unggahan bukan bukti dana diterima. Tombol Catat dan Ajukan refund mengikuti izin server.
 */
@Composable
fun LayarKeuanganPesanan(
    idPesanan: String,
    onKembali: () -> Unit,
    onCatat: () -> Unit,
    onAjukanRefund: () -> Unit,
    onBukaPembayaran: (String) -> Unit,
    onBukaRefund: (String) -> Unit,
    repositori: PembayaranRepository? = null,
    unggah: UnggahBukti? = null,
    model: KeuanganViewModel = viewModel(
        key = "keuangan-$idPesanan",
        factory = viewModelFactory {
            initializer { KeuanganViewModel(repositori ?: FakePembayaranRepository(), idPesanan, unggah) }
        }
    )
) {
    val keadaan by model.keadaan.collectAsStateWithLifecycle()
    MuatUlangSaatKembali(model::muat)
    val k = keadaan.keuangan
    Column(Modifier.fillMaxSize()) {
        BilahAtas(
            judul = k?.let { stringResource(R.string.bayar_keuangan_judul, it.pesanan.nomor) }
                ?: stringResource(R.string.bayar_keuangan_judul_memuat),
            onKembali = onKembali
        )
        when {
            k != null -> IsiKeuangan(keadaan, k, onCatat, onAjukanRefund, onBukaPembayaran, onBukaRefund)
            keadaan.memuat -> KerangkaMemuat(Modifier.padding(TokenDad.Jarak.j4))
            keadaan.kodeGalat == KODE_TIDAK_DITEMUKAN -> LayarKosong(
                judul = stringResource(R.string.bayar_pesanan_tidak_ditemukan),
                keterangan = keadaan.pesanGalat.orEmpty()
            )
            else -> LayarGalat(
                keterangan = keadaan.pesanGalat ?: stringResource(R.string.bayar_galat_muat),
                onCobaLagi = model::muat
            )
        }
    }
}

/** Memuat ulang setiap kali layar kembali tampil (misalnya setelah catat atau verifikasi), kecuali tampilan pertama. */
@Composable
internal fun MuatUlangSaatKembali(muat: () -> Unit) {
    val pertama = remember { mutableStateOf(true) }
    LifecycleResumeEffect(Unit) {
        if (pertama.value) pertama.value = false else muat()
        onPauseOrDispose {}
    }
}

@Composable
private fun IsiKeuangan(
    keadaan: KeadaanKeuangan,
    k: KeuanganPesanan,
    onCatat: () -> Unit,
    onAjukanRefund: () -> Unit,
    onBukaPembayaran: (String) -> Unit,
    onBukaRefund: (String) -> Unit
) {
    Column(Modifier.fillMaxSize()) {
        if (k.demo) LabelDemo()
        Column(
            modifier = Modifier.weight(
                1f
            ).fillMaxWidth().verticalScroll(rememberScrollState()).testTag(TAG_KEUANGAN_PESANAN),
            horizontalAlignment = Alignment.CenterHorizontally
        ) {
            Column(
                modifier = Modifier.widthIn(max = LEBAR_ISI_MAKS).fillMaxWidth().padding(TokenDad.Jarak.j4),
                verticalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j3)
            ) {
                Text(
                    stringResource(R.string.bayar_pesanan_pelanggan, k.pesanan.judul, k.pesanan.pelanggan.nama),
                    style = MaterialTheme.typography.bodyMedium,
                    color = MaterialTheme.colorScheme.onSurfaceVariant
                )
                KartuAngka(k)
                KartuBuktiTertunda(keadaan.buktiTertunda)
                JudulBagian(stringResource(R.string.bayar_riwayat))
                if (k.pembayaran.isEmpty()) {
                    Text(stringResource(R.string.bayar_belum_ada), style = MaterialTheme.typography.bodyMedium)
                }
                k.pembayaran.forEach { p -> KartuRingkasBayar(p, onKlik = { onBukaPembayaran(p.id) }) }
                if (k.refund.isNotEmpty()) {
                    JudulBagian(stringResource(R.string.refund_riwayat))
                    k.refund.forEach { r -> KartuRingkasRefund(r, onKlik = { onBukaRefund(r.id) }) }
                }
            }
        }
        HorizontalDivider()
        Row(
            modifier =
            Modifier
                .widthIn(max = LEBAR_ISI_MAKS)
                .fillMaxWidth()
                .padding(horizontal = TokenDad.Jarak.j4, vertical = TokenDad.Jarak.j2)
                .align(Alignment.CenterHorizontally),
            horizontalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j2)
        ) {
            TombolKedua(
                teks = stringResource(R.string.refund_ajukan),
                onKlik = onAjukanRefund,
                modifier = Modifier.weight(1f),
                aktif = k.bolehAjukanRefund,
                alasanNonaktif = k.alasanTidakBolehRefund
            )
            TombolUtama(
                teks = stringResource(R.string.bayar_catat),
                onKlik = onCatat,
                modifier = Modifier.weight(1f),
                aktif = k.bolehCatat,
                alasanNonaktif = k.alasanTidakBolehCatat
            )
        }
    }
}

@Composable
private fun KartuAngka(k: KeuanganPesanan) {
    KartuDad(Modifier.fillMaxWidth()) {
        Text(stringResource(R.string.bayar_sisa), style = MaterialTheme.typography.labelLarge)
        Text(FormatRupiah.teks(k.sisaRp), style = MaterialTheme.typography.headlineMedium, fontWeight = FontWeight.Bold)
        Text(
            if (k.dpTerverifikasi) {
                stringResource(R.string.bayar_dp_terverifikasi)
            } else {
                stringResource(R.string.bayar_dp_belum, FormatRupiah.teks(k.dpSyaratRp))
            },
            style = MaterialTheme.typography.labelLarge,
            color = if (k.dpTerverifikasi) MaterialTheme.colorScheme.onSurface else MaterialTheme.colorScheme.error
        )
        HorizontalDivider()
        BarisNilai(stringResource(R.string.bayar_total), FormatRupiah.teks(k.totalRp))
        BarisNilai(stringResource(R.string.bayar_terverifikasi), FormatRupiah.teks(k.terverifikasiRp))
        BarisNilai(stringResource(R.string.bayar_menunggu), FormatRupiah.teks(k.menungguVerifikasiRp))
        if (k.menungguVerifikasiRp > 0) {
            Text(
                stringResource(R.string.bayar_menunggu_keterangan),
                style = MaterialTheme.typography.bodySmall,
                color = MaterialTheme.colorScheme.onSurfaceVariant
            )
        }
        if (k.direfundRp > 0) BarisNilai(stringResource(R.string.bayar_direfund), FormatRupiah.teks(k.direfundRp))
        if (k.kelebihanRp > 0) {
            BarisNilai(stringResource(R.string.bayar_kelebihan), FormatRupiah.teks(k.kelebihanRp), penting = true)
        }
    }
}
