package id.desainajadulu.fitur.katalog

import androidx.compose.runtime.Composable
import androidx.compose.ui.res.stringResource
import id.desainajadulu.core.data.katalog.Estimasi
import id.desainajadulu.core.data.katalog.Harga
import id.desainajadulu.core.data.katalog.Jalur
import id.desainajadulu.core.data.katalog.MetodeHarga
import id.desainajadulu.core.data.katalog.SatuanEstimasi
import id.desainajadulu.core.data.katalog.StatusProduk
import id.desainajadulu.core.data.katalog.TingkatHarga
import id.desainajadulu.core.umum.formatRupiah

private const val CM2_PER_M2 = 10_000L
private const val DIGIT_PECAHAN_M2 = 4

/**
 * Luas dari cm² (bilangan bulat) ke teks m² berkoma desimal Indonesia, misalnya `11250` → `1,125`.
 * Hanya untuk tampilan; hitungan uang tetap memakai cm² dan rupiah bulat dari server.
 */
fun formatLuasM2(luasCm2: Long): String {
    val utuh = luasCm2 / CM2_PER_M2
    val pecahan = (luasCm2 % CM2_PER_M2).toString().padStart(DIGIT_PECAHAN_M2, '0').trimEnd('0')
    return if (pecahan.isEmpty()) utuh.toString() else "$utuh,$pecahan"
}

/** Sisakan digit saja dari isian angka, paling banyak [panjangMaksimal] digit. */
fun saringAngka(teks: String, panjangMaksimal: Int): String = teks.filter(Char::isDigit).take(panjangMaksimal)

@Composable
internal fun teksJalur(jalur: Jalur): String = stringResource(
    when (jalur) {
        Jalur.CETAK -> R.string.katalog_jalur_cetak
        Jalur.PROYEK -> R.string.katalog_jalur_proyek
    }
)

@Composable
internal fun teksStatus(status: StatusProduk): String = stringResource(
    when (status) {
        StatusProduk.DRAF -> R.string.katalog_status_draf
        StatusProduk.PERLU_VERIFIKASI -> R.string.katalog_status_perlu_verifikasi
        StatusProduk.AKTIF -> R.string.katalog_status_aktif
        StatusProduk.NONAKTIF -> R.string.katalog_status_nonaktif
    }
)

@Composable
internal fun teksEstimasi(estimasi: Estimasi?): String = when (estimasi?.satuan) {
    null -> stringResource(R.string.katalog_belum_ditetapkan)
    SatuanEstimasi.HARI_KERJA -> stringResource(R.string.katalog_estimasi_hari_kerja, estimasi.min, estimasi.maks)
    SatuanEstimasi.MINGGU -> stringResource(R.string.katalog_estimasi_minggu, estimasi.min, estimasi.maks)
}

/** Harga per satuan untuk satu rentang, misalnya "Rp25.000 per m²" atau "Rp85.000 per PCS". */
@Composable
internal fun teksHargaSatuan(metode: MetodeHarga, hargaRp: Long, satuan: String): String = when (metode) {
    MetodeHarga.PER_M2 -> stringResource(R.string.katalog_harga_per_m2, formatRupiah(hargaRp))
    MetodeHarga.PER_SATUAN -> stringResource(R.string.katalog_harga_per_satuan, formatRupiah(hargaRp), satuan)
}

/** Satu baris rentang harga, misalnya "2–11 PCS: Rp85.000 per PCS" atau "Mulai 12 PCS: Rp75.000 per PCS". */
@Composable
internal fun teksTingkatHarga(harga: Harga, tingkat: TingkatHarga, satuan: String): String {
    val nilai = teksHargaSatuan(harga.metode, tingkat.hargaRp, satuan)
    val maks = tingkat.jumlahMaks
    return if (maks == null) {
        stringResource(R.string.katalog_tingkat_terbuka, tingkat.jumlahMin, satuan, nilai)
    } else {
        stringResource(R.string.katalog_tingkat_rentang, tingkat.jumlahMin, maks, satuan, nilai)
    }
}
