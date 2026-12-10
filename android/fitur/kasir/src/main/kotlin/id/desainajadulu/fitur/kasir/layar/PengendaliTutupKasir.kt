package id.desainajadulu.fitur.kasir.layar

import id.desainajadulu.fitur.kasir.data.GudangKasir
import id.desainajadulu.fitur.kasir.model.HitungKas
import id.desainajadulu.fitur.kasir.model.PenutupanLokal
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch

/** Isian layar tutup kasir. Nilai tidak pernah dikosongkan saat galat (UI UX Pro Max: preserve input). */
data class KeadaanTutup(
    val rincian: Map<Long, Int> = emptyMap(),
    val alasan: String = "",
    /** Kasir sudah menekan "Tutup kasir" sekali: galat isian mulai ditampilkan. */
    val sudahDicoba: Boolean = false,
    val tanyaKonfirmasi: Boolean = false,
    val menyimpan: Boolean = false
) {
    val uangFisikRp: Long get() = HitungKas.total(rincian)

    fun selisihRp(seharusnyaRp: Long): Long = uangFisikRp - seharusnyaRp

    /** Selisih tidak nol wajib beralasan (KSR-06). */
    fun alasanKurang(seharusnyaRp: Long): Boolean = selisihRp(seharusnyaRp) != 0L && alasan.isBlank()
}

/**
 * Alur tutup kasir (KSR-06; `docs/desain/kasir-tutup-dan-draf.md` bagian 3):
 * ringkasan → hitung uang per pecahan → selisih dan alasan → konfirmasi → menunggu verifikasi Manager.
 * Hasil tutup tidak bisa diubah. Verifikasi oleh Manager (bukan pencatat) ada di server, TASK-070.
 */
class PengendaliTutupKasir internal constructor(
    private val cakupan: CoroutineScope,
    private val keadaan: MutableStateFlow<KeadaanKasir>,
    private val gudang: GudangKasir,
    private val jam: () -> Long
) {
    /** Masuk ke layar tutup kasir. Hanya bila kasir buka dan tidak ada transaksi yang sedang berjalan. */
    fun mulai(): Boolean {
        val sekarang = keadaan.value
        if (!sekarang.kasirBuka || !sekarang.keranjang.kosong) return false
        keadaan.update { it.copy(tutup = it.tutup ?: KeadaanTutup()) }
        return true
    }

    fun ubahJumlah(pecahanRp: Long, jumlah: Int) = ubahIsian {
        val rincian = if (jumlah <= 0) it.rincian - pecahanRp else it.rincian + (pecahanRp to jumlah)
        it.copy(rincian = rincian)
    }

    fun ubahAlasan(teks: String) = ubahIsian { it.copy(alasan = teks) }

    /** Tombol "Tutup kasir": periksa isian, lalu tanya konfirmasi. Isian tetap utuh bila ada galat. */
    fun ajukan() = ubahIsian {
        val galat = it.alasanKurang(keadaan.value.seharusnyaDiLaciRp)
        it.copy(sudahDicoba = true, tanyaKonfirmasi = !galat)
    }

    /** "Hitung ulang" di dialog konfirmasi. */
    fun hitungUlang() = ubahIsian { it.copy(tanyaKonfirmasi = false) }

    /** Simpan penutupan. Sesi berubah menjadi ditutup dan layar hasil ditampilkan. */
    fun konfirmasi() {
        val sekarang = keadaan.value
        val isian = sekarang.tutup?.takeIf { !it.menyimpan && !it.alasanKurang(sekarang.seharusnyaDiLaciRp) }
        val sesi = sekarang.sesi
        if (isian == null || sesi == null) return
        val penutupan =
            PenutupanLokal(
                rincian = isian.rincian,
                uangFisikRp = isian.uangFisikRp,
                seharusnyaRp = sekarang.seharusnyaDiLaciRp,
                alasanSelisih = isian.alasan.trim().takeIf { isian.selisihRp(sekarang.seharusnyaDiLaciRp) != 0L },
                ditutupPada = jam()
            )
        keadaan.update { it.copy(tutup = isian.copy(menyimpan = true, tanyaKonfirmasi = false)) }
        cakupan.launch {
            gudang.tutupSesi(sesi.id, penutupan)
            val ditutup = sesi.copy(penutupan = penutupan)
            keadaan.update { it.copy(sesi = null, transaksiSesi = emptyList(), tutup = null, hasilTutup = ditutup) }
        }
    }

    /** Keluar dari layar tutup kasir tanpa menutup; isian dibuang. */
    fun batal() = keadaan.update { if (it.tutup?.menyimpan == true) it else it.copy(tutup = null) }

    /** Dari layar hasil ke layar buka kasir. */
    fun selesai() = keadaan.update { it.copy(hasilTutup = null) }

    private fun ubahIsian(ubah: (KeadaanTutup) -> KeadaanTutup) = keadaan.update { k ->
        val isian = k.tutup
        if (isian == null || isian.menyimpan) k else k.copy(tutup = ubah(isian))
    }
}
