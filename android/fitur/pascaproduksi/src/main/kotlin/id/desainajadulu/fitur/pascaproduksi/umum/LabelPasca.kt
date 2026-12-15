package id.desainajadulu.fitur.pascaproduksi.umum

import androidx.annotation.StringRes
import id.desainajadulu.core.data.qc.StatusQc
import id.desainajadulu.core.data.serahterima.CaraSerahTerima
import id.desainajadulu.core.data.serahterima.StatusSerahTerima
import id.desainajadulu.core.desain.WarnaStatus
import id.desainajadulu.core.desain.WarnaStatusDad
import id.desainajadulu.fitur.pascaproduksi.R

@StringRes
fun namaJalur(jalur: String): Int = if (jalur == "PROYEK") R.string.pas_jalur_proyek else R.string.pas_jalur_cetak

fun warnaJalur(jalur: String): WarnaStatus = if (jalur == "PROYEK") WarnaStatusDad.draf else WarnaStatusDad.dikerjakan

@StringRes
fun namaKelompokQc(kelompok: String): Int = when (kelompok) {
    "UKURAN" -> R.string.qc_kel_ukuran
    "BAHAN" -> R.string.qc_kel_bahan
    "WARNA" -> R.string.qc_kel_warna
    "FINISHING" -> R.string.qc_kel_finishing
    "KONSTRUKSI" -> R.string.qc_kel_konstruksi
    "FUNGSI" -> R.string.qc_kel_fungsi
    "JUMLAH" -> R.string.qc_kel_jumlah
    else -> R.string.qc_kel_kebersihan
}

@StringRes
fun namaStatusQc(status: String): Int = when (status) {
    StatusQc.MENUNGGU -> R.string.qc_status_menunggu
    StatusQc.PERBAIKAN -> R.string.qc_status_perbaikan
    StatusQc.MENUNGGU_KEPUTUSAN -> R.string.qc_status_keputusan
    StatusQc.LULUS -> R.string.qc_status_lulus
    else -> R.string.qc_status_ditolak
}

fun warnaStatusQc(status: String): WarnaStatus = when (status) {
    StatusQc.MENUNGGU, StatusQc.MENUNGGU_KEPUTUSAN -> WarnaStatusDad.menunggu
    StatusQc.LULUS -> WarnaStatusDad.selesai
    else -> WarnaStatusDad.bermasalah
}

@StringRes
fun namaStatusSerahTerima(status: String): Int = when (status) {
    StatusSerahTerima.MENUNGGU -> R.string.srt_status_menunggu
    StatusSerahTerima.SEBAGIAN -> R.string.srt_status_sebagian
    else -> R.string.srt_status_selesai
}

fun warnaStatusSerahTerima(status: String): WarnaStatus = when (status) {
    StatusSerahTerima.MENUNGGU -> WarnaStatusDad.menunggu
    StatusSerahTerima.SEBAGIAN -> WarnaStatusDad.dikerjakan
    else -> WarnaStatusDad.selesai
}

@StringRes
fun namaCara(cara: String): Int = when (cara) {
    CaraSerahTerima.AMBIL_DI_TOKO -> R.string.srt_cara_ambil
    CaraSerahTerima.EKSPEDISI -> R.string.srt_cara_ekspedisi
    else -> R.string.srt_cara_instalasi
}
