package id.desainajadulu.core.umum

/** Nomor WhatsApp pelanggan, aturan sama dengan `skemaNomorWhatsApp` di server. */

private val POLA_NOMOR = Regex("""^(08|628)\d{8,13}$""")
private val BUKAN_ANGKA_KETIKAN = Regex("""[\s\-+().]""")

/** Membuang spasi, tanda hubung, kurung, titik, dan tanda tambah yang biasa ikut saat menyalin nomor. */
fun bersihkanNomor(teks: String): String = teks.replace(BUKAN_ANGKA_KETIKAN, "")

/** Nomor sudah bersih, diawali `08` atau `628`, berisi 10–15 angka. */
fun nomorWhatsappSah(nomor: String): Boolean = POLA_NOMOR.matches(nomor)

/** `08…` menjadi `628…`, seperti yang disimpan server; `null` bila nomor tidak sah. */
fun bakukanNomor(nomor: String): String? = when {
    !nomorWhatsappSah(nomor) -> null
    nomor.startsWith("08") -> "62${nomor.substring(1)}"
    else -> nomor
}

/** Nomor lokal dikelompokkan 4-4-sisa, seperti nomor yang biasa didiktekan. */
private const val PANJANG_KELOMPOK = 4

/** `6281200001001` menjadi `0812-0000-1001`: format yang biasa dibaca dan didiktekan staf. */
fun tampilanWhatsapp(nomor: String): String {
    val lokal = if (nomor.startsWith("62")) "0${nomor.substring(2)}" else nomor
    val kedua = lokal.drop(PANJANG_KELOMPOK)
    return listOf(lokal.take(PANJANG_KELOMPOK), kedua.take(PANJANG_KELOMPOK), kedua.drop(PANJANG_KELOMPOK))
        .filter { it.isNotEmpty() }
        .joinToString("-")
}
