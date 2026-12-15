package id.desainajadulu.fitur.desain.model

import androidx.annotation.StringRes
import id.desainajadulu.core.data.desain.StatusDesain
import id.desainajadulu.core.data.desain.StatusVersi
import id.desainajadulu.core.data.desain.TabAntreanDesain
import id.desainajadulu.core.desain.WarnaStatus
import id.desainajadulu.core.desain.WarnaStatusDad
import id.desainajadulu.core.umum.LocaleIndonesia
import id.desainajadulu.core.umum.ZonaWib
import id.desainajadulu.fitur.desain.R
import java.time.LocalDate
import java.time.OffsetDateTime
import java.time.format.DateTimeFormatter
import java.time.format.DateTimeParseException

private val formatTanggal: DateTimeFormatter = DateTimeFormatter.ofPattern("d MMM yyyy", LocaleIndonesia)
private val formatWaktu: DateTimeFormatter =
    DateTimeFormatter.ofPattern("d MMM yyyy, HH.mm", LocaleIndonesia).withZone(ZonaWib)

/** Titik singkatan setelah huruf ("Des.") dibuang; titik jam ("15.10") tidak tersentuh. */
private val titikSingkatan = Regex("""(?<=\p{L})\.""")

private fun rapikan(teks: String) = teks.replace(titikSingkatan, "")

/** `2026-12-15` menjadi `15 Des 2026`. Teks yang bukan tanggal dikembalikan apa adanya. */
fun tanggalDesain(iso: String): String = try {
    rapikan(LocalDate.parse(iso).format(formatTanggal))
} catch (_: DateTimeParseException) {
    iso
}

/** Waktu server (ISO dengan zona) menjadi `13 Des 2026, 15.10` WIB. */
fun waktuDesain(iso: String): String = try {
    rapikan(formatWaktu.format(OffsetDateTime.parse(iso)))
} catch (_: DateTimeParseException) {
    iso
}

private const val KB = 1024L

/** Ukuran berkas untuk dibaca orang: `240 KB`, `1,2 MB`. */
fun ukuranBerkas(byte: Long): String = when {
    byte < KB -> "$byte B"
    byte < KB * KB -> "${byte / KB} KB"
    else -> String.format(LocaleIndonesia, "%.1f MB", byte.toDouble() / (KB * KB))
}

@StringRes
fun namaTab(tab: TabAntreanDesain): Int = when (tab) {
    TabAntreanDesain.DIKERJAKAN -> R.string.dsn_tab_dikerjakan
    TabAntreanDesain.MENUNGGU_PELANGGAN -> R.string.dsn_tab_menunggu
    TabAntreanDesain.REVISI_MASUK -> R.string.dsn_tab_revisi
    TabAntreanDesain.CEK_SIAP_CETAK -> R.string.dsn_tab_siap_cetak
}

@StringRes
fun kosongTab(tab: TabAntreanDesain): Int = when (tab) {
    TabAntreanDesain.DIKERJAKAN -> R.string.dsn_kosong_dikerjakan
    TabAntreanDesain.MENUNGGU_PELANGGAN -> R.string.dsn_kosong_menunggu
    TabAntreanDesain.REVISI_MASUK -> R.string.dsn_kosong_revisi
    TabAntreanDesain.CEK_SIAP_CETAK -> R.string.dsn_kosong_siap_cetak
}

@StringRes
fun namaStatusDesain(status: String): Int = when (status) {
    StatusDesain.MENUNGGU_PERSETUJUAN -> R.string.dsn_status_menunggu
    StatusDesain.REVISI_DIMINTA -> R.string.dsn_status_revisi
    StatusDesain.DISETUJUI -> R.string.dsn_status_disetujui
    StatusDesain.FINAL -> R.string.dsn_status_final
    else -> R.string.dsn_status_dikerjakan
}

/** Warna status mengikuti `docs/desain/arah-visual.md` bagian 2: menunggu oranye, revisi merah, selesai hijau. */
fun warnaStatusDesain(status: String): WarnaStatus = when (status) {
    StatusDesain.MENUNGGU_PERSETUJUAN -> WarnaStatusDad.menunggu
    StatusDesain.REVISI_DIMINTA -> WarnaStatusDad.bermasalah
    StatusDesain.DISETUJUI, StatusDesain.FINAL -> WarnaStatusDad.selesai
    else -> WarnaStatusDad.dikerjakan
}

@StringRes
fun namaStatusVersi(status: String): Int = when (status) {
    StatusVersi.MENUNGGU_PERSETUJUAN -> R.string.dsn_versi_menunggu
    StatusVersi.REVISI_DIMINTA -> R.string.dsn_versi_revisi
    StatusVersi.DISETUJUI -> R.string.dsn_versi_disetujui
    else -> R.string.dsn_versi_draf
}

fun warnaStatusVersi(status: String): WarnaStatus = when (status) {
    StatusVersi.MENUNGGU_PERSETUJUAN -> WarnaStatusDad.menunggu
    StatusVersi.REVISI_DIMINTA -> WarnaStatusDad.bermasalah
    StatusVersi.DISETUJUI -> WarnaStatusDad.selesai
    else -> WarnaStatusDad.draf
}

@StringRes
fun namaJalur(jalur: String): Int = if (jalur == "PROYEK") R.string.dsn_jalur_proyek else R.string.dsn_jalur_cetak
