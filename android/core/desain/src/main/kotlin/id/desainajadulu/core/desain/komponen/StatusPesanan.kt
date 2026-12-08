package id.desainajadulu.core.desain.komponen

import androidx.annotation.StringRes
import id.desainajadulu.core.desain.R
import id.desainajadulu.core.desain.WarnaStatus
import id.desainajadulu.core.desain.WarnaStatusDad

/**
 * Dua belas status pesanan dari `docs/PRD.md` bagian 5.2 beserta nama tampilan dan warna chipnya.
 * PRD memakai lima kelompok warna: abu-abu, oranye, teal, merah, dan hijau.
 */
enum class StatusPesanan(@param:StringRes val label: Int) {
    INQUIRY(R.string.dad_status_inquiry),
    PENAWARAN_TERKIRIM(R.string.dad_status_penawaran_terkirim),
    MENUNGGU_DP(R.string.dad_status_menunggu_dp),
    PROSES_DESAIN(R.string.dad_status_proses_desain),
    MENUNGGU_PERSETUJUAN_DESAIN(R.string.dad_status_menunggu_persetujuan_desain),
    PRODUKSI(R.string.dad_status_produksi),
    QC(R.string.dad_status_qc),
    PERBAIKAN(R.string.dad_status_perbaikan),
    MENUNGGU_PELUNASAN(R.string.dad_status_menunggu_pelunasan),
    SIAP_DISERAHKAN(R.string.dad_status_siap_diserahkan),
    SELESAI(R.string.dad_status_selesai),
    DIBATALKAN(R.string.dad_status_dibatalkan);

    /** Warna chip sesuai kolom "Warna chip" PRD 5.2. */
    val warna: WarnaStatus
        get() =
            when (this) {
                INQUIRY, DIBATALKAN -> WarnaStatusDad.draf
                PENAWARAN_TERKIRIM, MENUNGGU_DP, MENUNGGU_PERSETUJUAN_DESAIN, MENUNGGU_PELUNASAN ->
                    WarnaStatusDad.menunggu
                PROSES_DESAIN, PRODUKSI, QC -> WarnaStatusDad.dikerjakan
                PERBAIKAN -> WarnaStatusDad.bermasalah
                SIAP_DISERAHKAN, SELESAI -> WarnaStatusDad.selesai
            }
}
