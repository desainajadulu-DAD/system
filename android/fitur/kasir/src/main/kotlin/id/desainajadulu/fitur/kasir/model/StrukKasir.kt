package id.desainajadulu.fitur.kasir.model

import id.desainajadulu.core.printer.BarisBayar
import id.desainajadulu.core.printer.BarisBelanja
import id.desainajadulu.core.printer.KepalaStruk
import id.desainajadulu.core.printer.Struk
import id.desainajadulu.core.umum.ZonaWib
import id.desainajadulu.fitur.kasir.layar.TransaksiSelesai
import java.time.Instant
import java.time.format.DateTimeFormatter

/** Waktu ringkas agar muat satu baris di kertas 58 mm, misalnya `10-12-2026 09.12 WIB`. */
private val FORMAT_WAKTU_STRUK: DateTimeFormatter = DateTimeFormatter.ofPattern(
    "dd-MM-yyyy HH.mm 'WIB'"
).withZone(ZonaWib)

/**
 * Identitas toko di kepala struk, disalin dari `docs/kanal-digital.md` dan `docs/data-situs-publik.md`.
 * SEMENTARA sampai pengaturan kanal ada di server (`docs/kanal-digital.md` bagian 1: disimpan satu kali di
 * sistem); setelah itu nilainya dibaca dari pengaturan (keputusan N37).
 */
val KEPALA_STRUK_DAD = KepalaStruk(
    nama = "Desain Aja Dulu",
    alamat = "Jl. P. Sumatera Lk 02, Kel. Tualang, Kec. Padang Hulu, Kota Tebing Tinggi 20624",
    whatsapp = "0812-3491-5936",
    tautanMaps = "https://goo.gl/maps/xfe6G7URBT4vQNRB8"
)

/** Teks berbahasa Indonesia untuk struk, diambil dari sumber daya layar agar sama dengan aplikasi. */
data class LabelStruk(val metode: String, val kembalian: String, val status: String, val penutup: String)

/** Transaksi kasir menjadi struk yang siap disusun untuk kertas 58/80 mm atau teks WhatsApp. */
fun TransaksiSelesai.keStruk(namaKasir: String?, label: LabelStruk): Struk {
    val tunai = metode == MetodeBayar.TUNAI
    val bayar = buildList {
        add(BarisBayar(label.metode, diterimaRp))
        if (tunai) add(BarisBayar(label.kembalian, kembalianRp))
    }
    return Struk(
        kepala = KEPALA_STRUK_DAD,
        nomor = nomor,
        waktu = if (dibuatPada > 0) FORMAT_WAKTU_STRUK.format(Instant.ofEpochMilli(dibuatPada)) else "-",
        kasir = namaKasir,
        belanja = keranjang.baris.map {
            BarisBelanja(
                nama = it.produk.nama,
                keterangan = it.produk.varian.ifBlank { null },
                jumlah = it.jumlah,
                satuan = it.produk.satuan,
                hargaSatuanRp = it.produk.hargaRp,
                subtotalRp = it.subtotalRp,
                catatan = it.catatan
            )
        },
        totalRp = keranjang.totalRp,
        bayar = bayar,
        status = label.status,
        penutup = label.penutup,
        pelanggan = pelanggan?.nama,
        nomorAmbil = nomorAmbil
    )
}
