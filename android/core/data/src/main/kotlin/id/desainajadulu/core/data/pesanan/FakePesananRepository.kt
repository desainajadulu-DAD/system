package id.desainajadulu.core.data.pesanan

import id.desainajadulu.core.data.HasilData
import id.desainajadulu.core.data.contoh.PembacaContoh
import id.desainajadulu.core.umum.ZonaWib
import java.time.LocalDate
import java.time.OffsetDateTime
import java.time.format.DateTimeFormatter
import java.time.temporal.ChronoUnit
import kotlinx.serialization.KSerializer

/**
 * Repositori palsu dari data contoh kontrak pesanan (TASK-040 frontend; server memenuhinya di TASK-034).
 *
 * Daftar diambil dari `daftar-berhasil.json`; rincian `PSN-2026-0003` dari `detail-berhasil.json`, dan rincian
 * pesanan lain disusun dari barisnya (garis waktu jalur baku, satu item contoh per jalur, pembayaran DP 50% DEMO).
 * Perubahan status dan catatan disimpan di memori selama aplikasi hidup.
 *
 * Yang ditiru dari server, **disederhanakan**: tanda terlambat dihitung terhadap `diperbaruiPada` contoh (bukan
 * jam HP), dan tindakan selalu disusun untuk peran yang boleh mengubah pesanan. Penyaringan tindakan per peran
 * adalah tugas server; layar hanya menampilkan apa yang dikirim.
 *
 * [skenario] mengunci jawaban per endpoint untuk tes, misalnya `mapOf("detailPesanan" to "tanpa-pembayaran")`.
 */
