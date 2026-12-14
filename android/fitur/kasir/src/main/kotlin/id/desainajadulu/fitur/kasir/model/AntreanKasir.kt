package id.desainajadulu.fitur.kasir.model

import id.desainajadulu.core.data.kasir.OrangKasir
import id.desainajadulu.core.data.kasir.PesananAntrean
import id.desainajadulu.core.data.kasir.RiwayatAntrean

/**
 * Tahap antrean pesanan kasir (TASK-116; keputusan N39, N42), sama dengan `skemaTahapAntrean` di
 * `server/src/kontrak/kasir/kontrak.ts`. Urutan di sini adalah urutan tampil: yang paling dekat ke pelanggan dulu.
 */
enum class TahapAntrean {
    SIAP_DIAMBIL,
    PERBAIKAN,
    DIPERIKSA,
    DIKERJAKAN,
    ANTRE,
    MENUNGGU_VERIFIKASI,
    DISERAHKAN;

    companion object {
        fun dariKode(kode: String): TahapAntrean? = entries.firstOrNull { it.name == kode }
    }
}

/** Aksi antrean, sama dengan `skemaAksiAntrean` di kontrak server. */
enum class AksiAntrean {
    MULAI,
    SELESAI_DIKERJAKAN,
    LULUS_PERIKSA,
    PERLU_PERBAIKAN,
    SELESAI_DIPERBAIKI,
    SERAHKAN;

    companion object {
        fun dariKode(kode: String): AksiAntrean? = entries.firstOrNull { it.name == kode }
    }
}

/** Saringan cepat di layar antrean: pengerja melihat yang harus dicetak, kasir melihat yang siap diserahkan. */
enum class SaringanAntrean(val tahap: Set<TahapAntrean>) {
    SEMUA(TahapAntrean.entries.toSet()),
    DIKERJAKAN(setOf(TahapAntrean.ANTRE, TahapAntrean.DIKERJAKAN, TahapAntrean.PERBAIKAN)),
    DIPERIKSA(setOf(TahapAntrean.DIPERIKSA)),
    SIAP_DIAMBIL(setOf(TahapAntrean.SIAP_DIAMBIL)),
    MENUNGGU_VERIFIKASI(setOf(TahapAntrean.MENUNGGU_VERIFIKASI))
}

/**
 * Aturan antrean yang sama dengan server. Dipakai untuk data contoh (tahap Frontend) agar tombol terasa hidup tanpa
 * server; bila tersambung server, tahap dan aksi selalu dari jawaban server.
 */
object AturanAntrean {
    /** Sama dengan `AKSI_PER_TAHAP` di kontrak server. */
    val aksiPerTahap: Map<TahapAntrean, List<AksiAntrean>> =
        mapOf(
            TahapAntrean.MENUNGGU_VERIFIKASI to emptyList(),
            TahapAntrean.ANTRE to listOf(AksiAntrean.MULAI),
            TahapAntrean.DIKERJAKAN to listOf(AksiAntrean.SELESAI_DIKERJAKAN),
            TahapAntrean.DIPERIKSA to listOf(AksiAntrean.LULUS_PERIKSA, AksiAntrean.PERLU_PERBAIKAN),
            TahapAntrean.PERBAIKAN to listOf(AksiAntrean.SELESAI_DIPERBAIKI),
            TahapAntrean.SIAP_DIAMBIL to listOf(AksiAntrean.SERAHKAN),
            TahapAntrean.DISERAHKAN to emptyList()
        )

    /** Sama dengan `TAHAP_SESUDAH` di kontrak server. */
    fun tahapSesudah(aksi: AksiAntrean): TahapAntrean = when (aksi) {
        AksiAntrean.MULAI -> TahapAntrean.DIKERJAKAN
        AksiAntrean.SELESAI_DIKERJAKAN, AksiAntrean.SELESAI_DIPERBAIKI -> TahapAntrean.DIPERIKSA
        AksiAntrean.LULUS_PERIKSA -> TahapAntrean.SIAP_DIAMBIL
        AksiAntrean.PERLU_PERBAIKAN -> TahapAntrean.PERBAIKAN
        AksiAntrean.SERAHKAN -> TahapAntrean.DISERAHKAN
    }

    /**
     * Menerapkan [aksi] pada pesanan contoh. Mengembalikan `null` bila aksi tidak sah untuk tahapnya atau alasan
     * perbaikan kosong, sama seperti server menolaknya.
     */
    fun terapkan(
        pesanan: PesananAntrean,
        aksi: AksiAntrean,
        alasan: String?,
        oleh: OrangKasir,
        pada: String
    ): PesananAntrean? {
        val tahap = TahapAntrean.dariKode(pesanan.tahap)
        val alasanBersih = alasan?.trim()?.ifEmpty { null }
        val sah = tahap != null &&
            aksi in aksiPerTahap.getValue(tahap) &&
            (aksi == AksiAntrean.PERLU_PERBAIKAN) == (alasanBersih != null)
        if (!sah) return null
        val baru = tahapSesudah(aksi)
        return pesanan.copy(
            versi = pesanan.versi + 1,
            tahap = baru.name,
            alasanPerbaikan = alasanBersih.takeIf { baru == TahapAntrean.PERBAIKAN },
            riwayat = pesanan.riwayat + RiwayatAntrean(aksi.name, oleh, pada, alasanBersih),
            aksi = aksiPerTahap.getValue(baru).map { it.name }
        )
    }

    /** Urutan tampil: tahap terdekat ke pelanggan dulu, lalu yang paling lama dibuat. */
    fun urutkan(daftar: List<PesananAntrean>): List<PesananAntrean> = daftar.sortedWith(
        compareBy<PesananAntrean> { TahapAntrean.dariKode(it.tahap)?.ordinal ?: Int.MAX_VALUE }.thenBy { it.dibuatPada }
    )

    /**
     * Pencarian contoh, sama dengan server: angka saja = nomor ambil persis (nol di depan diabaikan); selain itu nomor
     * pesanan atau nama pelanggan yang mengandung kata itu.
     */
    fun cocok(pesanan: PesananAntrean, kata: String): Boolean {
        val k = kata.trim()
        return when {
            k.isEmpty() -> true
            k.all { it.isDigit() } -> pesanan.nomorAmbil == k.trimStart('0')
            else -> pesanan.nomor.contains(k, ignoreCase = true) ||
                pesanan.pelanggan?.nama?.contains(k, ignoreCase = true) == true
        }
    }
}

/**
 * Pesan WhatsApp "siap diambil" satu ketuk (TASK-116 langkah 3). Tidak memuat harga atau data pembayaran; cukup
 * nomor ambil dan barangnya agar pelanggan tahu yang harus diambil.
 */
fun pesanSiapDiambil(pesanan: PesananAntrean, namaToko: String): String {
    val sapaan = pesanan.pelanggan?.nama?.let { "Halo Kak $it," } ?: "Halo Kak,"
    val barang = pesanan.baris.joinToString("\n") { "- ${it.nama} ${it.varian} (${it.jumlah} ${it.satuan})" }
    return buildString {
        appendLine(sapaan)
        appendLine("pesanan Anda di $namaToko sudah siap diambil.")
        appendLine()
        appendLine("Nomor ambil: ${pesanan.nomorAmbil}")
        appendLine("No. pesanan: ${pesanan.nomor}")
        appendLine(barang)
        appendLine()
        append("Sebutkan nomor ambil saat datang ke toko. Terima kasih.")
    }
}
