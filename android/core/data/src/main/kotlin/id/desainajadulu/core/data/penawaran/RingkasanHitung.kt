package id.desainajadulu.core.data.penawaran

/**
 * Hitungan pratinjau penawaran di HP agar staf melihat total saat mengetik. Angka resmi tetap dari server
 * (respons `Penawaran`); layar menggantinya dengan angka server setelah disimpan.
 *
 * Pembulatan diskon persen dan nominal termin **sementara**: dibulatkan ke bawah per rupiah, sisanya masuk
 * termin terakhir, sampai aturan pembulatan N4 diputuskan Owner. Server memakai aturan yang sama dengan pengaturan.
 */
data class RingkasanHitung(
    val subtotalRp: Long,
    val diskonRp: Long,
    val totalRp: Long,
    /** Nominal per termin, urut sama dengan isian; kosong bila total persen belum 100%. */
    val terminRp: List<Long>
)

fun subtotalBaris(b: IsianBarisPenawaran): Long = b.hargaSatuanRp * b.jumlah

fun hitungPenawaran(isi: IsiPenawaran): RingkasanHitung {
    val subtotal = isi.baris.sumOf(::subtotalBaris) + isi.biayaTambahan.sumOf { it.nominalRp }
    val diskon = isi.diskon?.let { hitungDiskon(it, subtotal) } ?: 0L
    val total = (subtotal - diskon).coerceAtLeast(0)
    val persen = isi.termin.sumOf { it.persenBp }
    val termin = if (persen == SERATUS_PERSEN_BP) bagiTermin(total, isi.termin.map { it.persenBp }) else emptyList()
    return RingkasanHitung(subtotal, diskon, total, termin)
}

fun hitungDiskon(d: IsianDiskon, subtotalRp: Long): Long = when (d.jenis) {
    JenisDiskon.PERSEN -> subtotalRp * (d.nilaiBp ?: 0) / SERATUS_PERSEN_BP
    else -> d.nominalRp ?: 0L
}

/** Bagi [totalRp] per persen basis poin; dibulatkan ke bawah dan sisa pembagian masuk termin terakhir. */
fun bagiTermin(totalRp: Long, persenBp: List<Int>): List<Long> {
    if (persenBp.isEmpty()) return emptyList()
    val awal = persenBp.dropLast(1).map { totalRp * it / SERATUS_PERSEN_BP }
    return awal + (totalRp - awal.sum())
}
