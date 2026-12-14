package id.desainajadulu.fitur.pesanan.layar

import androidx.annotation.StringRes
import androidx.compose.runtime.Composable
import androidx.compose.ui.res.stringResource
import id.desainajadulu.core.data.HasilData
import id.desainajadulu.core.data.KodeGalatKlien
import id.desainajadulu.core.data.pesanan.JalurPesanan
import id.desainajadulu.core.data.pesanan.SaringanTenggat
import id.desainajadulu.core.desain.komponen.StatusPesanan
import id.desainajadulu.core.umum.LocaleIndonesia
import id.desainajadulu.core.umum.ZonaWib
import id.desainajadulu.fitur.pesanan.R
import java.time.LocalDate
import java.time.OffsetDateTime
import java.time.format.DateTimeFormatter

/** Status dari kode server; `null` bila kode belum dikenal versi aplikasi ini (ditampilkan apa adanya). */
internal fun statusDari(kode: String): StatusPesanan? = StatusPesanan.entries.firstOrNull { it.name == kode }

@Composable
internal fun labelStatus(kode: String): String = statusDari(kode)?.let { stringResource(it.label) } ?: kode

@StringRes
internal fun labelJalur(jalur: String): Int = when (jalur) {
    JalurPesanan.CETAK -> R.string.psn_jalur_cetak
    JalurPesanan.PROYEK -> R.string.psn_jalur_proyek
    else -> R.string.psn_jalur_gabungan
}

@StringRes
internal fun judulJalur(jalur: String): Int =
    if (jalur == JalurPesanan.CETAK) R.string.psn_jalur_cetak_judul else R.string.psn_jalur_proyek_judul

@StringRes
internal fun labelTenggat(tenggat: String?): Int = when (tenggat) {
    SaringanTenggat.HARI_INI -> R.string.psn_tenggat_hari_ini
    SaringanTenggat.MINGGU_INI -> R.string.psn_tenggat_minggu_ini
    else -> R.string.psn_tenggat_semua
}

@Composable
internal fun pesanGalat(galat: HasilData.Galat): String = galat.pesan ?: when (galat.kode) {
    KodeGalatKlien.JARINGAN_GAGAL -> stringResource(R.string.psn_galat_jaringan)
    else -> stringResource(R.string.psn_galat_umum)
}

private val formatHariBulan: DateTimeFormatter = DateTimeFormatter.ofPattern("d MMM", LocaleIndonesia)
private val formatTanggalPenuh: DateTimeFormatter = DateTimeFormatter.ofPattern("d MMM yyyy", LocaleIndonesia)

/** Tanggal `2026-12-18` menjadi `18 Des`; teks aslinya bila tidak terbaca. */
internal fun tanggalPendek(tanggal: String): String =
    runCatching { LocalDate.parse(tanggal).format(formatHariBulan) }.getOrDefault(tanggal)

/** Tanggal `2026-12-18` menjadi `18 Des 2026`. */
internal fun tanggalPenuh(tanggal: String): String =
    runCatching { LocalDate.parse(tanggal).format(formatTanggalPenuh) }.getOrDefault(tanggal)

/** Waktu ISO server menjadi tanggal pendek WIB, misalnya `12 Des`. */
internal fun waktuPendek(iso: String): String = runCatching {
    OffsetDateTime.parse(iso).atZoneSameInstant(ZonaWib).toLocalDate().format(formatHariBulan)
}.getOrDefault(iso)
