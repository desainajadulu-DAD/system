package id.desainajadulu.core.data.pembayaran

import id.desainajadulu.core.data.HasilData
import id.desainajadulu.core.data.contoh.PembacaContoh
import id.desainajadulu.core.umum.ZonaWib
import java.time.OffsetDateTime
import java.time.format.DateTimeFormatter
import java.time.temporal.ChronoUnit
import java.util.UUID

/**
 * Repositori palsu dari data contoh kontrak pembayaran (TASK-041 frontend). Perubahan disimpan di memori selama
 * aplikasi hidup agar alur bisa ditinjau Owner tanpa server.
 *
 * Yang ditiru dari server, **disederhanakan** (aturan sebenarnya di TASK-036 sampai TASK-038):
 * - Pelaku contoh per peran: Owner (Surya), Manager (Ananda), Admin (Ayura). Hanya Owner dan Manager yang boleh
 *   memverifikasi, membalik, dan mencatat transfer refund; pencatat tidak boleh memverifikasi pembayarannya sendiri.
 * - Ringkasan dana pesanan dihitung ulang dari pembayaran dan refund setiap kali ada perubahan.
 * - Kunci idempotensi yang sama mengembalikan jawaban pertama tanpa mencatat ulang.
 * - Foto bukti yang dikirim antrean langsung "diterima" dan menambah daftar bukti.
 *
 * [skenario] mengunci jawaban per endpoint untuk tes, misalnya `mapOf("catatPembayaran" to "metode-tidak-tersedia")`.
 */
