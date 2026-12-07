package id.desainajadulu.core.umum

private const val UKURAN_KELOMPOK_RIBUAN = 3
private const val PEMISAH_RIBUAN = '.'

/**
 * Mengubah nilai rupiah bulat menjadi teks tampilan, misalnya `1250000L` → `Rp1.250.000`.
 *
 * Uang di DAD selalu disimpan sebagai bilangan bulat rupiah (`Long`), tidak pernah pecahan,
 * jadi format ini tidak menampilkan sen. Nilai negatif ditulis `-Rp1.250.000`.
 * Dibuat tanpa `NumberFormat` agar hasilnya sama di JVM dan semua versi Android.
 */
fun formatRupiah(nilai: Long): String {
    // toString() aman untuk Long.MIN_VALUE, berbeda dengan abs() yang meluap.
    val angka = nilai.toString().removePrefix("-")
    val berkelompok = StringBuilder()
    angka.forEachIndexed { indeks, digit ->
        val sisaDigit = angka.length - indeks
        if (indeks > 0 && sisaDigit % UKURAN_KELOMPOK_RIBUAN == 0) {
            berkelompok.append(PEMISAH_RIBUAN)
        }
        berkelompok.append(digit)
    }
    val tanda = if (nilai < 0) "-" else ""
    return "${tanda}Rp$berkelompok"
}

// SENGAJA MELANGGAR KTLINT (bukti TASK-004, akan dihapus)
val   contohLanggar=1
