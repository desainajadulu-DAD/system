package id.desainajadulu.internal.contoh

import id.desainajadulu.core.desain.komponen.StatusPesanan

/** Pesanan data contoh untuk kerangka navigasi. Diganti data API setelah backend pesanan (TASK-034) siap. */
data class PesananContoh(val nomor: String, val pelanggan: String, val status: StatusPesanan)

object DataContohPesanan {
    private const val JUMLAH = 40
    private const val PANJANG_NOMOR = 3

    val semua: List<PesananContoh> =
        (1..JUMLAH).map { urutan ->
            PesananContoh(
                nomor = "CONTOH-" + urutan.toString().padStart(PANJANG_NOMOR, '0'),
                pelanggan = "Pelanggan contoh $urutan",
                status = StatusPesanan.entries[urutan % StatusPesanan.entries.size]
            )
        }

    fun cari(nomor: String): PesananContoh? = semua.firstOrNull { it.nomor == nomor }

    fun saring(status: StatusPesanan?, kata: String): List<PesananContoh> {
        val kataRapi = kata.trim()
        return semua.filter { pesanan ->
            (status == null || pesanan.status == status) &&
                (
                    kataRapi.isEmpty() ||
                        pesanan.pelanggan.contains(kataRapi, ignoreCase = true) ||
                        pesanan.nomor.contains(kataRapi, ignoreCase = true)
                    )
        }
    }
}
