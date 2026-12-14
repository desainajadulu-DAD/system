package id.desainajadulu.fitur.pesanan.model

import id.desainajadulu.core.data.pesanan.KueriDaftarPesanan
import id.desainajadulu.core.desain.komponen.StatusPesanan

/** Saringan daftar pesanan (PSN-09) yang disimpan di `SavedStateHandle`. */
data class SaringanPesanan(
    val status: StatusPesanan? = null,
    val jalur: String? = null,
    val penanggungJawab: String? = null,
    val tenggat: String? = null,
    val terlambat: Boolean = false
) {
    /** Jumlah saringan selain status yang sedang aktif, untuk tombol "Hapus saringan". */
    val jumlahAktif: Int
        get() = listOf(status != null, jalur != null, penanggungJawab != null, tenggat != null, terlambat).count { it }

    fun keKueri(cari: String): KueriDaftarPesanan = KueriDaftarPesanan(
        status = status?.name,
        jalur = jalur,
        penanggungJawab = penanggungJawab,
        tenggat = tenggat,
        terlambat = terlambat,
        cari = cari.trim().ifEmpty { null }
    )
}
