package id.desainajadulu.internal.navigasi

import androidx.annotation.DrawableRes
import androidx.annotation.StringRes
import id.desainajadulu.internal.R

/** Menu utama: menu bawah di HP dan rel navigasi di tablet. Urutan di sini adalah urutan tampil. */
enum class MenuUtama(
    @param:StringRes val label: Int,
    @param:DrawableRes val ikon: Int,
    val ruteGraf: String,
    val ruteAwal: String
) {
    BERANDA(R.string.menu_beranda, R.drawable.ikon_beranda, Rute.GRAF_BERANDA, Rute.BERANDA),
    PESANAN(R.string.menu_pesanan, R.drawable.ikon_pesanan, Rute.GRAF_PESANAN, Rute.DAFTAR_PESANAN),
    KASIR(R.string.menu_kasir, R.drawable.ikon_kasir, Rute.GRAF_KASIR, Rute.KASIR),
    PRODUKSI(R.string.menu_produksi, R.drawable.ikon_produksi, Rute.GRAF_PRODUKSI, Rute.PRODUKSI),
    LAINNYA(R.string.menu_lainnya, R.drawable.ikon_lainnya, Rute.GRAF_LAINNYA, Rute.LAINNYA)
}

/**
 * Isi menu per peran, dari kolom "Hak utama" PRD bagian 2 dan sejalan dengan bilah samping web (TASK-008).
 * Beranda dan Lainnya selalu ada. Produksi mencakup antrean desain, SPK, dan QC.
 * Tafsiran yang belum tegas di PRD dicatat di `docs/keputusan-terbuka.md` (N8).
 */
private val MENU_PERAN: Map<PeranInternal, Set<MenuUtama>> =
    mapOf(
        PeranInternal.OWNER to MenuUtama.entries.toSet(),
        // Verifikasi pembayaran, tutup kasir, tutup pesanan; tidak mengurus produksi.
        PeranInternal.MANAGER to setOf(MenuUtama.PESANAN, MenuUtama.KASIR),
        // Pelanggan, penawaran, kasir, SPK, QC dan serah terima printshop.
        PeranInternal.ADMIN to setOf(MenuUtama.PESANAN, MenuUtama.KASIR, MenuUtama.PRODUKSI),
        // Antrean desain dan produksi cetak; tanpa data pembayaran.
        PeranInternal.DESAINER to setOf(MenuUtama.PRODUKSI),
        // Konten dan kanal digital ada di Lainnya; tidak mengubah pesanan atau pembayaran.
        PeranInternal.PERIKLANAN to emptySet(),
        PeranInternal.KEPALA_PRODUKSI to setOf(MenuUtama.PRODUKSI),
        PeranInternal.PRODUKSI to setOf(MenuUtama.PRODUKSI)
    )

/**
 * Peran yang punya izin lihat master data (MST) di server (migrasi 0005): katalog untuk penawaran, kasir, dan
 * konten. Server tetap memeriksa izin; ini hanya menyembunyikan pintu yang pasti ditolak.
 */
private val PERAN_KATALOG =
    setOf(PeranInternal.OWNER, PeranInternal.MANAGER, PeranInternal.ADMIN, PeranInternal.PERIKLANAN)

/** `true` bila [peran] boleh membuka Katalog dan harga dari menu Lainnya. Peran yang belum dikenal: tidak. */
fun bolehBukaKatalog(peran: PeranInternal?): Boolean = peran in PERAN_KATALOG

/**
 * Menu untuk [peran]. Peran yang belum dikenal aplikasi (`null`, misalnya peran baru di server) hanya mendapat
 * Beranda dan Lainnya, sesuai prinsip akses seminimal mungkin.
 */
fun menuUntukPeran(peran: PeranInternal?): List<MenuUtama> {
    val izin = peran?.let { MENU_PERAN.getValue(it) }.orEmpty() + MenuUtama.BERANDA + MenuUtama.LAINNYA
    return MenuUtama.entries.filter { it in izin }
}
