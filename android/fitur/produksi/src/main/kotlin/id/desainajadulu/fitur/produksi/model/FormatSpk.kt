@file:Suppress("TooManyFunctions") // pemformat kecil untuk satu modul; dipisah per berkas justru menyulitkan dicari

package id.desainajadulu.fitur.produksi.model

import android.net.Uri
import androidx.annotation.StringRes
import id.desainajadulu.core.data.spk.JalurSpk
import id.desainajadulu.core.data.spk.LokasiSpk
import id.desainajadulu.core.data.spk.StatusSpk
import id.desainajadulu.core.data.spk.StatusTahap
import id.desainajadulu.core.data.spk.TabAntreanSpk
import id.desainajadulu.core.desain.WarnaStatus
import id.desainajadulu.core.desain.WarnaStatusDad
import id.desainajadulu.core.umum.LocaleIndonesia
import id.desainajadulu.core.umum.Titik
import id.desainajadulu.core.umum.ZonaWib
import id.desainajadulu.core.umum.tautanBukaTitik
import id.desainajadulu.fitur.produksi.R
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
fun tanggalSpk(iso: String): String = try {
    rapikan(LocalDate.parse(iso).format(formatTanggal))
} catch (_: DateTimeParseException) {
    iso
}

/** Waktu server (ISO dengan zona) menjadi `13 Des 2026, 15.10` WIB. */
fun waktuSpk(iso: String): String = try {
    rapikan(formatWaktu.format(OffsetDateTime.parse(iso)))
} catch (_: DateTimeParseException) {
    iso
}

/**
 * Tautan Google Maps untuk lokasi proyek: titik bila sudah ditandai di data pelanggan, selain itu pencarian alamat.
 */
fun tautanMapsLokasi(lokasi: LokasiSpk): String {
    val lintang = lokasi.lintang
    val bujur = lokasi.bujur
    return if (lintang != null && bujur != null) {
        tautanBukaTitik(Titik(lintang, bujur))
    } else {
        "https://www.google.com/maps/search/?api=1&query=${Uri.encode(lokasi.alamat)}"
    }
}

@StringRes
fun namaTabSpk(tab: TabAntreanSpk): Int = when (tab) {
    TabAntreanSpk.CETAK -> R.string.prd_tab_cetak
    TabAntreanSpk.PROYEK -> R.string.prd_tab_proyek
    TabAntreanSpk.TERTAHAN -> R.string.prd_tab_tertahan
}

@StringRes
fun kosongTabSpk(tab: TabAntreanSpk): Int = when (tab) {
    TabAntreanSpk.CETAK -> R.string.prd_kosong_cetak
    TabAntreanSpk.PROYEK -> R.string.prd_kosong_proyek
    TabAntreanSpk.TERTAHAN -> R.string.prd_kosong_tertahan
}

@StringRes
fun urutanTabSpk(tab: TabAntreanSpk): Int = when (tab) {
    TabAntreanSpk.CETAK -> R.string.prd_urutan_cetak
    TabAntreanSpk.PROYEK -> R.string.prd_urutan_proyek
    TabAntreanSpk.TERTAHAN -> R.string.prd_urutan_tertahan
}

@StringRes
fun namaStatusSpk(status: String): Int = when (status) {
    StatusSpk.SIAP_DIKERJAKAN -> R.string.prd_status_siap
    StatusSpk.TERTAHAN -> R.string.prd_status_tertahan
    StatusSpk.SELESAI -> R.string.prd_status_selesai
    else -> R.string.prd_status_dikerjakan
}

/** Warna status mengikuti `docs/desain/arah-visual.md` bagian 2: tertahan merah, dikerjakan teal, selesai hijau. */
fun warnaStatusSpk(status: String): WarnaStatus = when (status) {
    StatusSpk.SIAP_DIKERJAKAN -> WarnaStatusDad.draf
    StatusSpk.TERTAHAN -> WarnaStatusDad.bermasalah
    StatusSpk.SELESAI -> WarnaStatusDad.selesai
    else -> WarnaStatusDad.dikerjakan
}

@StringRes
fun namaStatusTahap(status: String): Int = when (status) {
    StatusTahap.DIKERJAKAN -> R.string.prd_tahap_dikerjakan
    StatusTahap.SELESAI -> R.string.prd_tahap_selesai
    else -> R.string.prd_tahap_belum
}

fun warnaStatusTahap(status: String): WarnaStatus = when (status) {
    StatusTahap.DIKERJAKAN -> WarnaStatusDad.dikerjakan
    StatusTahap.SELESAI -> WarnaStatusDad.selesai
    else -> WarnaStatusDad.draf
}

@StringRes
fun namaJalurSpk(jalur: String): Int = if (jalur ==
    JalurSpk.PROYEK
) {
    R.string.prd_jalur_proyek
} else {
    R.string.prd_jalur_cetak
}
