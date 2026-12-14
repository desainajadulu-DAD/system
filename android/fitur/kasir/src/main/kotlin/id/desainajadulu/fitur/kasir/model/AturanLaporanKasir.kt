package id.desainajadulu.fitur.kasir.model

import java.time.LocalDate
import java.time.format.DateTimeParseException

/** Arah selisih tutup kasir: ditulis dengan kata agar tidak bergantung pada tanda minus atau warna saja. */
enum class ArahSelisih { COCOK, KURANG, LEBIH }

/** Aturan tampilan laporan harian kasir (TASK-119). Angka uang dihitung server; di sini hanya tanggal dan label. */
object AturanLaporanKasir {
    fun arahSelisih(selisihRp: Long): ArahSelisih = when {
        selisihRp < 0 -> ArahSelisih.KURANG
        selisihRp > 0 -> ArahSelisih.LEBIH
        else -> ArahSelisih.COCOK
    }

    /** Tanggal `TTTT-BB-HH` digeser [hari]; `null` bila tanggal tidak sah. */
    fun geserTanggal(tanggal: String, hari: Long): String? = bacaTanggal(tanggal)?.plusDays(hari)?.toString()

    /** Laporan hari esok belum ada: tombol hari berikutnya mati pada hari ini (WIB) dan sesudahnya. */
    fun bolehMaju(tanggal: String, hariIni: LocalDate): Boolean = bacaTanggal(tanggal)?.isBefore(hariIni) == true

    private fun bacaTanggal(tanggal: String): LocalDate? = try {
        LocalDate.parse(tanggal)
    } catch (_: DateTimeParseException) {
        null
    }
}
