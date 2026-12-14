package id.desainajadulu.core.printer

import android.content.Context

/** Printer terpilih dan lebar kertas; pengaturan per perangkat (HP kasir), bukan per akun. */
data class PilihanPrinter(val perangkat: PerangkatPrinter? = null, val lebar: LebarKertas = LebarKertas.MM58)

interface PenyimpanPrinter {
    fun baca(): PilihanPrinter

    fun simpan(pilihan: PilihanPrinter)
}

/** Disimpan di SharedPreferences HP: hanya nama dan alamat Bluetooth printer, tanpa data pribadi. */
class PenyimpanPrinterAndroid(context: Context) : PenyimpanPrinter {
    private val pref = context.applicationContext.getSharedPreferences(BERKAS, Context.MODE_PRIVATE)

    override fun baca(): PilihanPrinter {
        val alamat = pref.getString(ALAMAT, null)
        val nama = pref.getString(NAMA, null)
        val lebar = LebarKertas.entries.firstOrNull { it.name == pref.getString(LEBAR, null) } ?: LebarKertas.MM58
        val perangkat = if (alamat != null) PerangkatPrinter(nama ?: alamat, alamat) else null
        return PilihanPrinter(perangkat, lebar)
    }

    override fun simpan(pilihan: PilihanPrinter) {
        pref.edit()
            .putString(ALAMAT, pilihan.perangkat?.alamat)
            .putString(NAMA, pilihan.perangkat?.nama)
            .putString(LEBAR, pilihan.lebar.name)
            .apply()
    }

    private companion object {
        const val BERKAS = "printer_struk"
        const val ALAMAT = "alamat"
        const val NAMA = "nama"
        const val LEBAR = "lebar"
    }
}

/** Penyimpan di memori untuk tes dan pratinjau. */
class PenyimpanPrinterMemori(private var pilihan: PilihanPrinter = PilihanPrinter()) : PenyimpanPrinter {
    override fun baca(): PilihanPrinter = pilihan

    override fun simpan(pilihan: PilihanPrinter) {
        this.pilihan = pilihan
    }
}