// Sembilan endpoint kontrak ditambah peniru aturan; dipecah hanya akan menyebar keadaan bersama.
@Suppress("TooManyFunctions")
class FakePembayaranRepository(
    private val pembaca: PembacaContoh = PembacaContoh(),
    peran: String? = null,
    private val skenario: Map<String, String> = emptyMap(),
    private val sekarang: () -> String = ::waktuSekarang,
    private val buatId: () -> String = { UUID.randomUUID().toString().take(PANJANG_ID) }
) : PembayaranRepository,
    PengirimBukti {
    private val kunci = Any()
    private val pelaku: OrangBayar = PELAKU[peran] ?: PELAKU.getValue("MANAGER")
    private val bolehPutuskan = peran == null || peran in PERAN_PUTUSKAN

    private val keuangan: MutableMap<String, KeuanganPesanan> by lazy {
        listOf("berhasil", "belum-diatur")
            .map { berhasil(pembaca.jawab(MODUL, KEUANGAN, it, ResponsKeuanganPesanan.serializer())).keuangan }
            .associateByTo(LinkedHashMap()) { it.pesanan.id }
    }
    private val detail: MutableMap<String, DetailPembayaran> by lazy {
        val daftarContoh = berhasil(pembaca.jawab(MODUL, DAFTAR, "berhasil", ResponsDaftarPembayaran.serializer()))
        val semuaRingkas = keuangan.values.flatMap { it.pembayaran } + daftarContoh.pembayaran
        val rakitan = semuaRingkas.associate { it.id to rakit(it) }
        val dariBerkas = listOf("berhasil", "pencatat-sendiri", "terverifikasi")
            .map { berhasil(pembaca.jawab(MODUL, DETAIL, it, ResponsPembayaran.serializer())).pembayaran }
            .associateBy { it.id }
        (rakitan + dariBerkas).toMap(LinkedHashMap())
    }
    private val refund: MutableMap<String, DetailRefund> by lazy {
        val contoh = berhasil(pembaca.jawab(MODUL, DETAIL_REFUND, "berhasil", ResponsRefund.serializer())).refund
        // Contoh detail menunjukkan refund yang sudah disetujui Owner, agar langkah catat transfer bisa dicoba.
        mutableMapOf(contoh.refund.id to contoh)
    }
    private val jawabanKunci = mutableMapOf<String, HasilData<*>>()

    override suspend fun keuangan(pesananId: String): HasilData<ResponsKeuanganPesanan> {
        galatTerkunci(KEUANGAN, ResponsKeuanganPesanan.serializer())?.let { return it }
        return synchronized(kunci) {
            keuangan[pesananId]?.let { HasilData.Berhasil(ResponsKeuanganPesanan(hitungUlang(it))) }
                ?: galatTidakDitemukan()
        }
    }

    override suspend fun catat(pesananId: String, permintaan: PermintaanCatatPembayaran): HasilData<ResponsPembayaran> {
        galatTerkunci(CATAT, ResponsPembayaran.serializer())?.let { return it }
        return sekali(permintaan.kunciIdempotensi) { jalankanCatat(pesananId, permintaan) }
    }

    private fun jalankanCatat(pesananId: String, p: PermintaanCatatPembayaran): HasilData<ResponsPembayaran> {
        val k = keuangan[pesananId] ?: return galatTidakDitemukan()
        val metode = k.metode.firstOrNull { it.kode == p.metode }
        return when {
            !k.bolehCatat || metode == null || !metode.tersedia ->
                pembaca.jawab(MODUL, CATAT, "metode-tidak-tersedia", ResponsPembayaran.serializer())
            p.nominalRp <= 0 -> validasi("Nominal minimal Rp1.")
            (p.metode == MetodeBayar.TUNAI) != (p.rekeningTujuanId == null) -> validasi("Pilih rekening tujuan.")
            else -> {
                val ringkas = RingkasPembayaran(
                    id = "byr-demo-${buatId()}", demo = true, pesanan = k.pesanan,
                    jenis = jenisBerikut(k, p.nominalRp), metode = p.metode, nominalRp = p.nominalRp,
                    tanggalBayar = p.tanggalBayar, status = StatusPembayaran.MENUNGGU, dibalik = false,
                    jumlahBukti = 0, dicatatOleh = pelaku, dicatatPada = sekarang(), bolehVerifikasi = false,
                    alasanTidakBolehVerifikasi = null
                )
                val baru = rakit(ringkas).copy(
                    rekeningTujuan = k.rekeningTujuan.firstOrNull { it.id == p.rekeningTujuanId },
                    namaPengirim = p.namaPengirim?.trim()?.ifEmpty { null },
                    catatan = p.catatan?.trim()?.ifEmpty { null }
                )
                detail[baru.id] = baru
                keuangan[pesananId] = k.copy(pembayaran = k.pembayaran + ringkas)
                HasilData.Berhasil(ResponsPembayaran(sesuaikan(baru)))
            }
        }
    }

    override suspend fun daftar(status: String?, metode: String?, kursor: String?): HasilData<ResponsDaftarPembayaran> {
        galatTerkunci(DAFTAR, ResponsDaftarPembayaran.serializer())?.let { return it }
        val isi = synchronized(kunci) { detail.values.toList() }
            .filter { it.status == (status ?: StatusPembayaran.MENUNGGU) && (metode == null || it.metode == metode) }
            .sortedBy { OffsetDateTime.parse(it.dicatatPada).toInstant() }
            .map { ringkasDari(it) }
        return HasilData.Berhasil(
            ResponsDaftarPembayaran(
                isi,
                null,
                RingkasanDaftar(
                    isi.size,
                    isi.sumOf {
                        it.nominalRp
                    }
                )
            )
        )
    }

    override suspend fun detail(id: String): HasilData<ResponsPembayaran> {
        galatTerkunci(DETAIL, ResponsPembayaran.serializer())?.let { return it }
        return synchronized(kunci) { detail[id]?.let { HasilData.Berhasil(ResponsPembayaran(sesuaikan(it))) } }
            ?: galatTidakDitemukan()
    }

    override suspend fun verifikasi(id: String, permintaan: PermintaanVerifikasi): HasilData<ResponsPembayaran> {
        galatTerkunci(VERIFIKASI, ResponsPembayaran.serializer())?.let { return it }
        return sekali(permintaan.kunciIdempotensi) {
            val lama = detail[id] ?: return@sekali galatTidakDitemukan()
            val ditolak = permintaan.hasil == StatusPembayaran.DITOLAK
            tolakVerifikasi(lama, permintaan) ?: simpan(
                lama.copy(
                    versiData = lama.versiData + 1,
                    status = permintaan.hasil,
                    verifikasi = VerifikasiBayar(
                        pelaku,
                        sekarang(),
                        if (ditolak) null else permintaan.sumber,
                        if (ditolak) permintaan.alasan?.trim() else null
                    )
                )
            )
        }
    }

    /** Alasan server menolak verifikasi, sesuai urutan pemeriksaan kontrak; `null` bila boleh diputuskan. */
    private fun tolakVerifikasi(
        lama: DetailPembayaran,
        permintaan: PermintaanVerifikasi
    ): HasilData<ResponsPembayaran>? {
        val ditolak = permintaan.hasil == StatusPembayaran.DITOLAK
        return when {
            !bolehPutuskan -> galatAkses()
            lama.status != StatusPembayaran.MENUNGGU ->
                pembaca.jawab(MODUL, VERIFIKASI, "sudah-diputuskan", ResponsPembayaran.serializer())
            lama.dicatatOleh.id == pelaku.id ->
                pembaca.jawab(MODUL, VERIFIKASI, "pencatat-sendiri", ResponsPembayaran.serializer())
            lama.versiData != permintaan.versiData -> sudahDiubah()
            ditolak && (permintaan.alasan?.trim()?.length ?: 0) < PANJANG_ALASAN -> validasi(PESAN_ALASAN)
            !ditolak && permintaan.sumber == null -> validasi("Sebut sumber pencocokan dana.")
            else -> null
        }
    }

    override suspend fun balik(id: String, permintaan: PermintaanBalik): HasilData<ResponsPembayaran> {
        galatTerkunci(BALIK, ResponsPembayaran.serializer())?.let { return it }
        return sekali(permintaan.kunciIdempotensi) {
            val lama = detail[id] ?: return@sekali galatTidakDitemukan()
            when {
                !bolehPutuskan -> galatAkses()
                lama.status != StatusPembayaran.TERVERIFIKASI || lama.pembalik != null ->
                    HasilData.Galat(
                        STATUS_KONFLIK,
                        "TRANSISI_TIDAK_SAH",
                        "Hanya pembayaran terverifikasi yang bisa dibalik."
                    )
                lama.versiData != permintaan.versiData -> sudahDiubah()
                permintaan.alasan.trim().length < PANJANG_ALASAN -> validasi(PESAN_ALASAN)
                else -> simpan(
                    lama.copy(
                        versiData = lama.versiData + 1,
                        pembalik = PembalikBayar("${lama.id}-balik", permintaan.alasan.trim(), pelaku, sekarang())
                    )
                )
            }
        }
    }

    override suspend fun ajukanRefund(pesananId: String, permintaan: PermintaanAjukanRefund): HasilData<ResponsRefund> {
        galatTerkunci(AJUKAN_REFUND, ResponsRefund.serializer())?.let { return it }
        return sekali(permintaan.kunciIdempotensi) {
            val k = keuangan[pesananId]?.let(::hitungUlang) ?: return@sekali galatTidakDitemukan()
            when {
                permintaan.alasan.trim().length < PANJANG_ALASAN -> validasi(PESAN_ALASAN)
                permintaan.nominalUsulanRp <= 0 -> validasi("Nominal minimal Rp1.")
                !k.bolehAjukanRefund || permintaan.nominalUsulanRp > k.batasRefundRp ->
                    pembaca.jawab(MODUL, AJUKAN_REFUND, "melebihi", ResponsRefund.serializer())
                else -> {
                    val ringkas = RingkasRefund(
                        "rfd-demo-${buatId()}",
                        true,
                        permintaan.nominalUsulanRp,
                        null,
                        permintaan.alasan.trim(),
                        StatusRefund.MENUNGGU,
                        pelaku,
                        sekarang()
                    )
                    val baru =
                        DetailRefund(
                            ringkas,
                            1,
                            k.pesanan,
                            "apv-demo-${buatId()}",
                            null,
                            null,
                            emptyList(),
                            emptyList()
                        )
                    refund[ringkas.id] = baru
                    keuangan[pesananId] = k.copy(refund = k.refund + ringkas)
                    HasilData.Berhasil(ResponsRefund(baru))
                }
            }
        }
    }

    override suspend fun detailRefund(id: String): HasilData<ResponsRefund> {
        galatTerkunci(DETAIL_REFUND, ResponsRefund.serializer())?.let { return it }
        return synchronized(kunci) { refund[id]?.let { HasilData.Berhasil(ResponsRefund(sesuaikanRefund(it))) } }
            ?: galatTidakDitemukan()
    }

    override suspend fun catatTransferRefund(
        id: String,
        permintaan: PermintaanCatatTransferRefund
    ): HasilData<ResponsRefund> {
        galatTerkunci(TRANSFER_REFUND, ResponsRefund.serializer())?.let { return it }
        return sekali(permintaan.kunciIdempotensi) {
            val lama = refund[id] ?: return@sekali galatTidakDitemukan()
            when {
                !bolehPutuskan -> galatAkses()
                lama.refund.status != StatusRefund.DISETUJUI ->
                    pembaca.jawab(MODUL, TRANSFER_REFUND, "belum-disetujui", ResponsRefund.serializer())
                lama.versiData != permintaan.versiData -> sudahDiubah()
                permintaan.jumlahBuktiDirencanakan < 1 -> validasi("Lampirkan minimal satu foto bukti transfer.")
                else -> {
                    val baru = lama.copy(
                        refund = lama.refund.copy(status = StatusRefund.DITRANSFER),
                        versiData = lama.versiData + 1,
                        transfer = TransferRefund(
                            pelaku,
                            sekarang(),
                            permintaan.tanggalTransfer,
                            permintaan.catatan?.trim()?.ifEmpty {
                                null
                            }
                        ),
                        tindakan = emptyList()
                    )
                    refund[id] = baru
                    perbaruiRefundDiKeuangan(baru.refund)
                    HasilData.Berhasil(ResponsRefund(baru))
                }
            }
        }
    }

    /** Antrean unggah memanggil ini; berkas contoh langsung diterima dan menambah daftar bukti. */
    override suspend fun kirim(bukti: BuktiTertunda, isi: ByteArray): HasilData<Unit> = synchronized(kunci) {
        val targetId = bukti.targetId
        val buktiBaru = { url: String ->
            BuktiBayar("bkt-demo-${buatId()}", bukti.tipe, isi.size.toLong().coerceAtLeast(1), url, sekarang())
        }
        when (bukti.jenis) {
            JenisBukti.PEMBAYARAN -> detail[targetId]?.let { d ->
                val baru = d.copy(bukti = d.bukti + buktiBaru("/api/v1/pembayaran/${d.id}/bukti/demo"))
                detail[targetId] = baru
                perbaruiRingkas(baru)
            }
            JenisBukti.REFUND -> refund[targetId]?.let { r ->
                refund[targetId] = r.copy(bukti = r.bukti + buktiBaru("/api/v1/refund/${r.refund.id}/bukti/demo"))
            }
            JenisBukti.PROGRES_SPK -> return@synchronized BUKAN_PEMBAYARAN
        }?.let { HasilData.Berhasil(Unit) }
            ?: HasilData.Galat(STATUS_TIDAK_DITEMUKAN, "TIDAK_DITEMUKAN", "Data tidak ditemukan.")
    }

    // ---------------------------------------------------------------------------------------------
    // Peniru aturan server
    // ---------------------------------------------------------------------------------------------

    @Suppress("UNCHECKED_CAST")
    private fun <T> sekali(kunciIdempotensi: String, blok: () -> HasilData<T>): HasilData<T> = synchronized(kunci) {
        jawabanKunci.getOrPut(kunciIdempotensi) { blok() } as HasilData<T>
    }

    private fun simpan(baru: DetailPembayaran): HasilData<ResponsPembayaran> {
        detail[baru.id] = baru
        perbaruiRingkas(baru)
        return HasilData.Berhasil(ResponsPembayaran(sesuaikan(baru)))
    }

    private fun perbaruiRingkas(baru: DetailPembayaran) {
        val k = keuangan[baru.pesanan.id] ?: return
        keuangan[baru.pesanan.id] =
            k.copy(pembayaran = k.pembayaran.map { if (it.id == baru.id) ringkasDari(baru) else it })
    }

    private fun perbaruiRefundDiKeuangan(baru: RingkasRefund) {
        keuangan.replaceAll { _, k -> k.copy(refund = k.refund.map { if (it.id == baru.id) baru else it }) }
    }

    private fun jenisBerikut(k: KeuanganPesanan, nominal: Long): String = when {
        k.pembayaran.none { it.status != StatusPembayaran.DITOLAK } -> "DP"
        nominal >= hitungUlang(k).sisaRp -> "PELUNASAN"
        else -> "TERMIN"
    }

    /** Menghitung ulang angka ringkasan dengan rumus kontrak (BYR-11). */
    private fun hitungUlang(k: KeuanganPesanan): KeuanganPesanan {
        val bayar = k.pembayaran.map { ringkasDari(detail[it.id] ?: rakit(it)) }
        val terverifikasi = bayar.filter {
            it.status == StatusPembayaran.TERVERIFIKASI && !it.dibalik
        }.sumOf { it.nominalRp }
        val menunggu = bayar.filter { it.status == StatusPembayaran.MENUNGGU }.sumOf { it.nominalRp }
        val direfund = k.refund.filter { it.status == StatusRefund.DITRANSFER }.sumOf { it.nominalDisetujuiRp ?: 0 }
        val bersih = terverifikasi - direfund
        val berjalan = k.refund
            .filter { it.status == StatusRefund.MENUNGGU || it.status == StatusRefund.DISETUJUI }
            .sumOf { it.nominalDisetujuiRp ?: it.nominalUsulanRp }
        val batas = (bersih - berjalan).coerceAtLeast(0)
        return k.copy(
            pembayaran = bayar,
            terverifikasiRp = terverifikasi,
            menungguVerifikasiRp = menunggu,
            direfundRp = direfund,
            sisaRp = (k.totalRp - bersih).coerceAtLeast(0),
            kelebihanRp = (bersih - k.totalRp).coerceAtLeast(0),
            dpTerverifikasi = bersih >= k.dpSyaratRp,
            bolehAjukanRefund = batas > 0,
            alasanTidakBolehRefund = if (batas > 0) null else ALASAN_TANPA_DANA,
            batasRefundRp = batas
        )
    }

    private fun alasanTidakBoleh(d: DetailPembayaran): String? = when {
        !bolehPutuskan -> ALASAN_TANPA_HAK
        d.dicatatOleh.id == pelaku.id -> ALASAN_SENDIRI
        else -> null
    }

    private fun ringkasDari(d: DetailPembayaran): RingkasPembayaran {
        val menunggu = d.status == StatusPembayaran.MENUNGGU
        val alasan = if (menunggu) alasanTidakBoleh(d) else null
        return RingkasPembayaran(
            d.id, d.demo, d.pesanan, d.jenis, d.metode, d.nominalRp, d.tanggalBayar, d.status, d.pembalik != null,
            d.bukti.size, d.dicatatOleh, d.dicatatPada, menunggu && alasan == null, alasan
        )
    }

    /** Tindakan dihitung ulang untuk pelaku repositori ini, sama seperti server menghitungnya per peran. */
    private fun sesuaikan(d: DetailPembayaran): DetailPembayaran {
        if (!bolehPutuskan) return d.copy(tindakan = emptyList())
        val tindakan = when {
            d.status == StatusPembayaran.MENUNGGU -> {
                val alasan = alasanTidakBoleh(d)
                listOf(
                    TindakanBayar("VERIFIKASI", "Verifikasi", false, alasan == null, alasan),
                    TindakanBayar("TOLAK", "Tolak", true, alasan == null, alasan)
                )
            }
            d.status == StatusPembayaran.TERVERIFIKASI && d.pembalik == null ->
                listOf(TindakanBayar("BALIK", "Balik pembayaran", true, true, null))
            else -> emptyList()
        }
        return d.copy(tindakan = tindakan)
    }

    private fun sesuaikanRefund(r: DetailRefund): DetailRefund =
        if (bolehPutuskan && r.refund.status == StatusRefund.DISETUJUI) {
            r.copy(tindakan = listOf(TindakanBayar("CATAT_TRANSFER", "Catat transfer refund", false, true, null)))
        } else {
            r.copy(tindakan = emptyList())
        }

    /** Detail untuk pembayaran yang hanya ada ringkasannya di data contoh. */
    private fun rakit(r: RingkasPembayaran): DetailPembayaran = DetailPembayaran(
        id = r.id, demo = r.demo, versiData = 1, pesanan = r.pesanan, jenis = r.jenis, metode = r.metode,
        nominalRp = r.nominalRp, tanggalBayar = r.tanggalBayar,
        rekeningTujuan = when (r.metode) {
            MetodeBayar.QRIS -> REKENING_QRIS
            MetodeBayar.TRANSFER -> REKENING_TRANSFER
            else -> null
        },
        namaPengirim = null, catatan = null,
        bukti = List(r.jumlahBukti) { i ->
            BuktiBayar(
                "bkt-${r.id}-$i",
                "image/jpeg",
                UKURAN_CONTOH,
                "/api/v1/pembayaran/${r.id}/bukti/$i",
                r.dicatatPada
            )
        },
        status = r.status, dicatatOleh = r.dicatatOleh, dicatatPada = r.dicatatPada,
        verifikasi = if (r.status == StatusPembayaran.MENUNGGU) {
            null
        } else {
            VerifikasiBayar(
                PELAKU.getValue("MANAGER"),
                r.dicatatPada,
                if (r.status == StatusPembayaran.TERVERIFIKASI) SumberCocok.MUTASI_REKENING else null,
                if (r.status == StatusPembayaran.DITOLAK) "Dana tidak ditemukan di mutasi." else null
            )
        },
        pembalik = null, tindakan = emptyList()
    )

    private fun <T> galatTerkunci(endpoint: String, serializer: kotlinx.serialization.KSerializer<T>): HasilData<T>? =
        skenario[endpoint]?.let { pembaca.jawab(MODUL, endpoint, it, serializer) }

    private fun <T> galatTidakDitemukan(): HasilData<T> =
        HasilData.Galat(STATUS_TIDAK_DITEMUKAN, "TIDAK_DITEMUKAN", "Data pembayaran tidak ditemukan.")

    private fun <T> galatAkses(): HasilData<T> = HasilData.Galat(
        STATUS_DILARANG,
        "AKSES_DITOLAK",
        "Peran Anda tidak boleh membuka atau mengubah pembayaran ini."
    )

    private fun <T> sudahDiubah(): HasilData<T> = HasilData.Galat(
        STATUS_KONFLIK,
        "PEMBAYARAN_SUDAH_DIUBAH",
        "Pembayaran ini baru saja diubah orang lain. Muat ulang lalu periksa lagi."
    )

    private fun <T> validasi(pesan: String): HasilData<T> = HasilData.Galat(STATUS_VALIDASI, "VALIDASI_GAGAL", pesan)

    private companion object {
        const val MODUL = "pembayaran"
        const val KEUANGAN = "keuanganPesanan"
        const val CATAT = "catatPembayaran"
        const val DAFTAR = "daftarPembayaran"
        const val DETAIL = "detailPembayaran"
        const val VERIFIKASI = "verifikasiPembayaran"
        const val BALIK = "balikPembayaran"
        const val AJUKAN_REFUND = "ajukanRefund"
        const val DETAIL_REFUND = "detailRefund"
        const val TRANSFER_REFUND = "catatTransferRefund"
        const val PANJANG_ID = 8
        const val PANJANG_ALASAN = 5
        const val UKURAN_CONTOH = 284_512L
        const val STATUS_VALIDASI = 400
        const val STATUS_DILARANG = 403
        const val STATUS_TIDAK_DITEMUKAN = 404
        const val STATUS_KONFLIK = 409
        const val PESAN_ALASAN = "Tulis alasan minimal 5 huruf."
        const val ALASAN_SENDIRI = "Anda yang mencatat pembayaran ini. Verifikasi harus dilakukan orang lain."
        const val ALASAN_TANPA_HAK = "Verifikasi pembayaran hanya untuk Manager dan Owner."
        const val ALASAN_TANPA_DANA = "Belum ada dana terverifikasi yang bisa dikembalikan."
        val PERAN_PUTUSKAN = setOf("OWNER", "MANAGER")
        val PELAKU = mapOf(
            "OWNER" to OrangBayar("pgn-demo-surya", "Surya (DEMO)"),
            "MANAGER" to OrangBayar("pgn-demo-ananda", "Ananda Syafira"),
            "ADMIN" to OrangBayar("pgn-demo-ayura", "Ayura")
        )
        val REKENING_QRIS = RekeningTujuan("qris-demo-1", "QRIS DEMO (bukan QRIS asli)")
        val REKENING_TRANSFER = RekeningTujuan("rek-demo-1", "Rekening DEMO (bukan rekening asli)")
        val FORMAT_WAKTU: DateTimeFormatter = DateTimeFormatter.ISO_OFFSET_DATE_TIME

        fun waktuSekarang(): String = OffsetDateTime.now(ZonaWib).truncatedTo(ChronoUnit.SECONDS).format(FORMAT_WAKTU)

        fun <T> berhasil(hasil: HasilData<T>): T =
            (hasil as? HasilData.Berhasil)?.data ?: error("Data contoh pembayaran wajib berisi contoh berhasil.")
    }
}
