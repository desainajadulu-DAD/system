package id.desainajadulu.fitur.kasir.model

/**
 * Perhitungan tutup kasir (KSR-06). Pecahan rupiah adalah uang yang beredar, bukan angka bisnis;
 * koin dan kertas Rp 1.000 digabung. Sama dengan `DAFTAR_PECAHAN_RUPIAH` di kontrak `kasir`.
 */
object HitungKas {
    val PECAHAN_RUPIAH: List<Long> = listOf(100_000, 50_000, 20_000, 10_000, 5_000, 2_000, 1_000, 500, 200, 100)

    /** Uang di laci yang seharusnya ada: saldo awal ditambah tunai masuk. Non-tunai tidak masuk laci. */
    fun seharusnya(saldoAwalRp: Long, ringkasan: RingkasanSesi): Long = saldoAwalRp + ringkasan.tunaiMasukRp

    /** Jumlah uang dari hasil hitung per pecahan. */
    fun total(rincian: Map<Long, Int>): Long = rincian.entries.sumOf { (pecahan, jumlah) -> pecahan * jumlah }
}
