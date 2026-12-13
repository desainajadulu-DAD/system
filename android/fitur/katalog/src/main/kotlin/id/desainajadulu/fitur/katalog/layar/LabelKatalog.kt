package id.desainajadulu.fitur.katalog.layar

import androidx.compose.foundation.text.input.InputTransformation
import androidx.compose.foundation.text.input.TextFieldBuffer
import androidx.compose.runtime.Composable
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.unit.dp
import id.desainajadulu.core.data.HasilData
import id.desainajadulu.core.data.KodeGalatKlien
import id.desainajadulu.core.data.katalog.EstimasiProduk
import id.desainajadulu.core.data.katalog.JalurProduk
import id.desainajadulu.core.data.katalog.KeadaanHarga
import id.desainajadulu.core.umum.ZonaWib
import id.desainajadulu.core.umum.formatTanggal
import id.desainajadulu.fitur.katalog.R
import java.time.LocalDate
import java.time.OffsetDateTime

/** Lebar isi paling besar di tablet, agar baris tidak terlalu panjang dibaca. */
internal val LEBAR_ISI_MAKSIMAL = 720.dp

/** Batas digit kolom angka kalkulator; cukup untuk ukuran dan jumlah wajar, kalkulator menolak yang terlalu besar. */
private const val DIGIT_MAKS = 9

private val LABEL_HARGA = mapOf(
    KeadaanHarga.BERLAKU to R.string.katalog_harga_berlaku,
    KeadaanHarga.MENUNGGU to R.string.katalog_harga_menunggu,
    KeadaanHarga.PENAWARAN to R.string.katalog_harga_penawaran
)

private val LABEL_STATUS = mapOf(
    "DRAF" to R.string.katalog_status_draf,
    "PERLU_VERIFIKASI" to R.string.katalog_status_verifikasi,
    "AKTIF" to R.string.katalog_status_aktif,
    "NONAKTIF" to R.string.katalog_status_nonaktif
)

private val LABEL_JALUR = mapOf(
    JalurProduk.CETAK to R.string.katalog_jalur_cetak,
    JalurProduk.PROYEK to R.string.katalog_jalur_proyek
)

@Composable
private fun label(peta: Map<String, Int>, kode: String): String = peta[kode]?.let { stringResource(it) } ?: kode

@Composable
internal fun labelHarga(kode: String) = label(LABEL_HARGA, kode)

@Composable
internal fun labelStatus(kode: String) = label(LABEL_STATUS, kode)

@Composable
internal fun labelJalur(kode: String) = label(LABEL_JALUR, kode)

@Composable
internal fun teksEstimasi(e: EstimasiProduk?): String = when (e?.satuan) {
    null -> stringResource(R.string.katalog_belum_diatur)
    "MINGGU" -> stringResource(R.string.katalog_estimasi_minggu, e.min, e.maks)
    else -> stringResource(R.string.katalog_estimasi_hari_kerja, e.min, e.maks)
}

/** Pesan galat server sudah berbahasa Indonesia; galat di sisi HP memakai teks aplikasi. */
@Composable
internal fun pesanGalat(galat: HasilData.Galat): String = galat.pesan ?: when (galat.kode) {
    KodeGalatKlien.JARINGAN_GAGAL -> stringResource(R.string.katalog_galat_jaringan)
    else -> stringResource(R.string.katalog_galat_umum)
}

/** Tanggal `2026-12-11` atau waktu ISO menjadi `11 Desember 2026` (WIB); teks aslinya bila tidak terbaca. */
internal fun tanggalSingkat(teks: String): String = runCatching {
    formatTanggal(LocalDate.parse(teks).atStartOfDay(ZonaWib).toInstant())
}.recoverCatching { formatTanggal(OffsetDateTime.parse(teks).toInstant()) }.getOrDefault(teks)

/** Kolom ukuran dan jumlah hanya menerima angka bulat; titik, koma, dan minus dibuang. */
internal object SaringanAngkaBulat : InputTransformation {
    override fun TextFieldBuffer.transformInput() {
        val bersih = asCharSequence().filter(Char::isDigit).take(DIGIT_MAKS).toString()
        if (bersih != asCharSequence().toString()) replace(0, length, bersih)
    }
}
