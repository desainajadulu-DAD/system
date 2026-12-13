package id.desainajadulu.fitur.pelanggan.layar

import androidx.annotation.StringRes
import androidx.compose.runtime.Composable
import androidx.compose.ui.res.stringResource
import id.desainajadulu.core.data.HasilData
import id.desainajadulu.core.data.KodeGalatKlien
import id.desainajadulu.core.umum.AlasanTanpaTitik
import id.desainajadulu.core.umum.formatTanggal
import id.desainajadulu.fitur.pelanggan.R
import java.time.OffsetDateTime

/** Label tampilan kode kontrak pelanggan, sama dengan `label-pelanggan.ts` di web. */

private val LABEL_JENIS = mapOf(
    "PERORANGAN" to R.string.pelanggan_jenis_perorangan,
    "UMKM" to R.string.pelanggan_jenis_umkm,
    "KORPORAT" to R.string.pelanggan_jenis_korporat
)

private val LABEL_SUMBER = mapOf(
    "DATANG_LANGSUNG" to R.string.pelanggan_sumber_datang,
    "WA" to R.string.pelanggan_sumber_wa,
    "GMAPS" to R.string.pelanggan_sumber_gmaps,
    "IG" to R.string.pelanggan_sumber_ig,
    "TT" to R.string.pelanggan_sumber_tt,
    "FB" to R.string.pelanggan_sumber_fb,
    "YT" to R.string.pelanggan_sumber_yt,
    "SITUS" to R.string.pelanggan_sumber_situs,
    "TOKOPEDIA" to R.string.pelanggan_sumber_tokopedia,
    "REKOMENDASI" to R.string.pelanggan_sumber_rekomendasi,
    "LAINNYA" to R.string.pelanggan_sumber_lainnya
)

private val LABEL_ALAMAT = mapOf("KIRIM" to R.string.pelanggan_label_kirim, "PASANG" to R.string.pelanggan_label_pasang)

private val LABEL_RIWAYAT = mapOf(
    "PENAWARAN" to R.string.pelanggan_riwayat_penawaran,
    "PESANAN" to R.string.pelanggan_riwayat_pesanan,
    "PEMBAYARAN" to R.string.pelanggan_riwayat_pembayaran,
    "KOMPLAIN" to R.string.pelanggan_riwayat_komplain
)

/** Kode yang belum dikenal versi aplikasi ini ditampilkan apa adanya, bukan membuat aplikasi berhenti. */
@Composable
private fun label(peta: Map<String, Int>, kode: String): String = peta[kode]?.let { stringResource(it) } ?: kode

@Composable
internal fun labelJenis(kode: String) = label(LABEL_JENIS, kode)

@Composable
internal fun labelSumber(kode: String) = label(LABEL_SUMBER, kode)

@Composable
internal fun labelAlamat(kode: String) = label(LABEL_ALAMAT, kode)

@Composable
internal fun labelRiwayat(kode: String) = label(LABEL_RIWAYAT, kode)

@StringRes
internal fun pesanGalatKolom(galat: GalatKolom): Int = when (galat) {
    GalatKolom.NAMA_KOSONG -> R.string.pelanggan_galat_nama_kosong
    GalatKolom.TERLALU_PANJANG -> R.string.pelanggan_galat_terlalu_panjang
    GalatKolom.NOMOR_TIDAK_SAH -> R.string.pelanggan_galat_nomor
    GalatKolom.NOMOR_TERDAFTAR -> R.string.pelanggan_galat_nomor_terdaftar
    GalatKolom.JENIS_KOSONG -> R.string.pelanggan_galat_jenis
    GalatKolom.SUMBER_KOSONG -> R.string.pelanggan_galat_sumber
    GalatKolom.ALAMAT_KOSONG -> R.string.pelanggan_galat_alamat
    GalatKolom.TAUTAN_BUKAN_MAPS -> R.string.pelanggan_galat_tautan
}

@StringRes
internal fun pesanTanpaTitik(alasan: AlasanTanpaTitik): Int = when (alasan) {
    AlasanTanpaTitik.BUKAN_TAUTAN -> R.string.pelanggan_maps_bukan_tautan
    AlasanTanpaTitik.BUKAN_GOOGLE_MAPS -> R.string.pelanggan_maps_bukan_google
    AlasanTanpaTitik.TAUTAN_PENDEK -> R.string.pelanggan_maps_pendek
    AlasanTanpaTitik.TITIK_TIDAK_ADA -> R.string.pelanggan_maps_tanpa_titik
}

/** Pesan galat server sudah berbahasa Indonesia; galat di sisi HP memakai teks aplikasi. */
@Composable
internal fun pesanGalat(galat: HasilData.Galat): String = galat.pesan ?: when (galat.kode) {
    KodeGalatKlien.JARINGAN_GAGAL -> stringResource(R.string.pelanggan_galat_jaringan)
    else -> stringResource(R.string.pelanggan_galat_umum)
}

/** Waktu ISO dari server menjadi `10 Desember 2026` (WIB); teks aslinya bila tidak terbaca. */
internal fun tanggalSingkat(iso: String): String =
    runCatching { formatTanggal(OffsetDateTime.parse(iso).toInstant()) }.getOrDefault(iso)
