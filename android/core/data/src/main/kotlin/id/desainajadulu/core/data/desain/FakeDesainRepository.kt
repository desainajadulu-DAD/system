package id.desainajadulu.core.data.desain

import id.desainajadulu.core.data.HasilData
import id.desainajadulu.core.data.contoh.PembacaContoh
import id.desainajadulu.core.umum.ZonaWib
import java.time.OffsetDateTime
import java.time.format.DateTimeFormatter
import java.time.temporal.ChronoUnit
import java.util.UUID
import kotlinx.serialization.KSerializer

/**
 * Repositori palsu dari data contoh kontrak desain (TASK-055 frontend). Perubahan disimpan di memori selama aplikasi
 * hidup agar alur bisa ditinjau Owner tanpa server.
 *
 * Yang ditiru dari server, **disederhanakan** (aturan sebenarnya di TASK-049):
 * - Hak DSN: Owner dan Desainer mengelola; Manager dan Admin hanya melihat (tindakan kosong); peran lain ditolak.
 * - Tindakan dan alasannya dihitung ulang dari status pekerjaan dan versi terbarunya.
 * - Penguncian optimis lewat `versiData` dan kunci idempotensi yang mengembalikan jawaban pertama.
 * - Keputusan pelanggan (setuju atau minta revisi) tidak ada di sini: hanya lewat tautan status (TASK-058).
 *
 * [skenario] mengunci jawaban per endpoint untuk tes, misalnya `mapOf("tindakanDesain" to "sudah-diubah")`.
 */