// Empat endpoint kontrak ditambah pembantu saringan dan penyusun detail yang berbagi data di memori.
@Suppress("TooManyFunctions")
class FakePesananRepository(
    private val pembaca: PembacaContoh = PembacaContoh(),
    private val skenario: Map<String, String> = emptyMap(),
    private val sekarang: () -> String = ::waktuSekarang
) : PesananRepository {
    private val kunci = Any()
    private val awal: ResponsDaftarPesanan by lazy {
        berhasil(pembaca.jawab(MODUL, DAFTAR, null, ResponsDaftarPesanan.serializer()))
    }
    private val hariIni: LocalDate by lazy { OffsetDateTime.parse(awal.diperbaruiPada).toLocalDate() }
    private val data: MutableMap<String, DetailPesanan> by lazy {
        val contoh = berhasil(pembaca.jawab(MODUL, DETAIL, null, ResponsPesanan.serializer())).pesanan
        awal.pesanan.associateTo(LinkedHashMap()) { baris ->
            baris.id to if (baris.id == contoh.id) contoh else susunDetail(baris)
        }
    }

    override suspend fun daftar(saringan: SaringanPesanan): HasilData<ResponsDaftarPesanan> {
        galatTerkunci(DAFTAR, ResponsDaftarPesanan.serializer())?.let { return it }
        val baris = synchronized(kunci) { data.values.map(DetailPesanan::ringkas) }
        return HasilData.Berhasil(awal.copy(pesanan = baris.filter { cocok(it, saringan) }))
    }

    override suspend fun detail(id: String): HasilData<ResponsPesanan> {
        galatTerkunci(DETAIL, ResponsPesanan.serializer())?.let { return it }
        val ada = synchronized(kunci) { data[id] }
        return ada?.let { HasilData.Berhasil(ResponsPesanan(it)) } ?: tidakDitemukan()
    }

    override suspend fun ubahStatus(id: String, permintaan: PermintaanUbahStatusPesanan): HasilData<ResponsPesanan> {
        galatTerkunci(UBAH_STATUS, ResponsPesanan.serializer())?.let { return it }
        return synchronized(kunci) {
            val lama = data[id]
            when {
                lama == null -> tidakDitemukan()
                lama.versi != permintaan.versi -> pembaca.jawab(
                    MODUL,
                    UBAH_STATUS,
                    "sudah-berubah",
                    ResponsPesanan.serializer()
                )
                lama.tindakan.none { it.statusTujuan == permintaan.statusTujuan } ->
                    HasilData.Galat(STATUS_KONFLIK, "TRANSISI_STATUS_DITOLAK", PESAN_TRANSISI)
                else -> simpan(pindahkan(lama, permintaan.statusTujuan))
            }
        }
    }

    override suspend fun ubahCatatan(id: String, permintaan: PermintaanUbahCatatanPesanan): HasilData<ResponsPesanan> {
        galatTerkunci(UBAH_CATATAN, ResponsPesanan.serializer())?.let { return it }
        return synchronized(kunci) {
            val lama = data[id]
            when {
                lama == null -> tidakDitemukan()
                lama.versi != permintaan.versi -> pembaca.jawab(
                    MODUL,
                    UBAH_STATUS,
                    "sudah-berubah",
                    ResponsPesanan.serializer()
                )
                else -> simpan(lama.copy(catatan = permintaan.catatan.trim().ifEmpty { null }, versi = lama.versi + 1))
            }
        }
    }

    /** Dipanggil di dalam kunci [kunci]. */
    private fun simpan(baru: DetailPesanan): HasilData<ResponsPesanan> {
        data[baru.id] = baru
        return HasilData.Berhasil(ResponsPesanan(baru))
    }

    private fun pindahkan(lama: DetailPesanan, tujuan: String): DetailPesanan {
        val bayar = lama.pembayaran
        val tanpaTerlambat = tujuan in STATUS_AKHIR
        return lama.copy(
            status = tujuan,
            versi = lama.versi + 1,
            riwayat = lama.riwayat + RiwayatStatusPesanan(tujuan, sekarang(), PELAKU),
            pekerjaan = lama.pekerjaan.map { it.copy(status = tujuan) },
            terlambat = lama.terlambat && !tanpaTerlambat,
            hariTerlambat = if (tanpaTerlambat) 0 else lama.hariTerlambat,
            tindakan = tindakanUntuk(tujuan, bayar?.sisaRp ?: 0L)
        )
    }

    private fun cocok(p: RingkasanPesanan, s: SaringanPesanan): Boolean = (s.status == null || p.status == s.status) &&
        (s.jalur == null || p.jalur == s.jalur) &&
        (s.penanggungJawabId == null || p.penanggungJawab?.id == s.penanggungJawabId) &&
        (!s.hanyaTerlambat || p.terlambat) &&
        cocokTenggat(p.tenggat?.let(LocalDate::parse), s.tenggat) &&
        cocokKata(p, s.cari.trim())

    private fun cocokTenggat(tenggat: LocalDate?, saringan: String?): Boolean = when (saringan) {
        null -> true
        SaringanTenggat.HARI_INI -> tenggat == hariIni
        else -> tenggat != null && !tenggat.isBefore(hariIni) && !tenggat.isAfter(hariIni.plusDays(HARI_SEMINGGU))
    }

    private fun cocokKata(p: RingkasanPesanan, kata: String): Boolean = kata.isEmpty() ||
        p.nomor.contains(kata, ignoreCase = true) ||
        p.pelanggan.contains(kata, ignoreCase = true)

    private fun susunDetail(b: RingkasanPesanan): DetailPesanan {
        val mulai = (b.tenggat?.let(LocalDate::parse) ?: hariIni).minusDays(HARI_PENGERJAAN)
        val jalan = if (b.status ==
            "DIBATALKAN"
        ) {
            listOf("MENUNGGU_DP", "DIBATALKAN")
        } else {
            JALUR_BAKU.takeWhile { it != b.status } + b.status
        }
        val riwayat = jalan.mapIndexed { i, s ->
            RiwayatStatusPesanan(s, waktu(mulai.plusDays(i.toLong())), PELAKU_CONTOH)
        }
        val pembayaran = b.totalRp?.let { total ->
            val terverifikasi = when (b.status) {
                "MENUNGGU_DP", "DIBATALKAN" -> 0L
                "SIAP_DISERAHKAN", "SELESAI" -> total
                else -> total / 2
            }
            PembayaranPesanan(total, terverifikasi, total - terverifikasi, if (b.status == "MENUNGGU_DP") 1 else 0)
        }
        val jalur = if (b.jalur ==
            JalurPesanan.GABUNGAN
        ) {
            listOf(JalurPesanan.CETAK, JalurPesanan.PROYEK)
        } else {
            listOf(b.jalur)
        }
        return DetailPesanan(
            id = b.id,
            nomor = b.nomor,
            pelanggan = b.pelanggan,
            status = b.status,
            jalur = b.jalur,
            tenggat = b.tenggat,
            terlambat = b.terlambat,
            hariTerlambat = b.hariTerlambat,
            penanggungJawab = b.penanggungJawab,
            totalRp = b.totalRp,
            versi = b.versi,
            dibuatPada = riwayat.first().pada,
            riwayat = riwayat,
            pekerjaan = jalur.map { j ->
                val nama = if (j == JalurPesanan.CETAK) "Cetak banner (DEMO)" else "Papan nama akrilik (DEMO)"
                PekerjaanPesanan(j, b.status, listOf(ItemPekerjaan("${b.id}-$j", nama, "1 pcs")))
            },
            pembayaran = pembayaran,
            catatan = null,
            tindakan = tindakanUntuk(b.status, pembayaran?.sisaRp ?: 0L)
        )
    }

    private fun <T> galatTerkunci(endpoint: String, serializer: KSerializer<T>): HasilData<T>? =
        skenario[endpoint]?.let { pembaca.jawab(MODUL, endpoint, it, serializer) }

    private fun tidakDitemukan(): HasilData<ResponsPesanan> =
        pembaca.jawab(MODUL, DETAIL, "tidak-ditemukan", ResponsPesanan.serializer())

    private fun <T> berhasil(hasil: HasilData<T>): T = (hasil as HasilData.Berhasil).data

    companion object {
        private const val MODUL = "pesanan"
        private const val DAFTAR = "daftarPesanan"
        private const val DETAIL = "detailPesanan"
        private const val UBAH_STATUS = "ubahStatusPesanan"
        private const val UBAH_CATATAN = "ubahCatatanPesanan"
        private const val STATUS_KONFLIK = 409
        private const val HARI_SEMINGGU = 6L
        private const val HARI_PENGERJAAN = 12L
        private const val PELAKU = "Anda (DEMO)"
        private const val PELAKU_CONTOH = "Rina (DEMO)"
        private const val PESAN_TRANSISI = "Status pesanan tidak bisa dipindahkan ke tahap itu dari tahap sekarang."
        private val FORMAT_WAKTU: DateTimeFormatter = DateTimeFormatter.ISO_OFFSET_DATE_TIME
        private val STATUS_AKHIR = setOf("SELESAI", "DIBATALKAN")

        /** Jalur status baku PRD 5.2 untuk menyusun garis waktu contoh (tanpa cabang perbaikan). */
        val JALUR_BAKU = listOf(
            "MENUNGGU_DP",
            "PROSES_DESAIN",
            "MENUNGGU_PERSETUJUAN_DESAIN",
            "PRODUKSI",
            "QC",
            "PERBAIKAN",
            "MENUNGGU_PELUNASAN",
            "SIAP_DISERAHKAN",
            "SELESAI"
        )

        /**
         * Tindakan staf yang ditiru dari mesin status (PRD 5.2): hanya perpindahan yang dilakukan dengan tombol.
         * Perpindahan karena DP terverifikasi, desain disetujui, checklist tutup, dan pembatalan dipicu modul lain.
         */
        fun tindakanUntuk(status: String, sisaRp: Long): List<TindakanPesanan> {
            val ubah = when (status) {
                "PRODUKSI" -> listOf(TindakanPesanan(KodeTindakanPesanan.UBAH_STATUS, "Pindahkan ke QC", "QC"))
                "QC" -> listOf(
                    TindakanPesanan(
                        KodeTindakanPesanan.UBAH_STATUS,
                        "Lulus QC",
                        if (sisaRp > 0) "MENUNGGU_PELUNASAN" else "SIAP_DISERAHKAN"
                    ),
                    TindakanPesanan(KodeTindakanPesanan.UBAH_STATUS, "Perlu perbaikan", "PERBAIKAN")
                )
                "PERBAIKAN" -> listOf(TindakanPesanan(KodeTindakanPesanan.UBAH_STATUS, "Kembali ke QC", "QC"))
                else -> emptyList()
            }
            val catatan = if (status in STATUS_AKHIR) {
                emptyList()
            } else {
                listOf(TindakanPesanan(KodeTindakanPesanan.UBAH_CATATAN, "Ubah catatan", null))
            }
            return ubah + catatan
        }

        private fun waktu(tanggal: LocalDate): String =
            tanggal.atTime(JAM_CONTOH, 0).atZone(ZonaWib).toOffsetDateTime().format(FORMAT_WAKTU)

        private const val JAM_CONTOH = 9

        fun waktuSekarang(): String = OffsetDateTime.now(ZonaWib).truncatedTo(ChronoUnit.SECONDS).format(FORMAT_WAKTU)
    }
}
