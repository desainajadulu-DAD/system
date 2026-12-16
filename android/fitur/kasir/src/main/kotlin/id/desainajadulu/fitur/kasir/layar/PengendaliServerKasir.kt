package id.desainajadulu.fitur.kasir.layar

import id.desainajadulu.fitur.kasir.data.GudangKasir
import id.desainajadulu.fitur.kasir.data.HasilServer
import id.desainajadulu.fitur.kasir.data.ServerKasir
import id.desainajadulu.fitur.kasir.data.SesiServer
import id.desainajadulu.fitur.kasir.model.KirimanTransaksi
import id.desainajadulu.fitur.kasir.model.LangkahKasir
import id.desainajadulu.fitur.kasir.model.TransaksiLokal
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch

/**
 * Sambungan layar kasir ke server (TASK-070, keputusan N38), dipisah dari [KasirViewModel] agar setiap kelas tetap
 * kecil. Tanpa [server] (data contoh) hanya [galatDitampilkan] yang berarti; tindakan lain tidak dipanggil.
 */
class PengendaliServerKasir internal constructor(
    private val scope: CoroutineScope,
    private val keadaan: MutableStateFlow<KeadaanKasir>,
    private val gudang: GudangKasir,
    private val server: ServerKasir?,
    private val buatId: () -> String
) {
    /** Isi transaksi yang terakhir dikirim beserta kuncinya, agar kirim ulang isi yang sama memakai kunci yang sama. */
    private var kirimanTertunda: Pair<KirimanTransaksi, String>? = null

    internal val aktif: Boolean get() = server != null

    /** Dipanggil sekali saat layar dibuat: tunggu draf HP dimuat, lalu ambil produk dan sesi resmi. */
    internal fun mulai() {
        if (server == null) return
        keadaan.update { it.copy(tersambungServer = true, produk = emptyList()) }
        scope.launch {
            keadaan.first { it.dimuat }
            muatProduk()
            sinkronSesi()
        }
    }

    internal fun buka(saldoAwalRp: Long) {
        val server = server ?: return
        keadaan.update { it.copy(memproses = true) }
        scope.launch {
            when (val hasil = server.buka(saldoAwalRp, buatId())) {
                is HasilServer.Berhasil -> {
                    keadaan.update { it.copy(memproses = false, hasilTutup = null, transaksiTerakhir = null) }
                    terapkanSesiServer(hasil.data)
                }
                is HasilServer.Gagal -> {
                    tampilkanGalat(hasil)
                    // Kirim ulang setelah sinyal putus bisa mendapati sesi yang ternyata sudah dibuka.
                    if (hasil.kode == KASIR_SUDAH_DIBUKA) sinkronSesi()
                }
            }
        }
    }

    /** Catat transaksi di server dulu; nomor dan harga resmi dari server yang dipakai di struk. */
    internal fun catat(sesiId: String, sekarang: KeadaanKasir) {
        val server = server ?: return
        val isi = KirimanTransaksi(sekarang.keranjang, sekarang.metode, sekarang.diterimaRp, sekarang.pelanggan)
        val kunci = kirimanTertunda?.takeIf { it.first == isi }?.second ?: buatId()
        kirimanTertunda = isi to kunci
        keadaan.update { it.copy(memproses = true) }
        scope.launch {
            when (val hasil = server.catatTransaksi(sesiId, isi, kunci)) {
                is HasilServer.Berhasil -> {
                    kirimanTertunda = null
                    keadaan.tandaiSelesai(hasil.data)
                    gudang.catatTransaksi(hasil.data)
                    sinkronSesi()
                }
                is HasilServer.Gagal -> {
                    tampilkanGalat(hasil)
                    when (hasil.kode) {
                        KASIR_BELUM_DIBUKA, SESI_KASIR_SUDAH_DITUTUP -> sinkronSesi()
                        TIDAK_DITEMUKAN -> muatProduk()
                    }
                }
            }
        }
    }

    /** Muat ulang daftar produk resmi (tombol di layar produk kosong atau setelah produk ditolak server). */
    fun muatUlangProduk() {
        scope.launch { muatProduk() }
    }

    /** Galat sudah ditampilkan layar. */
    fun galatDitampilkan() = keadaan.update { it.copy(galat = null) }

    /** Ambil ulang sesi dan ringkasannya dari server, misalnya setelah void disetujui (TASK-117). */
    fun segarkanSesi() {
        if (server == null) return
        scope.launch {
            keadaan.first { it.dimuat }
            sinkronSesi()
        }
    }

    private suspend fun muatProduk() {
        val server = server ?: return
        keadaan.update { it.copy(memuatProduk = true) }
        when (val hasil = server.daftarProduk()) {
            is HasilServer.Berhasil -> keadaan.update {
                it.copy(produk = hasil.data, memuatProduk = false).hitungSegmen()
            }
            is HasilServer.Gagal -> {
                keadaan.update { it.copy(memuatProduk = false) }
                tampilkanGalat(hasil)
            }
        }
    }

    /** Ikuti sesi yang dibuka pengguna ini di server; server adalah sumber kebenaran. */
    private suspend fun sinkronSesi() {
        val server = server ?: return
        when (val hasil = server.sesiAktif()) {
            is HasilServer.Berhasil -> terapkanSesiServer(hasil.data)
            is HasilServer.Gagal -> tampilkanGalat(hasil)
        }
    }

    private suspend fun terapkanSesiServer(data: SesiServer?) {
        val lokal = keadaan.value.sesi
        when {
            data == null -> keadaan.update { it.copy(sesi = null, transaksiSesi = emptyList(), sesiServer = null) }
            lokal?.id == data.sesi.id -> keadaan.update { it.copy(sesiServer = data) }
            else -> {
                keadaan.update { it.copy(sesi = data.sesi, transaksiSesi = emptyList(), sesiServer = data) }
                // Sesi dari server dicatat juga di HP agar draf dan tutup kasir merujuk sesi yang sama.
                runCatching { gudang.bukaSesi(data.sesi) }
            }
        }
    }

    private fun tampilkanGalat(galat: HasilServer.Gagal) =
        keadaan.update { it.copy(memproses = false, galat = GalatKasir(galat.kode, galat.pesan)) }

    private companion object {
        const val KASIR_SUDAH_DIBUKA = "KASIR_SUDAH_DIBUKA"
        const val KASIR_BELUM_DIBUKA = "KASIR_BELUM_DIBUKA"
        const val SESI_KASIR_SUDAH_DITUTUP = "SESI_KASIR_SUDAH_DITUTUP"
        const val TIDAK_DITEMUKAN = "TIDAK_DITEMUKAN"
    }
}

/** Tampilkan struk transaksi yang baru tercatat dan tambahkan ke daftar transaksi sesi. */
internal fun MutableStateFlow<KeadaanKasir>.tandaiSelesai(transaksi: TransaksiLokal) {
    val selesai =
        TransaksiSelesai(
            nomor = transaksi.nomor,
            keranjang = transaksi.keranjang,
            metode = transaksi.metode,
            diterimaRp = transaksi.diterimaRp ?: transaksi.totalRp,
            kembalianRp = transaksi.kembalianRp ?: 0,
            dibuatPada = transaksi.dibuatPada,
            pelanggan = transaksi.pelanggan,
            nomorAmbil = transaksi.nomorAmbil,
            perluDikerjakan = transaksi.keranjang.perluDikerjakan
        )
    update {
        it.copy(
            langkah = LangkahKasir.SELESAI,
            transaksiTerakhir = selesai,
            transaksiSesi = it.transaksiSesi + transaksi,
            barangDipulihkan = 0,
            memproses = false,
            pelanggan = null
        )
    }
}
