package id.desainajadulu.core.printer

private const val KOLOM_58_MM = 32
private const val KOLOM_80_MM = 48

/** Lebar kertas yang didukung beserta jumlah huruf per baris pada huruf normal (font A). */
enum class LebarKertas(val kolom: Int, val label: String) {
    MM58(KOLOM_58_MM, "58 mm"),
    MM80(KOLOM_80_MM, "80 mm")
}

/** Identitas toko di kepala struk. Isinya dari pengaturan kanal, tidak ditulis mati di tata letak. */
data class KepalaStruk(val nama: String, val alamat: String, val whatsapp: String, val tautanMaps: String?)

data class BarisBelanja(
    val nama: String,
    val keterangan: String?,
    val jumlah: Int,
    val satuan: String,
    val hargaSatuanRp: Long,
    val subtotalRp: Long,
    /** Catatan pesanan baris ini (TASK-115), misalnya teks stempel; dicetak menjorok di bawah rincian. */
    val catatan: String? = null
)

/** Satu baris pembayaran, misalnya "Tunai" dan "Kembalian". */
data class BarisBayar(val label: String, val nilaiRp: Long)

data class Struk(
    val kepala: KepalaStruk,
    val nomor: String,
    /** Sudah diformat, misalnya `13 Des 2026 09.12 WIB`. */
    val waktu: String,
    val kasir: String?,
    val belanja: List<BarisBelanja>,
    val totalRp: Long,
    val bayar: List<BarisBayar>,
    val status: String,
    val penutup: String,
    /** Nama pelanggan; `null` untuk pelanggan umum (TASK-114). */
    val pelanggan: String? = null,
    /** Nomor ambil (TASK-116), dicetak besar agar mudah disebut saat mengambil; `null` bila tidak ada. */
    val nomorAmbil: String? = null
)

/** Satu baris di kertas; dipakai bersama untuk byte ESC/POS dan teks WhatsApp agar isinya selalu sama. */
sealed interface BarisCetak {
    data class Teks(
        val isi: String,
        val rata: Rata = Rata.KIRI,
        val tebal: Boolean = false,
        val besar: Boolean = false
    ) : BarisCetak

    data object Garis : BarisCetak

    data class Qr(val data: String, val keterangan: String) : BarisCetak
}

/** Menyusun struk menjadi baris-baris selebar kertas, lalu ke byte ESC/POS atau teks biasa. */
object TataLetakStruk {
    private const val UMPAN_AKHIR = 3
    private const val INDEN_CATATAN = "    "

    fun susun(struk: Struk, lebar: LebarKertas): List<BarisCetak> = buildList {
        val k = lebar.kolom
        val kepala = struk.kepala
        add(BarisCetak.Teks(kepala.nama, Rata.TENGAH, tebal = true, besar = kepala.nama.length * 2 <= k))
        bungkus(kepala.alamat, k).forEach { add(BarisCetak.Teks(it, Rata.TENGAH)) }
        add(BarisCetak.Teks("WA ${kepala.whatsapp}", Rata.TENGAH))
        add(BarisCetak.Garis)
        struk.nomorAmbil?.let {
            val teks = "NO. AMBIL $it"
            // Huruf besar memakan dua kolom; nomor yang sangat panjang dicetak ukuran biasa agar tidak terpotong.
            add(BarisCetak.Teks(teks, Rata.TENGAH, tebal = true, besar = teks.length <= k / 2))
            add(BarisCetak.Garis)
        }
        add(BarisCetak.Teks(kiriKanan("No", struk.nomor, k)))
        add(BarisCetak.Teks(kiriKanan("Waktu", struk.waktu, k)))
        struk.kasir?.let { add(BarisCetak.Teks(kiriKanan("Kasir", it, k))) }
        struk.pelanggan?.let { add(BarisCetak.Teks(kiriKanan("Pelanggan", it, k))) }
        add(BarisCetak.Garis)
        struk.belanja.forEach { b ->
            val nama = listOfNotNull(b.nama, b.keterangan).joinToString(" - ")
            bungkus(nama, k).forEach { add(BarisCetak.Teks(it)) }
            val rincian = "  ${b.jumlah} ${b.satuan} x ${rupiah(b.hargaSatuanRp)}"
            add(BarisCetak.Teks(kiriKanan(rincian, rupiah(b.subtotalRp), k)))
            b.catatan?.let { catatan ->
                add(BarisCetak.Teks("  Catatan:"))
                catatan.lines().filter { it.isNotBlank() }.forEach { baris ->
                    bungkus(baris, k - INDEN_CATATAN.length).forEach { add(BarisCetak.Teks(INDEN_CATATAN + it)) }
                }
            }
        }
        add(BarisCetak.Garis)
        add(BarisCetak.Teks(kiriKanan("TOTAL", rupiah(struk.totalRp), k), tebal = true))
        struk.bayar.forEach { add(BarisCetak.Teks(kiriKanan(it.label, rupiah(it.nilaiRp), k))) }
        add(BarisCetak.Teks(struk.status, Rata.TENGAH, tebal = true))
        add(BarisCetak.Garis)
        bungkus(struk.penutup, k).forEach { add(BarisCetak.Teks(it, Rata.TENGAH)) }
        kepala.tautanMaps?.let { add(BarisCetak.Qr(it, "Lokasi kami di Google Maps")) }
    }

