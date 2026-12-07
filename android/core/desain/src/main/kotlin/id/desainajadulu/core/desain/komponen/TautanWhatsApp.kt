package id.desainajadulu.core.desain.komponen

import java.net.URLEncoder

/** Pembuat tautan WhatsApp `wa.me` dengan pesan siap kirim. */
object TautanWhatsApp {
    private const val KODE_NEGARA = "62"
    private const val AWALAN_HP = "628"
    private val PEMISAH_DIBUANG = setOf(' ', '-', '.', '(', ')')

    /**
     * Mengubah nomor HP Indonesia ke format internasional tanpa plus: `0812…` atau `+62 812…` menjadi `62812…`.
     * Mengembalikan `null` bila bukan nomor HP Indonesia. Aturan panjang nomor belum ditetapkan Owner,
     * jadi tidak diperiksa di sini.
     */
    fun normalisasiNomor(nomor: String): String? {
        val angka = nomor.filterNot { it in PEMISAH_DIBUANG }.removePrefix("+")
        val internasional = if (angka.startsWith("0")) KODE_NEGARA + angka.drop(1) else angka
        val sah = internasional.length > AWALAN_HP.length &&
            internasional.startsWith(AWALAN_HP) &&
            internasional.all { it in '0'..'9' }
        return internasional.takeIf { sah }
    }

    /** Tautan `https://wa.me/<nomor>?text=<pesan>`, atau `null` bila nomor tidak sah. */
    fun buat(nomor: String, pesan: String): String? {
        val nomorSah = normalisasiNomor(nomor) ?: return null
        val pesanTerkode = URLEncoder.encode(pesan, "UTF-8").replace("+", "%20")
        return "https://wa.me/$nomorSah?text=$pesanTerkode"
    }
}
