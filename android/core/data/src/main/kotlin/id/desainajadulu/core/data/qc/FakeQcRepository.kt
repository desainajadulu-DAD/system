package id.desainajadulu.core.data.qc

import id.desainajadulu.core.data.HasilData
import id.desainajadulu.core.data.contoh.PembacaContoh
import id.desainajadulu.core.umum.ZonaWib
import java.time.OffsetDateTime
import java.time.format.DateTimeFormatter
import java.time.temporal.ChronoUnit
import java.util.UUID
import kotlinx.serialization.KSerializer

/**
 * Repositori palsu dari data contoh kontrak QC (TASK-057 frontend). Perubahan disimpan di memori selama aplikasi hidup
 * agar alur bisa ditinjau Owner tanpa server.
 *
 * Yang ditiru dari server, **disederhanakan** (aturan sebenarnya di TASK-053):
 * - Hak QC: Owner, Admin, dan Kepala produksi memeriksa; Manager hanya melihat; peran lain ditolak.
 * - Jalur: Kepala produksi (Heru) hanya Jalur Proyek; Owner, Admin, dan Manager melihat keduanya (QC-02).
 * - Foto bukti wajib sebelum simpan untuk Jalur Proyek (QC-04); hasil lulus hanya bila semua butir sesuai; perbaikan
 *   wajib alasan dan penanggung jawab; tolak menunggu keputusan Manager (QC-03).
 * - Penguncian optimis `versiData`, kunci idempotensi, dan foto yang sama tidak berlipat.
 *
 * [skenario] mengunci jawaban per endpoint untuk tes, misalnya `mapOf("hasilQc" to "sudah-diubah")`.
 */
