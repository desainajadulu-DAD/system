package id.desainajadulu.fitur.katalog

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.semantics
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import id.desainajadulu.core.data.katalog.Produk
import id.desainajadulu.core.data.katalog.Varian
import id.desainajadulu.core.desain.TokenDad
import id.desainajadulu.core.desain.komponen.KartuDad
import id.desainajadulu.core.desain.komponen.KerangkaMemuat
import id.desainajadulu.core.desain.komponen.LayarGalat
import id.desainajadulu.core.desain.komponen.TombolUtama

/**
 * Detail produk: kode, jalur, kategori, satuan jual, status, estimasi pengerjaan, dan setiap varian dengan MOQ,
 * kelipatan, dan rentang harga. Produk tanpa harga resmi ditandai "harga lewat penawaran" dan tombol
 * Hitung harga nonaktif dengan alasannya (MST-08).
 */
@Composable
fun LayarDetailProduk(onHitung: (String) -> Unit, onKembali: () -> Unit, model: DetailProdukViewModel) {
    val keadaan by model.keadaan.collectAsStateWithLifecycle()
    val produk = (keadaan as? KeadaanData.Berhasil)?.data
    Column(Modifier.fillMaxSize()) {
        BilahAtasKatalog(judul = produk?.nama ?: stringResource(R.string.katalog_judul), onKembali = onKembali)
        when (val k = keadaan) {
            KeadaanData.Memuat -> KerangkaMemuat(Modifier.padding(TokenDad.Jarak.j4), jumlahBaris = 6)
            is KeadaanData.Galat -> LayarGalat(keterangan = teksGalat(k.kode, k.pesan), onCobaLagi = model::muatUlang)
            is KeadaanData.Berhasil -> IsiDetail(k.data, onHitung = { onHitung(k.data.id) })
        }
    }
}

@Composable
private fun IsiDetail(produk: Produk, onHitung: () -> Unit) {
    Column(
        modifier = Modifier.fillMaxSize().verticalScroll(rememberScrollState()),
        horizontalAlignment = Alignment.CenterHorizontally
    ) {
        Column(
            modifier =
            Modifier
                .widthIn(max = LEBAR_ISI_MAKSIMAL)
                .fillMaxWidth()
                .padding(TokenDad.Jarak.j4),
            verticalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j3)
        ) {
            KartuDad(Modifier.fillMaxWidth()) {
                BarisInfo(stringResource(R.string.katalog_detail_kode), produk.kode)
                BarisInfo(stringResource(R.string.katalog_detail_jalur), teksJalur(produk.jalur))
                BarisInfo(stringResource(R.string.katalog_detail_kategori), produk.kategori)
                BarisInfo(stringResource(R.string.katalog_detail_satuan), produk.satuanJual)
                BarisInfo(stringResource(R.string.katalog_detail_status), teksStatus(produk.status))
                BarisInfo(stringResource(R.string.katalog_detail_estimasi), teksEstimasi(produk.estimasi))
            }
            Text(
                text = stringResource(R.string.katalog_detail_varian),
                style = MaterialTheme.typography.titleMedium,
                modifier = Modifier.padding(top = TokenDad.Jarak.j2).semantics { heading() }
            )
            produk.varian.forEach { KartuVarian(it, produk.satuanJual) }
            TombolUtama(
                teks = stringResource(R.string.katalog_hitung_harga),
                onKlik = onHitung,
                modifier = Modifier.fillMaxWidth().padding(top = TokenDad.Jarak.j2),
                aktif = produk.adaHarga,
                alasanNonaktif = stringResource(R.string.katalog_alasan_tanpa_harga)
            )
        }
    }
}

@Composable
private fun KartuVarian(varian: Varian, satuan: String) {
    KartuDad(Modifier.fillMaxWidth()) {
        Text(varian.nama, style = MaterialTheme.typography.titleSmall)
        val moq = varian.moq
        val kelipatan = varian.kelipatan
        BarisInfo(
            stringResource(R.string.katalog_detail_moq),
            if (moq ==
                null
            ) {
                stringResource(R.string.katalog_belum_ditetapkan)
            } else {
                stringResource(R.string.katalog_moq, moq, satuan)
            }
        )
        BarisInfo(
            stringResource(R.string.katalog_detail_kelipatan),
            if (kelipatan == null) {
                stringResource(R.string.katalog_belum_ditetapkan)
            } else {
                stringResource(R.string.katalog_kelipatan, kelipatan, satuan)
            }
        )
        val harga = varian.harga
        if (harga == null) {
            BarisInfo(
                stringResource(R.string.katalog_detail_harga),
                stringResource(R.string.katalog_harga_lewat_penawaran)
            )
        } else {
            harga.tingkat.forEachIndexed { indeks, tingkat ->
                BarisInfo(
                    if (indeks == 0) stringResource(R.string.katalog_detail_harga) else "",
                    teksTingkatHarga(harga, tingkat, satuan)
                )
            }
        }
        varian.catatan?.let {
            Text(
                text = it,
                style = MaterialTheme.typography.bodySmall,
                color = MaterialTheme.colorScheme.onSurfaceVariant,
                modifier = Modifier.padding(top = TokenDad.Jarak.j1)
            )
        }
    }
}
