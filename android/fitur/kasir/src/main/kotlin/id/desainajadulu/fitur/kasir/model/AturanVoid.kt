package id.desainajadulu.fitur.kasir.model

import id.desainajadulu.core.data.kasir.KeputusanVoid
import id.desainajadulu.core.data.kasir.OrangKasir
import id.desainajadulu.core.data.kasir.PengajuanVoid
import id.desainajadulu.core.data.kasir.TransaksiSesi
import id.desainajadulu.core.data.kasir.TransaksiVoid

/** Status pengajuan void (kontrak `kasir-void`, TASK-117). */
enum class StatusVoid(val kode: String) {
    MENUNGGU("MENUNGGU"),
    DISETUJUI("DISETUJUI"),
    DITOLAK("DITOLAK"),
    KEDALUWARSA("KEDALUWARSA");

    companion object {
        fun dariKode(kode: String?): StatusVoid? = entries.firstOrNull { it.kode == kode }
    }
}

/** Tab layar void: transaksi sesi yang bisa dibatalkan, dan antrean persetujuan Manager/Owner. */
enum class TabVoid { TRANSAKSI, PERSETUJUAN }

/**
 * Aturan void di HP (TASK-117, keputusan Owner N21). Keputusan resmi tetap di server; aturan ini hanya untuk
 * menampilkan hasil tindakan segera dan untuk data contoh.
 */
object AturanVoid {
    const val PANJANG_ALASAN_MAKS = 500

    /** Alasan sah: tidak kosong setelah dipangkas dan paling banyak 500 huruf. */
    fun alasanSah(alasan: String): Boolean = alasan.trim().length in 1..PANJANG_ALASAN_MAKS

    /**
     * Terapkan pengajuan terbaru ke daftar transaksi sesi. Disetujui = dibatalkan; menunggu atau disetujui tidak bisa
     * diajukan lagi; ditolak boleh diajukan ulang.
     */
    fun terapkan(transaksi: List<TransaksiSesi>, pengajuan: PengajuanVoid): List<TransaksiSesi> = transaksi.map { t ->
        if (t.id != pengajuan.transaksi.id) {
            t
        } else {
            val status = StatusVoid.dariKode(pengajuan.status)
            t.copy(
                pengajuanVoid = pengajuan,
                dibatalkan = status == StatusVoid.DISETUJUI,
                bolehDiajukanVoid = status == StatusVoid.DITOLAK
            )
        }
    }

    /** Antrean persetujuan hanya berisi yang masih menunggu, terbaru di atas. */
    fun gantiMenunggu(menunggu: List<PengajuanVoid>, pengajuan: PengajuanVoid): List<PengajuanVoid> {
        val tanpa = menunggu.filterNot { it.id == pengajuan.id }
        return if (pengajuan.status == StatusVoid.MENUNGGU.kode) listOf(pengajuan) + tanpa else tanpa
    }

    /** Pengajuan baru untuk data contoh (di HP saja). Penyetuju mengikuti N21. */
    fun pengajuanContoh(
        transaksi: TransaksiSesi,
        alasan: String,
        pengaju: OrangKasir,
        peranPengaju: String?,
        pada: String
    ) = PengajuanVoid(
        id = "void-hp-${transaksi.id}-${pada.hashCode()}",
        transaksi = TransaksiVoid(
            transaksi.id,
            transaksi.nomor,
            transaksi.totalRp,
            transaksi.metode,
            transaksi.dibuatPada
        ),
        sesiId = "",
        alasan = alasan.trim(),
        status = StatusVoid.MENUNGGU.kode,
        diajukanOleh = pengaju,
        diajukanPada = pada,
        peranPenyetuju = if (peranPengaju == "MANAGER") "OWNER" else "MANAGER",
        keputusan = null,
        uangDikembalikanRp = null,
        bolehDiputuskan = false
    )

    /** Keputusan untuk data contoh (di HP saja). Tunai yang disetujui dikembalikan dari laci sebesar total. */
    fun putuskanContoh(pengajuan: PengajuanVoid, setuju: Boolean, catatan: String?, pemutus: OrangKasir, pada: String) =
        pengajuan.copy(
            status = if (setuju) StatusVoid.DISETUJUI.kode else StatusVoid.DITOLAK.kode,
            keputusan = KeputusanVoid(pemutus, pada, catatan?.trim()?.ifBlank { null }),
            uangDikembalikanRp = if (setuju && pengajuan.transaksi.metode == MetodeBayar.TUNAI.name) {
                pengajuan.transaksi.totalRp
            } else {
                null
            },
            bolehDiputuskan = false
        )
}