class FakeQcRepository(
    private val pembaca: PembacaContoh = PembacaContoh(),
    private val peran: String? = null,
    private val skenario: Map<String, String> = emptyMap(),
    private val sekarang: () -> String = ::waktuSekarang,
    private val buatId: () -> String = { UUID.randomUUID().toString().take(PANJANG_ID) }
) : QcRepository {
    private val kunci = Any()
    private val pelaku: OrangQc = PELAKU[peran] ?: HERU
    private val bolehKelola = peran == null || peran in PERAN_KELOLA
    private val bolehLihat = bolehKelola || peran == "MANAGER"
    private val jalurTerlihat = if (peran ==
        "KEPALA_PRODUKSI"
    ) {
        setOf(JALUR_PROYEK)
    } else {
        setOf(JALUR_CETAK, JALUR_PROYEK)
    }

    private val qc: MutableMap<String, DetailQc> by lazy {
        CONTOH_DETAIL
            .map { berhasil(pembaca.jawab(MODUL, DETAIL, it, ResponsQc.serializer())).qc }
            .associateByTo(LinkedHashMap()) { it.id }
    }
    private val jawabanKunci = mutableMapOf<String, HasilData<ResponsQc>>()
    private val sidikFoto = mutableMapOf<String, MutableSet<String>>()

    override suspend fun antrean(kursor: String?): HasilData<ResponsAntreanQc> =
        terkunci(ANTREAN, ResponsAntreanQc.serializer())
            ?: if (!bolehLihat) {
                pembaca.jawab(MODUL, ANTREAN, "akses-ditolak", ResponsAntreanQc.serializer())
            } else {
                val isi = synchronized(kunci) { qc.values.toList() }
                    .filter { it.jalur in jalurTerlihat && it.status in STATUS_ANTREAN }
                    .sortedWith(
                        compareBy<DetailQc> { STATUS_ANTREAN.indexOf(it.status) }
                            .thenByDescending { it.terlambat }
                            .thenBy { it.tenggat ?: TANPA_TENGGAT }
                    )
                    .map { ringkas(it) }
                HasilData.Berhasil(ResponsAntreanQc(isi, null))
            }

    override suspend fun detail(id: String): HasilData<ResponsQc> {
        val ada = synchronized(kunci) { qc[id] }
        return terkunci(DETAIL, ResponsQc.serializer())
            ?: when {
                !bolehLihat -> galatAkses()
                ada == null || ada.jalur !in jalurTerlihat ->
                    pembaca.jawab(MODUL, DETAIL, "tidak-ditemukan", ResponsQc.serializer())
                else -> HasilData.Berhasil(ResponsQc(sesuaikan(ada)))
            }
    }

    override suspend fun unggahFoto(id: String, isi: ByteArray, tipe: String): HasilData<ResponsQc> {
        terkunci(FOTO, ResponsQc.serializer())?.let { return it }
        return synchronized(kunci) {
            val lama = qc[id] ?: return@synchronized galatTidakDitemukan()
            val sidik = "${isi.size}-${isi.contentHashCode()}"
            when {
                !bolehKelola -> galatAkses()
                lama.status != StatusQc.MENUNGGU -> galatTransisi(
                    "Foto bukti hanya untuk QC yang menunggu pemeriksaan."
                )
                tipe !in TIPE_FOTO_QC -> HasilData.Galat(
                    STATUS_TIPE,
                    "BERKAS_TIDAK_DIDUKUNG",
                    "Foto harus JPG, PNG, atau WebP."
                )
                isi.size > BATAS_UKURAN_BYTE -> pembaca.jawab(MODUL, FOTO, "terlalu-besar", ResponsQc.serializer())
                sidik in sidikFoto[id].orEmpty() -> HasilData.Berhasil(ResponsQc(sesuaikan(lama)))
                else -> {
                    sidikFoto.getOrPut(id) { mutableSetOf() } += sidik
                    val fid = "fqc-$id-${buatId()}"
                    val foto =
                        FotoQc(
                            fid,
                            tipe,
                            isi.size.toLong(),
                            "/api/v1/qc/$id/foto/$fid",
                            lama.putaran,
                            pelaku,
                            sekarang()
                        )
                    simpan(lama.copy(foto = listOf(foto) + lama.foto))
                }
            }
        }
    }

    override suspend fun simpanHasil(id: String, permintaan: PermintaanHasilQc): HasilData<ResponsQc> {
        terkunci(HASIL, ResponsQc.serializer())?.let { return it }
        return synchronized(kunci) {
            jawabanKunci[permintaan.kunciIdempotensi]?.let { return@synchronized it }
            val lama = qc[id] ?: return@synchronized galatTidakDitemukan()
            val hasil = periksa(lama, permintaan) ?: simpan(terapkan(lama, permintaan))
            if (hasil is HasilData.Berhasil) jawabanKunci[permintaan.kunciIdempotensi] = hasil
            hasil
        }
    }

    /** Hak, penguncian optimis, status, dan foto wajib; `null` bila lolos. */
    private fun periksa(q: DetailQc, p: PermintaanHasilQc): HasilData<ResponsQc>? = when {
        !bolehKelola -> galatAkses()
        p.versiData != q.versiData -> pembaca.jawab(MODUL, HASIL, "sudah-diubah", ResponsQc.serializer())
        q.status != StatusQc.MENUNGGU -> galatTransisi("QC ini tidak sedang menunggu pemeriksaan.")
        q.fotoWajib && q.fotoPutaranIni.isEmpty() -> pembaca.jawab(MODUL, HASIL, "foto-wajib", ResponsQc.serializer())
        else -> periksaButir(q, p)
    }

    /** Butir checklist, hasil, alasan, dan penanggung jawab perbaikan; `null` bila lolos. */
    private fun periksaButir(q: DetailQc, p: PermintaanHasilQc): HasilData<ResponsQc>? {
        val tidakSesuai = p.butir.filterNot { it.sesuai }
        val butirLengkap = p.butir.map { it.butirId }.toSet() == q.butir.map { it.id }.toSet()
        val lulus = p.hasil == HasilQc.LULUS
        val alasanSah = p.alasan?.trim()?.length in PANJANG_MIN_ALASAN_QC..PANJANG_MAKS_ALASAN_QC
        return when {
            !butirLengkap -> validasi("Periksa semua butir checklist.")
            tidakSesuai.any { it.catatan.isNullOrBlank() } -> validasi("Catatan wajib untuk butir yang tidak sesuai.")
            lulus && tidakSesuai.isNotEmpty() -> validasi("QC lulus hanya bila semua butir sesuai.")
            !lulus && tidakSesuai.isEmpty() -> validasi("Tandai minimal satu butir yang tidak sesuai.")
            !lulus && !alasanSah -> validasi("Alasan $PANJANG_MIN_ALASAN_QC sampai $PANJANG_MAKS_ALASAN_QC huruf.")
            p.hasil == HasilQc.PERBAIKAN && q.pilihanPenanggungJawab.none { it.id == p.penanggungJawabId } ->
                validasi("Pilih penanggung jawab perbaikan.")
            else -> null
        }
    }

    private fun terapkan(q: DetailQc, p: PermintaanHasilQc): DetailQc {
        val status = when (p.hasil) {
            HasilQc.LULUS -> StatusQc.LULUS
            HasilQc.PERBAIKAN -> StatusQc.PERBAIKAN
            else -> StatusQc.MENUNGGU_KEPUTUSAN
        }
        val riwayat = RiwayatQc(
            putaran = q.putaran,
            hasil = p.hasil,
            alasan = p.alasan?.trim()?.takeIf { p.hasil != HasilQc.LULUS },
            penanggungJawab = q.pilihanPenanggungJawab.firstOrNull { it.id == p.penanggungJawabId }
                ?.takeIf { p.hasil == HasilQc.PERBAIKAN },
            butirTidakSesuai = p.butir.filterNot {
                it.sesuai
            }.map { CatatanButirQc(it.butirId, it.catatan.orEmpty().trim()) },
            oleh = pelaku,
            pada = sekarang()
        )
        return q.copy(status = status, riwayat = listOf(riwayat) + q.riwayat)
    }

    /** Dipanggil di dalam kunci; menaikkan `versiData` seperti server. */
    private fun simpan(baru: DetailQc): HasilData<ResponsQc> {
        val tersimpan = baru.copy(versiData = baru.versiData + 1, diubahPada = sekarang())
        qc[tersimpan.id] = tersimpan
        return HasilData.Berhasil(ResponsQc(sesuaikan(tersimpan)))
    }

    private fun sesuaikan(q: DetailQc): DetailQc = q.copy(tindakan = hitungTindakan(q, peran))

    private fun <T> terkunci(endpoint: String, serializer: KSerializer<T>): HasilData<T>? =
        skenario[endpoint]?.let { pembaca.jawab(MODUL, endpoint, it, serializer) }

    companion object {
        /** Pembentuk galat dan ringkasan tanpa keadaan instans, dipakai semua tindakan. */
        private fun <T> galatTidakDitemukan(): HasilData<T> =
            HasilData.Galat(STATUS_TIDAK_DITEMUKAN, "TIDAK_DITEMUKAN", "QC tidak ditemukan.")

        private fun <T> galatAkses(): HasilData<T> =
            HasilData.Galat(STATUS_DILARANG, "AKSES_DITOLAK", "Peran Anda tidak boleh menjalankan QC.")

        private fun <T> galatTransisi(pesan: String): HasilData<T> =
            HasilData.Galat(STATUS_KONFLIK, "TRANSISI_TIDAK_SAH", pesan)

        private fun <T> validasi(pesan: String): HasilData<T> =
            HasilData.Galat(STATUS_VALIDASI, "VALIDASI_GAGAL", pesan)

        private fun ringkas(q: DetailQc) = RingkasQc(
            q.id, q.demo, q.pesanan, q.spk, q.jalur, q.status, q.putaran, q.fotoWajib, q.pemeriksa, q.tenggat,
            q.terlambat, q.diubahPada
        )

        private const val MODUL = "qc"
        private const val ANTREAN = "antreanQc"
        private const val DETAIL = "detailQc"
        private const val FOTO = "fotoQc"
        private const val HASIL = "hasilQc"
        private const val PANJANG_ID = 8
        private const val TANPA_TENGGAT = "9999-12-31"
        private const val STATUS_VALIDASI = 400
        private const val STATUS_DILARANG = 403
        private const val STATUS_TIDAK_DITEMUKAN = 404
        private const val STATUS_KONFLIK = 409
        private const val STATUS_TIPE = 415
        private const val JALUR_CETAK = "CETAK"
        private const val JALUR_PROYEK = "PROYEK"

        /** Batas teknis unggahan, sama dengan batas berkas server (20 MB). */
        const val BATAS_UKURAN_BYTE = 20 * 1024 * 1024

        private val CONTOH_DETAIL = listOf("berhasil", "cetak", "perbaikan")
        private val STATUS_ANTREAN = listOf(StatusQc.MENUNGGU, StatusQc.PERBAIKAN, StatusQc.MENUNGGU_KEPUTUSAN)
        private val PERAN_KELOLA = setOf("OWNER", "ADMIN", "KEPALA_PRODUKSI")
        private val HERU = OrangQc("pgn-demo-heru", "Heru")
        private val PELAKU = mapOf(
            "OWNER" to OrangQc("pgn-demo-surya", "Surya (DEMO)"),
            "ADMIN" to OrangQc("pgn-demo-ayura", "Ayura"),
            "KEPALA_PRODUKSI" to HERU,
            "MANAGER" to OrangQc("pgn-demo-manager", "Manager (DEMO)")
        )
        private const val ALASAN_FOTO = "Ambil minimal satu foto bukti QC dulu."
        private const val ALASAN_PERBAIKAN = "Pekerjaan sedang diperbaiki. QC dibuka lagi setelah perbaikan selesai."
        private const val ALASAN_KEPUTUSAN = "Menunggu keputusan Manager atas hasil tolak."
        private val FORMAT_WAKTU: DateTimeFormatter = DateTimeFormatter.ISO_OFFSET_DATE_TIME

        /** Aturan tindakan yang sama dengan data contoh kontrak; [peran] `null` berarti semua hak (mode tes). */
        fun hitungTindakan(q: DetailQc, peran: String?): List<TindakanQc> {
            val kelola = peran == null || peran in PERAN_KELOLA
            if (!kelola) return emptyList()
            val simpan = { boleh: Boolean, alasan: String? ->
                TindakanQc(KodeTindakanQc.SIMPAN_HASIL, "Simpan hasil QC", boleh, alasan)
            }
            return when (q.status) {
                StatusQc.PERBAIKAN -> listOf(simpan(false, ALASAN_PERBAIKAN))
                StatusQc.MENUNGGU_KEPUTUSAN -> listOf(simpan(false, ALASAN_KEPUTUSAN))
                StatusQc.MENUNGGU -> {
                    val boleh = !q.fotoWajib || q.fotoPutaranIni.isNotEmpty()
                    listOf(
                        TindakanQc(KodeTindakanQc.UNGGAH_FOTO, "Ambil foto bukti", true, null),
                        simpan(boleh, ALASAN_FOTO.takeUnless { boleh })
                    )
                }
                else -> emptyList()
            }
        }

        fun waktuSekarang(): String = OffsetDateTime.now(ZonaWib).truncatedTo(ChronoUnit.SECONDS).format(FORMAT_WAKTU)

        private fun <T> berhasil(hasil: HasilData<T>): T =
            (hasil as? HasilData.Berhasil)?.data ?: error("Data contoh QC wajib berisi contoh berhasil.")
    }
}
