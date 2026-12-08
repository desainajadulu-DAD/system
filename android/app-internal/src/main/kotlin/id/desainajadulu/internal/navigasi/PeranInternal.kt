package id.desainajadulu.internal.navigasi

import androidx.annotation.StringRes
import id.desainajadulu.internal.R

/**
 * Tujuh peran internal (PRD bagian 2). Pelanggan tidak memakai aplikasi ini.
 * Sampai login dibuat (TASK-017), peran dipilih sebagai peran contoh di menu Lainnya.
 */
enum class PeranInternal(@param:StringRes val label: Int) {
    OWNER(R.string.peran_owner),
    MANAGER(R.string.peran_manager),
    ADMIN(R.string.peran_admin),
    DESAINER(R.string.peran_desainer),
    PERIKLANAN(R.string.peran_periklanan),
    KEPALA_PRODUKSI(R.string.peran_kepala_produksi),
    PRODUKSI(R.string.peran_produksi)
}
