package id.desainajadulu.fitur.pesanan.layar

/** Masukan formulir catatan dari layar lain, lewat `SavedStateHandle` entri detail (aturan 3.1 butir 3). */
data class CatatanMasuk(
    /** Catatan yang baru disimpan staf dan belum dikirim ke server; `null` bila tidak ada. */
    val baru: String?,
    /** Draf yang belum disimpan; hanya tampil di HP ini. */
    val draf: String?,
    val onBaruDiproses: () -> Unit
)