// Enam endpoint kontrak ditambah peniru aturan; dipecah hanya akan menyebar keadaan bersama.
@Suppress("TooManyFunctions")
class FakeDesainRepository(
    private val pembaca: PembacaContoh = PembacaContoh(),
    private val peran: String? = null,
    private val skenario: Map<String, String> = emptyMap(),
    private val sekarang: () -> String = ::waktuSekarang,
    private val buatId: () -> String = { UUID.randomUUID().toString().take(PANJANG_ID) }
) : DesainRepository {
    private val kunci = Any()
    private val pelaku: OrangDesain = PELAKU[peran] ?: BIMA
    private val bolehKelola = peran == null || peran in PERAN_KELOLA
    private val bolehLihat = bolehKelola || peran in PERAN_LIHAT

    private val desain: MutableMap<String, DetailDesain> by lazy {
        CONTOH_DETAIL
            .map { berhasil(pembaca.jawab(MODUL, DETAIL, it, ResponsDesain.serializer())).desain }
            .associateByTo(LinkedHashMap()) { it.id }
    }
    private val jawabanKunci = mutableMapOf<String, HasilData<ResponsDesain>>()

    override suspend fun antrean(
        tab: TabAntreanDesain,
        hanyaSaya: Boolean,
        kursor: String?
    ): HasilData<ResponsAntreanDesain> {
        val terkunci = terkunci(ANTREAN, ResponsAntreanDesain.serializer())
            ?: if (bolehLihat) {
                null
            } else {
                pembaca.jawab(
                    MODUL,
                    ANTREAN,
                    "akses-ditolak",
                    ResponsAntreanDesain.serializer()
                )
            }
        if (terkunci != null) return terkunci
        val semua = synchronized(kunci) { desain.values.toList() }
            .filter { !hanyaSaya || it.desainer?.id == pelaku.id }
        val jumlah = TabAntreanDesain.entries.associateWith { t -> semua.count { tabUntukStatus(it.status) == t } }
        val isi = semua
            .filter { tabUntukStatus(it.status) == tab }
            .sortedWith(compareByDescending<DetailDesain> { it.terlambat }.thenBy { it.tenggat ?: TANPA_TENGGAT })
            .map { ringkas(it) }
        return HasilData.Berhasil(ResponsAntreanDesain(tab, isi, null, jumlah))
    }

    override suspend fun detail(id: String): HasilData<ResponsDesain> {
        val ada = synchronized(kunci) { desain[id] }
        return terkunci(DETAIL, ResponsDesain.serializer())
            ?: when {
                !bolehLihat -> galatAkses()
                ada == null -> pembaca.jawab(MODUL, DETAIL, "tidak-ditemukan", ResponsDesain.serializer())
                else -> HasilData.Berhasil(ResponsDesain(sesuaikan(ada)))
            }
    }

    override suspend fun buatVersi(id: String, permintaan: PermintaanVersiDesain): HasilData<ResponsDesain> {
        terkunci(VERSI, ResponsDesain.serializer())?.let { return it }
        return sekali(permintaan.kunciIdempotensi) {
            val lama = desain[id] ?: return@sekali galatTidakDitemukan()
            periksa(lama, permintaan.versiData, KodeTindakanDesain.UNGGAH_DRAF)?.let { return@sekali it }
            if (permintaan.jumlahBerkasDirencanakan !in 1..JUMLAH_BERKAS_PER_VERSI) {
                return@sekali validasi("Jumlah berkas 1 sampai $JUMLAH_BERKAS_PER_VERSI.")
            }
            val versi = VersiDesain(
                nomor = lama.versiTerakhir + 1, status = StatusVersi.DRAF,
                catatanDesainer = permintaan.catatan?.trim()?.ifEmpty { null }, berkas = emptyList(),
                jumlahBerkasDirencanakan = permintaan.jumlahBerkasDirencanakan, dibuatOleh = pelaku,
                dibuatPada = sekarang(), dikirimPada = null, keputusan = null
            )
            simpan(lama.copy(versi = listOf(versi) + lama.versi, versiTerakhir = versi.nomor))
        }
    }

    override suspend fun unggahBerkas(
        id: String,
        nomorVersi: Int,
        namaBerkas: String,
        isi: ByteArray,
        tipe: String
    ): HasilData<ResponsDesain> {
        terkunci(UNGGAH, ResponsDesain.serializer())?.let { return it }
        return synchronized(kunci) {
            val lama = desain[id] ?: return@synchronized galatTidakDitemukan()
            val versi = lama.versi.firstOrNull()
            when {
                !bolehKelola -> galatAkses()
                versi == null || versi.nomor != nomorVersi || versi.status != StatusVersi.DRAF ->
                    galatTransisi("Berkas hanya bisa ditambahkan ke draf terbaru yang belum dikirim.")
                tipe !in TIPE_BERKAS_DESAIN -> HasilData.Galat(
                    STATUS_TIPE,
                    "BERKAS_TIDAK_DIDUKUNG",
                    "Berkas harus JPG, PNG, WebP, atau PDF."
                )
                isi.size > BATAS_UKURAN_BYTE ->
                    pembaca.jawab(MODUL, UNGGAH, "terlalu-besar", ResponsDesain.serializer())
                versi.berkas.size >= versi.jumlahBerkasDirencanakan ->
                    galatTransisi("Semua berkas draf versi ${versi.nomor} sudah terunggah.")
                else -> {
                    val bid = "bks-$id-v${versi.nomor}-${buatId()}"
                    val berkas = BerkasDesain(
                        bid,
                        namaBerkas,
                        tipe,
                        isi.size.toLong(),
                        "/api/v1/desain/$id/versi/${versi.nomor}/berkas/$bid",
                        sekarang()
                    )
                    simpan(lama.copy(versi = listOf(versi.copy(berkas = versi.berkas + berkas)) + lama.versi.drop(1)))
                }
            }
        }
    }

    override suspend fun tindakan(id: String, permintaan: PermintaanTindakanDesain): HasilData<ResponsDesain> {
        terkunci(TINDAKAN, ResponsDesain.serializer())?.let { return it }
        return sekali(permintaan.kunciIdempotensi) {
            val lama = desain[id] ?: return@sekali galatTidakDitemukan()
            if (!bolehKelola) return@sekali galatAkses()
            if (permintaan.kode == KodeTindakanDesain.MULAI_REVISI && lama.revisi.menungguBiayaTambahan) {
                return@sekali pembaca.jawab(MODUL, TINDAKAN, "melebihi-jatah", ResponsDesain.serializer())
            }
            periksa(lama, permintaan.versiData, permintaan.kode)?.let { return@sekali it }
            when (permintaan.kode) {
                KodeTindakanDesain.KIRIM_KE_PELANGGAN -> {
                    val v = lama.versi.first().copy(status = StatusVersi.MENUNGGU_PERSETUJUAN, dikirimPada = sekarang())
                    simpan(
                        lama.copy(status = StatusDesain.MENUNGGU_PERSETUJUAN, versi = listOf(v) + lama.versi.drop(1))
                    )
                }
                KodeTindakanDesain.MULAI_REVISI -> simpan(lama.copy(status = StatusDesain.DIKERJAKAN))
                else -> validasi("Tindakan tidak dikenal.")
            }
        }
    }

    override suspend fun siapCetak(id: String, permintaan: PermintaanSiapCetak): HasilData<ResponsDesain> {
        terkunci(SIAP_CETAK, ResponsDesain.serializer())?.let { return it }
        return sekali(permintaan.kunciIdempotensi) {
            val lama = desain[id] ?: return@sekali galatTidakDitemukan()
            periksa(lama, permintaan.versiData, KodeTindakanDesain.TANDAI_SIAP_CETAK)?.let { return@sekali it }
            val cek = lama.cekSiapCetak ?: return@sekali galatTransisi("Desain ini tidak melewati cek siap cetak.")
            val dicentang = permintaan.butirDicentang.toSet()
            if (!cek.butir.all { it.kode in dicentang }) {
                return@sekali pembaca.jawab(MODUL, SIAP_CETAK, "belum-lengkap", ResponsDesain.serializer())
            }
            val disetujui = lama.versi.first()
            simpan(
                lama.copy(
                    status = StatusDesain.FINAL,
                    cekSiapCetak = CekSiapCetak(
                        cek.butir.map {
                            it.copy(dicentang = true)
                        },
                        SelesaiCek(pelaku, sekarang())
                    ),
                    fileFinal = FileFinal(disetujui.nomor, disetujui.berkas)
                )
            )
        }
    }

    /** Hak, penguncian optimis, dan tindakan yang sedang boleh; `null` bila lolos. */
    private fun periksa(d: DetailDesain, versiData: Int, kode: String): HasilData<ResponsDesain>? {
        val tindakan = sesuaikan(d).tindakan(kode)
        return when {
            !bolehKelola -> galatAkses()
            versiData != d.versiData -> pembaca.jawab(MODUL, TINDAKAN, "sudah-diubah", ResponsDesain.serializer())
            tindakan == null -> galatTransisi("Tindakan ini tidak tersedia untuk status desain sekarang.")
            !tindakan.boleh -> galatTransisi(tindakan.alasanTidakBoleh ?: "Tindakan belum boleh dijalankan.")
            else -> null
        }
    }

    /** Dipanggil di dalam kunci; menaikkan `versiData` seperti server. */
    private fun simpan(baru: DetailDesain): HasilData<ResponsDesain> {
        val tersimpan = baru.copy(versiData = baru.versiData + 1, diubahPada = sekarang())
        desain[tersimpan.id] = tersimpan
        return HasilData.Berhasil(ResponsDesain(sesuaikan(tersimpan)))
    }

    private fun sekali(kunciIdempotensi: String, jalankan: () -> HasilData<ResponsDesain>): HasilData<ResponsDesain> =
        synchronized(kunci) {
            jawabanKunci[kunciIdempotensi] ?: jalankan().also {
                if (it is HasilData.Berhasil) jawabanKunci[kunciIdempotensi] = it
            }
        }

    /** Tindakan untuk peran pelaku, dihitung dari status dan versi terbaru seperti server. */
    private fun sesuaikan(d: DetailDesain): DetailDesain =
        d.copy(tindakan = if (bolehKelola) hitungTindakan(d) else emptyList())

    private fun ringkas(d: DetailDesain) = RingkasDesain(
        d.id, d.demo, d.pesanan, d.jalur, d.status, d.versiTerakhir, d.revisi, d.tenggat, d.terlambat, d.desainer,
        d.diubahPada
    )

    private fun <T> terkunci(endpoint: String, serializer: KSerializer<T>): HasilData<T>? =
        skenario[endpoint]?.let { pembaca.jawab(MODUL, endpoint, it, serializer) }

    private fun <T> galatTidakDitemukan(): HasilData<T> =
        HasilData.Galat(STATUS_TIDAK_DITEMUKAN, "TIDAK_DITEMUKAN", "Pekerjaan desain tidak ditemukan.")

    private fun <T> galatAkses(): HasilData<T> =
        HasilData.Galat(STATUS_DILARANG, "AKSES_DITOLAK", "Peran Anda tidak boleh mengubah pekerjaan desain.")

    private fun <T> galatTransisi(pesan: String): HasilData<T> =
        HasilData.Galat(STATUS_KONFLIK, "TRANSISI_TIDAK_SAH", pesan)

    private fun <T> validasi(pesan: String): HasilData<T> = HasilData.Galat(STATUS_VALIDASI, "VALIDASI_GAGAL", pesan)

    companion object {
        private const val MODUL = "desain"
        private const val ANTREAN = "antreanDesain"
        private const val DETAIL = "detailDesain"
        private const val VERSI = "buatVersiDesain"
        private const val UNGGAH = "unggahBerkasDesain"
        private const val TINDAKAN = "tindakanDesain"
        private const val SIAP_CETAK = "siapCetakDesain"
        private const val PANJANG_ID = 8
        private const val TANPA_TENGGAT = "9999-12-31"
        private const val STATUS_VALIDASI = 400
        private const val STATUS_DILARANG = 403
        private const val STATUS_TIDAK_DITEMUKAN = 404
        private const val STATUS_KONFLIK = 409
        private const val STATUS_TIPE = 415

        /** Batas teknis unggahan, sama dengan batas berkas server (20 MB). */
        const val BATAS_UKURAN_BYTE = 20 * 1024 * 1024

        private val CONTOH_DETAIL = listOf("berhasil", "baru", "menunggu", "melebihi-jatah", "siap-cetak", "final")
        private val PERAN_KELOLA = setOf("OWNER", "DESAINER")
        private val PERAN_LIHAT = setOf("MANAGER", "ADMIN")
        private val BIMA = OrangDesain("pgn-demo-bima", "Bima")
        private val PELAKU = mapOf("OWNER" to OrangDesain("pgn-demo-surya", "Surya (DEMO)"), "DESAINER" to BIMA)
        private val FORMAT_WAKTU: DateTimeFormatter = DateTimeFormatter.ISO_OFFSET_DATE_TIME

        private val LABEL = mapOf(
            KodeTindakanDesain.UNGGAH_DRAF to "Unggah draf",
            KodeTindakanDesain.KIRIM_KE_PELANGGAN to "Tandai siap ditinjau pelanggan",
            KodeTindakanDesain.MULAI_REVISI to "Mulai kerjakan revisi",
            KodeTindakanDesain.TANDAI_SIAP_CETAK to "Tandai file final siap cetak"
        )

        /** Aturan tindakan yang sama dengan data contoh kontrak. */
        fun hitungTindakan(d: DetailDesain): List<TindakanDesain> {
            val terbaru = d.versi.firstOrNull()
            return when (d.status) {
                StatusDesain.DIKERJAKAN -> {
                    val draf = terbaru?.takeIf { it.status == StatusVersi.DRAF }
                    listOf(
                        tindakan(
                            KodeTindakanDesain.UNGGAH_DRAF,
                            draf?.let { "Selesaikan draf versi ${it.nomor} dulu." }
                        ),
                        tindakan(
                            KodeTindakanDesain.KIRIM_KE_PELANGGAN,
                            when {
                                terbaru == null -> "Belum ada draf yang bisa dikirim."
                                draf == null -> "Unggah draf versi baru dulu."
                                draf.berkas.size < draf.jumlahBerkasDirencanakan ->
                                    "Berkas draf belum lengkap: ${draf.berkas.size} dari ${draf.jumlahBerkasDirencanakan} terkirim."
                                else -> null
                            }
                        )
                    )
                }
                StatusDesain.REVISI_DIMINTA -> listOf(
                    tindakan(
                        KodeTindakanDesain.MULAI_REVISI,
                        if (d.revisi.menungguBiayaTambahan) {
                            "Revisi ke-${d.revisi.dipakai} melebihi jatah ${d.revisi.jatah}. Tunggu biaya tambahan " +
                                "disetujui pelanggan; Admin yang mengajukannya."
                        } else {
                            null
                        }
                    )
                )
                StatusDesain.DISETUJUI -> listOf(tindakan(KodeTindakanDesain.TANDAI_SIAP_CETAK, null))
                else -> emptyList()
            }
        }

        private fun tindakan(kode: String, alasan: String?) =
            TindakanDesain(kode, LABEL.getValue(kode), alasan == null, alasan)

        fun waktuSekarang(): String = OffsetDateTime.now(ZonaWib).truncatedTo(ChronoUnit.SECONDS).format(FORMAT_WAKTU)

        private fun <T> berhasil(hasil: HasilData<T>): T =
            (hasil as? HasilData.Berhasil)?.data ?: error("Data contoh desain wajib berisi contoh berhasil.")
    }
}
