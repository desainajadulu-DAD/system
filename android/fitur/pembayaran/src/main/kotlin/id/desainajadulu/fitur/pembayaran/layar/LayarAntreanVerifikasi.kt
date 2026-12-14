package id.desainajadulu.fitur.pembayaran.layar

import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.rememberScrollState
import androidx.compose.material3.FilterChip
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.stringResource
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewmodel.compose.viewModel
import androidx.lifecycle.viewmodel.initializer
import androidx.lifecycle.viewmodel.viewModelFactory
import id.desainajadulu.core.data.pembayaran.FakePembayaranRepository
import id.desainajadulu.core.data.pembayaran.MetodeBayar
import id.desainajadulu.core.data.pembayaran.PembayaranRepository
import id.desainajadulu.core.data.pembayaran.StatusPembayaran
import id.desainajadulu.core.desain.TokenDad
import id.desainajadulu.core.desain.komponen.BilahAtas
import id.desainajadulu.core.desain.komponen.DaftarDad
import id.desainajadulu.core.desain.komponen.FormatRupiah
import id.desainajadulu.core.desain.komponen.LayarKosong
import id.desainajadulu.fitur.pembayaran.R
import id.desainajadulu.fitur.pembayaran.model.namaMetode
import id.desainajadulu.fitur.pembayaran.model.namaStatusBayar

const val TAG_ANTREAN_VERIFIKASI = "antrean_verifikasi"

/**
 * Antrean verifikasi pembayaran (TASK-041, BYR-05; Stitch layar 3). Bawaannya pembayaran yang menunggu verifikasi.
 * Kartu yang dicatat oleh orang yang sedang masuk ditandai: ia tidak boleh memverifikasinya sendiri (R07).
 */
@Composable
fun LayarAntreanVerifikasi(
    onBukaPembayaran: (String) -> Unit,
    onKembali: (() -> Unit)? = null,
    repositori: PembayaranRepository? = null,
    model: AntreanVerifikasiViewModel = viewModel(
        key = "antrean-verifikasi",
        factory = viewModelFactory {
            initializer { AntreanVerifikasiViewModel(repositori ?: FakePembayaranRepository()) }
        }
    )
) {
    val keadaan by model.keadaan.collectAsStateWithLifecycle()
    MuatUlangSaatKembali(model::muat)
    Column(Modifier.fillMaxSize()) {
        BilahAtas(judul = stringResource(R.string.bayar_antrean_judul), onKembali = onKembali)
        if (keadaan.item.any { it.demo }) LabelDemo()
        Saringan(keadaan.status, keadaan.metode, onSaring = model::saring)
        keadaan.ringkasan?.takeIf { keadaan.item.isNotEmpty() }?.let {
            Text(
                stringResource(R.string.bayar_antrean_ringkasan, it.jumlah, FormatRupiah.teks(it.totalRp)),
                style = MaterialTheme.typography.bodySmall,
                color = MaterialTheme.colorScheme.onSurfaceVariant,
                modifier = Modifier.padding(horizontal = TokenDad.Jarak.j4, vertical = TokenDad.Jarak.j1)
            )
        }
        DaftarDad(
            item = keadaan.item,
            kunci = { it.id },
            kosong = {
                LayarKosong(
                    judul = stringResource(R.string.bayar_antrean_kosong),
                    keterangan = stringResource(R.string.bayar_antrean_kosong_keterangan)
                )
            },
            modifier = Modifier.fillMaxWidth().weight(1f).testTag(TAG_ANTREAN_VERIFIKASI),
            memuat = keadaan.memuat,
            pesanGalat = if (keadaan.galat) keadaan.pesanGalat ?: stringResource(R.string.bayar_galat_muat) else null,
            onCobaLagi = model::muat,
            memuatBerikutnya = keadaan.memuatBerikutnya,
            onMuatBerikutnya = keadaan.kursor?.let { { model.muatBerikutnya() } }
        ) { p ->
            Column(
                Modifier.fillMaxWidth().padding(horizontal = TokenDad.Jarak.j4, vertical = TokenDad.Jarak.j1),
                horizontalAlignment = Alignment.CenterHorizontally
            ) {
                Column(Modifier.widthIn(max = LEBAR_ISI_MAKS).fillMaxWidth()) {
                    KartuRingkasBayar(p, onKlik = { onBukaPembayaran(p.id) }, tampilkanPesanan = true)
                }
            }
        }
    }
}

private val PILIHAN_STATUS =
    listOf(StatusPembayaran.MENUNGGU, StatusPembayaran.TERVERIFIKASI, StatusPembayaran.DITOLAK, null)
private val PILIHAN_METODE = listOf(MetodeBayar.TRANSFER, MetodeBayar.QRIS, MetodeBayar.TUNAI)

@Composable
private fun Saringan(status: String?, metode: String?, onSaring: (String?, String?) -> Unit) {
    Row(
        Modifier.fillMaxWidth().horizontalScroll(rememberScrollState()).padding(horizontal = TokenDad.Jarak.j4),
        horizontalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j2)
    ) {
        PILIHAN_STATUS.forEach { s ->
            FilterChip(
                selected = status == s,
                onClick = { onSaring(s, metode) },
                label = {
                    Text(
                        if (s ==
                            null
                        ) {
                            stringResource(R.string.bayar_saring_semua)
                        } else {
                            stringResource(namaStatusBayar(s))
                        }
                    )
                },
                modifier = Modifier.heightIn(min = TokenDad.Jarak.areaSentuhMinimal)
            )
        }
        PILIHAN_METODE.forEach { m ->
            FilterChip(
                selected = metode == m,
                // Menekan metode yang sudah terpilih membuang saringan metode.
                onClick = { onSaring(status, if (metode == m) null else m) },
                label = { Text(stringResource(namaMetode(m))) },
                modifier = Modifier.heightIn(min = TokenDad.Jarak.areaSentuhMinimal)
            )
        }
    }
}