    fun keEscPos(baris: List<BarisCetak>, lebar: LebarKertas): ByteArray {
        val p = PerintahEscPos().inisialisasi()
        baris.forEach { b ->
            when (b) {
                is BarisCetak.Teks -> p.rata(b.rata).tebal(b.tebal).besar(b.besar).teks(b.isi).baris()
                    .tebal(false).besar(false)
                BarisCetak.Garis -> p.rata(Rata.KIRI).teks("-".repeat(lebar.kolom)).baris()
                is BarisCetak.Qr -> p.rata(Rata.TENGAH).teks(b.keterangan).baris().kodeQr(b.data).baris()
            }
        }
        return p.rata(Rata.KIRI).umpan(UMPAN_AKHIR).potong().hasil()
    }

    /** Teks polos untuk dikirim lewat WhatsApp; kode QR diganti tautannya. */
    fun keTeks(baris: List<BarisCetak>, lebar: LebarKertas): String = baris.joinToString("\n") { b ->
        when (b) {
            is BarisCetak.Teks -> b.isi
            BarisCetak.Garis -> "-".repeat(lebar.kolom)
            is BarisCetak.Qr -> "${b.keterangan}: ${b.data}"
        }
    }

    /** `105000` menjadi `Rp105.000`; tanpa spasi agar muat di kertas 58 mm. */
    fun rupiah(nilai: Long): String {
        val angka = kotlin.math.abs(nilai).toString().reversed().chunked(3).joinToString(".").reversed()
        return (if (nilai < 0) "-Rp" else "Rp") + angka
    }

    /** Label di kiri dan nilai di kanan dalam satu baris; bila tidak muat, label dipotong, nilai tidak. */
    fun kiriKanan(kiri: String, kanan: String, kolom: Int): String {
        val ruangKiri = (kolom - kanan.length - 1).coerceAtLeast(0)
        val potong = if (kiri.length > ruangKiri) kiri.take(ruangKiri) else kiri
        return potong + " ".repeat((kolom - potong.length - kanan.length).coerceAtLeast(1)) + kanan
    }

    /** Membungkus teks per kata selebar [kolom]; kata yang lebih panjang dari baris dipenggal. */
    fun bungkus(teks: String, kolom: Int): List<String> {
        val hasil = mutableListOf<String>()
        var baris = ""
        teks.trim().split(Regex("\\s+")).flatMap { it.chunked(kolom) }.forEach { kata ->
            baris = when {
                baris.isEmpty() -> kata
                baris.length + 1 + kata.length <= kolom -> "$baris $kata"
                else -> {
                    hasil += baris
                    kata
                }
            }
        }
        if (baris.isNotEmpty()) hasil += baris
        return hasil
    }
}
