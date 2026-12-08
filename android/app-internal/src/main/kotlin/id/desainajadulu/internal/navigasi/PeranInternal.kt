package id.desainajadulu.internal.navigasi

import androidx.annotation.StringRes
import id.desainajadulu.internal.R

/**
 * Tujuh peran internal (PRD bagian 2). Pelanggan tidak memakai aplikasi ini.
 * Peran pengguna berasal dari sesi login (TASK-017); nama konstanta sama dengan kode peran di server.
 */
enum class PeranInternal(@param:StringRes val label: Int) {
    OWNER(R.string.peran_owner),
    MANAGER(R.string.peran_manager),
    ADMIN(R.string.peran_admin),
    DESAINER(R.string.peran_desainer),
    PERIKLANAN(R.string.peran_periklanan),
    KEPALA_PRODUKSI(R.string.peran_kepala_produksi),
    PRODUKSI(R.string.peran_produksi)
    ;

    companion object {
        /** Peran dari kode server, atau `null` bila kodenya belum dikenal versi aplikasi ini. */
        fun dariKode(kode: String): PeranInternal? = entries.firstOrNull { it.name == kode }
    }
}
