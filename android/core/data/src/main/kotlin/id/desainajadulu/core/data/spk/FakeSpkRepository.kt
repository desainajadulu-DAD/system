package id.desainajadulu.core.data.spk

import id.desainajadulu.core.data.HasilData
import id.desainajadulu.core.data.contoh.PembacaContoh
import id.desainajadulu.core.umum.ZonaWib
import java.time.OffsetDateTime
import java.time.format.DateTimeFormatter
import java.time.temporal.ChronoUnit
import java.util.UUID
import kotlinx.serialization.KSerializer

/**
 * Repositori palsu dari data contoh kontrak SPK (TASK-056 frontend). Perubahan disimpan di memori selama aplikasi hidup
 * agar alur bisa ditinjau Owner tanpa server.
 *
 * Yang ditiru dari server, **disederhanakan** (aturan sebenarnya di TASK-052):
 * - Hak SPK (matriks migrasi 0005): Owner, Admin, Desainer, Kepala produksi, dan Produksi mengelola; Manager hanya
 *   melihat (tindakan kosong); peran lain ditolak. Jawab klarifikasi hanya Owner, Admin, dan Kepala produksi (SPK-06).
 * - Antrean per peran: Desainer melihat Jalur Cetak, Kepala produksi dan Produksi melihat Jalur Proyek, peran lain
 *   melihat keduanya; tab Tertahan untuk semua.
 * - Tahap berurutan, SPK tertahan menolak perubahan tahap, penguncian optimis `versiData`, kunci idempotensi, dan foto
 *   yang sama tidak berlipat.
 *
 * [skenario] mengunci jawaban per endpoint untuk tes, misalnya `mapOf("tahapSpk" to "sudah-diubah")`.
 */
// Tujuh endpoint kontrak ditambah peniru aturan; dipecah hanya akan menyebar keadaan bersama.
@Suppress("TooManyFunctions")
class FakeSpkRepository(
    private val pembaca: PembacaContoh = PembacaContoh(),
    private val peran: String? = null,
    private val skenario: Map<String, String> = emptyMap(),
    private val sekarang: () -> String = ::waktuSekarang,
    private val buatId: () -> String = { UUID.randomUUID().toString().take(PANJANG_ID) }
) : SpkRepository {
    private val kunci = Any()
    private val pelaku: OrangSpk = PELAKU[peran] ?: HERU
    private val bolehKelola = peran == null || peran in PERAN_KELOLA
    private val bolehLihat = bolehKelola || peran == "MANAGER"
    private val jalurTerlihat: Set<String> = when (peran) {
        "DESAINER" -> setOf(JalurSpk.CETAK)
        "KEPALA_PRODUKSI", "PRODUKSI" -> setOf(JalurSpk.PROYEK)
        else -> setOf(JalurSpk.CETAK, JalurSpk.PROYEK)
    }
    private val tabTersedia = TabAntreanSpk.entries.filter { it == TabAntreanSpk.TERTAHAN || it.name in jalurTerlihat }

    private val spk: MutableMap<String, DetailSpk> by lazy {
        CONTOH_DETAIL
            .map { berhasil(pembaca.jawab(MODUL, DETAIL, it, ResponsSpk.serializer())).spk }
            .associateByTo(LinkedHashMap()) { it.id }
    }
    private val jawabanKunci = mutableMapOf<String, HasilData<ResponsSpk>>()

    /** Sidik foto yang sudah diterima per SPK, agar kirim ulang dari antrean tidak menambah foto ganda. */
    private val sidikFoto = mutableMapOf<String, MutableSet<String>>()

    override suspend fun antrean(
        tab: TabAntreanSpk?,
        hanyaSaya: Boolean,
        kursor: String?
    ): HasilData<ResponsAntreanSpk> {
        val terkunci = terkunci(ANTREAN, ResponsAntreanSpk.serializer())
            ?: if (bolehLihat) null else pembaca.jawab(MODUL, ANTREAN, "akses-ditolak", ResponsAntreanSpk.serializer())
        if (terkunci != null) return terkunci
        val pilihan = tab?.takeIf { it in tabTersedia } ?: tabTersedia.first()
        val semua = synchronized(kunci) { spk.values.toList() }
            .filter { it.jalur in jalurTerlihat }
            .filter { !hanyaSaya || it.penanggungJawab.any { o -> o.id == pelaku.id } }
        val jumlah = tabTersedia.associateWith { t -> semua.count { tabUntukSpk(it.jalur, it.status) == t } }
        val isi = semua
            .filter { tabUntukSpk(it.jalur, it.status) == pilihan }
            .sortedWith(compareByDescending<DetailSpk> { it.terlambat }.thenBy { it.tenggat ?: TANPA_TENGGAT })
            .map { ringkas(it) }
        return HasilData.Berhasil(ResponsAntreanSpk(pilihan, tabTersedia, isi, null, jumlah))
    }

    override suspend fun detail(id: String): HasilData<ResponsSpk> {
        val ada = synchronized(kunci) { spk[id] }
        return terkunci(DETAIL, ResponsSpk.serializer())
            ?: when {
                !bolehLihat -> galatAkses()
                ada == null -> pembaca.jawab(MODUL, DETAIL, "tidak-ditemukan", ResponsSpk.serializer())
                else -> HasilData.Berhasil(ResponsSpk(sesuaikan(ada)))
            }
    }

    override suspend fun tahap(id: String, permintaan: PermintaanTahapSpk): HasilData<ResponsSpk> {
        terkunci(TAHAP, ResponsSpk.serializer())?.let { return it }
        return sekali(permintaan.kunciIdempotensi) {
            val lama = spk[id] ?: return@sekali galatTidakDitemukan()
            val kode = if (permintaan.aksi ==
                AksiTahap.MULAI
            ) {
                KodeTindakanSpk.MULAI_TAHAP
            } else {
                KodeTindakanSpk.SELESAIKAN_TAHAP
            }
            periksa(lama, permintaan.versiData, kode)?.let { return@sekali it }
            val aktif = lama.tahapSekarang
            if (aktif == null || aktif.id != permintaan.tahapId) {
                return@sekali galatTransisi("Hanya tahap aktif yang bisa diperbarui. Tahap dikerjakan berurutan.")
            }
            val baru = if (permintaan.aksi == AksiTahap.MULAI) {
                aktif.copy(status = StatusTahap.DIKERJAKAN, mulaiPada = sekarang(), oleh = pelaku)
            } else {
                aktif.copy(status = StatusTahap.SELESAI, selesaiPada = sekarang(), oleh = pelaku)
            }
            val tahap = lama.tahap.map { if (it.id == baru.id) baru else it }
            val status = if (tahap.all { it.status == StatusTahap.SELESAI }) StatusSpk.SELESAI else StatusSpk.DIKERJAKAN
            simpan(lama.copy(tahap = tahap, status = status))
        }
    }

    override suspend fun kendala(id: String, permintaan: PermintaanKendalaSpk): HasilData<ResponsSpk> {
        terkunci(KENDALA, ResponsSpk.serializer())?.let { return it }
        return sekali(permintaan.kunciIdempotensi) {
            val lama = spk[id] ?: return@sekali galatTidakDitemukan()
            periksa(lama, lama.versiData, KodeTindakanSpk.CATAT_KENDALA)?.let { return@sekali it }
            val catatan = permintaan.catatan.trim()
            if (catatan.length !in PANJANG_MIN_ALASAN_SPK..PANJANG_MAKS_ALASAN_SPK) {
                return@sekali validasi("Catatan kendala $PANJANG_MIN_ALASAN_SPK sampai $PANJANG_MAKS_ALASAN_SPK huruf.")
            }
            val baru = KendalaSpk("kdl-$id-${buatId()}", catatan, pelaku, sekarang())
            simpan(lama.copy(kendala = listOf(baru) + lama.kendala))
        }
    }

    override suspend fun unggahFoto(id: String, tahapId: String?, isi: ByteArray, tipe: String): HasilData<ResponsSpk> {
        terkunci(FOTO, ResponsSpk.serializer())?.let { return it }
        return synchronized(kunci) {
            val lama = spk[id] ?: return@synchronized galatTidakDitemukan()
            val sidik = "${isi.size}-${isi.contentHashCode()}"
            when {
                !bolehKelola -> galatAkses()
                lama.status == StatusSpk.SELESAI -> galatTransisi("SPK sudah selesai; foto progres ditutup.")
                tipe !in TIPE_FOTO_PROGRES ->
                    HasilData.Galat(STATUS_TIPE, "BERKAS_TIDAK_DIDUKUNG", "Foto harus JPG, PNG, atau WebP.")
                isi.size > BATAS_UKURAN_BYTE -> pembaca.jawab(MODUL, FOTO, "terlalu-besar", ResponsSpk.serializer())
                tahapId != null && lama.tahap.none { it.id == tahapId } -> galatTransisi("Tahap foto tidak dikenal.")
                // Foto yang sama dikirim ulang (jawaban sebelumnya hilang di jalan): kembalikan keadaan tanpa menambah.
                sidik in sidikFoto[id].orEmpty() -> HasilData.Berhasil(ResponsSpk(sesuaikan(lama)))
                else -> {
                    sidikFoto.getOrPut(id) { mutableSetOf() } += sidik
                    val fid = "fto-$id-${buatId()}"
                    val foto =
                        FotoSpk(fid, tipe, isi.size.toLong(), "/api/v1/spk/$id/foto/$fid", tahapId, pelaku, sekarang())
                    simpan(lama.copy(foto = listOf(foto) + lama.foto))
                }
            }
        }
    }

    override suspend fun mintaKlarifikasi(id: String, permintaan: PermintaanKlarifikasiSpk): HasilData<ResponsSpk> {
        terkunci(KLARIFIKASI, ResponsSpk.serializer())?.let { return it }
        return sekali(permintaan.kunciIdempotensi) {
            val lama = spk[id] ?: return@sekali galatTidakDitemukan()
            periksa(lama, permintaan.versiData, KodeTindakanSpk.MINTA_KLARIFIKASI)?.let { return@sekali it }
            val alasan = permintaan.alasan.trim()
            if (alasan.length !in PANJANG_MIN_ALASAN_SPK..PANJANG_MAKS_ALASAN_SPK) {
                return@sekali validasi("Alasan $PANJANG_MIN_ALASAN_SPK sampai $PANJANG_MAKS_ALASAN_SPK huruf.")
            }
            val baru = KlarifikasiSpk("klr-$id-${buatId()}", alasan, pelaku, sekarang(), null, null, null)
            simpan(lama.copy(status = StatusSpk.TERTAHAN, klarifikasi = listOf(baru) + lama.klarifikasi))
        }
    }

    override suspend fun jawabKlarifikasi(
        id: String,
        permintaan: PermintaanJawabKlarifikasiSpk
    ): HasilData<ResponsSpk> {
        terkunci(JAWAB, ResponsSpk.serializer())?.let { return it }
        return sekali(permintaan.kunciIdempotensi) {
            val lama = spk[id] ?: return@sekali galatTidakDitemukan()
            periksa(lama, permintaan.versiData, KodeTindakanSpk.JAWAB_KLARIFIKASI)?.let { return@sekali it }
            val jawaban = permintaan.jawaban.trim()
            val terbuka = lama.klarifikasiTerbuka
            when {
                jawaban.length !in PANJANG_MIN_ALASAN_SPK..PANJANG_MAKS_ALASAN_SPK ->
                    validasi("Jawaban $PANJANG_MIN_ALASAN_SPK sampai $PANJANG_MAKS_ALASAN_SPK huruf.")
                terbuka == null -> galatTransisi("Tidak ada klarifikasi yang menunggu jawaban.")
                else -> {
                    val dijawab = terbuka.copy(jawaban = jawaban, dijawabOleh = pelaku, dijawabPada = sekarang())
                    val sudahMulai = lama.tahap.any { it.status != StatusTahap.BELUM }
                    simpan(
                        lama.copy(
                            status = if (sudahMulai) StatusSpk.DIKERJAKAN else StatusSpk.SIAP_DIKERJAKAN,
                            klarifikasi = listOf(dijawab) + lama.klarifikasi.drop(1)
                        )
                    )
                }
            }
        }
    }

    /** Hak, penguncian optimis, dan tindakan yang sedang boleh; `null` bila lolos. */
    private fun periksa(d: DetailSpk, versiData: Int, kode: String): HasilData<ResponsSpk>? {
        val tindakan = sesuaikan(d).tindakan(kode)
        return when {
            !bolehKelola -> galatAkses()
            versiData != d.versiData -> pembaca.jawab(MODUL, TAHAP, "sudah-diubah", ResponsSpk.serializer())
            tindakan == null -> galatTransisi("Tindakan ini tidak tersedia untuk status SPK sekarang.")
            !tindakan.boleh && d.status == StatusSpk.TERTAHAN && kode in TINDAKAN_TAHAP ->
                pembaca.jawab(MODUL, TAHAP, "tertahan", ResponsSpk.serializer())
            !tindakan.boleh -> HasilData.Galat(
                STATUS_DILARANG,
                "AKSES_DITOLAK",
                tindakan.alasanTidakBoleh ?: "Tindakan belum boleh dijalankan."
            )
            else -> null
        }
    }

    /** Dipanggil di dalam kunci; menghitung ulang ringkasan dan menaikkan `versiData` seperti server. */
    private fun simpan(baru: DetailSpk): HasilData<ResponsSpk> {
        val aktif = baru.tahap.firstOrNull { it.status != StatusTahap.SELESAI }
        val tersimpan = baru.copy(
            versiData = baru.versiData + 1,
            diubahPada = sekarang(),
            tahapSelesai = baru.tahap.count { it.status == StatusTahap.SELESAI },
            tahapAktif = aktif?.let { TahapAktif(it.urutan, it.nama) },
            jumlahFoto = baru.foto.size
        )
        spk[tersimpan.id] = tersimpan
        return HasilData.Berhasil(ResponsSpk(sesuaikan(tersimpan)))
    }

    private fun sekali(kunciIdempotensi: String, jalankan: () -> HasilData<ResponsSpk>): HasilData<ResponsSpk> =
        synchronized(kunci) {
            jawabanKunci[kunciIdempotensi] ?: jalankan().also {
                if (it is HasilData.Berhasil) jawabanKunci[kunciIdempotensi] = it
            }
        }

    private fun sesuaikan(d: DetailSpk): DetailSpk = d.copy(tindakan = hitungTindakan(d, peran))

    private fun ringkas(d: DetailSpk) = RingkasSpk(
        d.id, d.demo, d.nomor, d.pesanan, d.jalur, d.status, d.tahapSelesai, d.tahapTotal, d.tahapAktif,
        d.penanggungJawab, d.tenggat, d.terlambat, d.jumlahFoto, d.diubahPada
    )

    private fun <T> terkunci(endpoint: String, serializer: KSerializer<T>): HasilData<T>? =
        skenario[endpoint]?.let { pembaca.jawab(MODUL, endpoint, it, serializer) }

    private fun <T> galatTidakDitemukan(): HasilData<T> =
        HasilData.Galat(STATUS_TIDAK_DITEMUKAN, "TIDAK_DITEMUKAN", "SPK tidak ditemukan.")

    private fun <T> galatAkses(): HasilData<T> =
        HasilData.Galat(STATUS_DILARANG, "AKSES_DITOLAK", "Peran Anda tidak boleh mengubah SPK.")

    private fun <T> galatTransisi(pesan: String): HasilData<T> =
        HasilData.Galat(STATUS_KONFLIK, "TRANSISI_TIDAK_SAH", pesan)

    private fun <T> validasi(pesan: String): HasilData<T> = HasilData.Galat(STATUS_VALIDASI, "VALIDASI_GAGAL", pesan)

    companion object {
        private const val MODUL = "spk"
        private const val ANTREAN = "antreanSpk"
        private const val DETAIL = "detailSpk"
        private const val TAHAP = "tahapSpk"
        private const val KENDALA = "kendalaSpk"
        private const val FOTO = "fotoSpk"
        private const val KLARIFIKASI = "klarifikasiSpk"
        private const val JAWAB = "jawabKlarifikasiSpk"
        private const val PANJANG_ID = 8
        private const val TANPA_TENGGAT = "9999-12-31"
        private const val STATUS_VALIDASI = 400
        private const val STATUS_DILARANG = 403
        private const val STATUS_TIDAK_DITEMUKAN = 404
        private const val STATUS_KONFLIK = 409
        private const val STATUS_TIPE = 415

        /** Batas teknis unggahan, sama dengan batas berkas server (20 MB). */
        const val BATAS_UKURAN_BYTE = 20 * 1024 * 1024

        private val CONTOH_DETAIL = listOf("berhasil", "siap", "tertahan", "cetak")
        private val PERAN_KELOLA = setOf("OWNER", "ADMIN", "DESAINER", "KEPALA_PRODUKSI", "PRODUKSI")
        private val PERAN_JAWAB = setOf("OWNER", "ADMIN", "KEPALA_PRODUKSI")
        private val TINDAKAN_TAHAP = setOf(KodeTindakanSpk.MULAI_TAHAP, KodeTindakanSpk.SELESAIKAN_TAHAP)
        private val HERU = OrangSpk("pgn-demo-heru", "Heru")
        private val PELAKU = mapOf(
            "OWNER" to OrangSpk("pgn-demo-surya", "Surya (DEMO)"),
            "ADMIN" to OrangSpk("pgn-demo-ayura", "Ayura"),
            "DESAINER" to OrangSpk("pgn-demo-bima", "Bima"),
            "KEPALA_PRODUKSI" to HERU,
            "PRODUKSI" to OrangSpk("pgn-demo-andi", "Andi (DEMO)")
        )
        private const val ALASAN_TERTAHAN = "SPK tertahan sampai klarifikasi dijawab."
        private const val ALASAN_JAWAB = "Hanya Admin atau Kepala produksi yang menjawab klarifikasi."
        private val FORMAT_WAKTU: DateTimeFormatter = DateTimeFormatter.ISO_OFFSET_DATE_TIME

        /** Aturan tindakan yang sama dengan data contoh kontrak; [peran] `null` berarti semua hak (mode tes). */
        fun hitungTindakan(d: DetailSpk, peran: String?): List<TindakanSpk> {
            val kelola = peran == null || peran in PERAN_KELOLA
            val aktif = d.tahapSekarang
            if (!kelola || d.status == StatusSpk.SELESAI || aktif == null) return emptyList()
            val tertahan = d.status == StatusSpk.TERTAHAN
            val alasanTahap = ALASAN_TERTAHAN.takeIf { tertahan }
            val nama = aktif.nama.lowercase()
            val tahap = if (aktif.status == StatusTahap.BELUM) {
                TindakanSpk(KodeTindakanSpk.MULAI_TAHAP, "Mulai $nama", !tertahan, alasanTahap)
            } else {
                TindakanSpk(KodeTindakanSpk.SELESAIKAN_TAHAP, "Tandai $nama selesai", !tertahan, alasanTahap)
            }
            val klarifikasi = if (tertahan) {
                val boleh = peran == null || peran in PERAN_JAWAB
                TindakanSpk(
                    KodeTindakanSpk.JAWAB_KLARIFIKASI,
                    "Jawab dan lanjutkan",
                    boleh,
                    ALASAN_JAWAB.takeUnless {
                        boleh
                    }
                )
            } else {
                TindakanSpk(KodeTindakanSpk.MINTA_KLARIFIKASI, "Hentikan dan minta klarifikasi", true, null)
            }
            return listOf(
                tahap,
                TindakanSpk(KodeTindakanSpk.UNGGAH_FOTO, "Ambil foto progres", true, null),
                TindakanSpk(KodeTindakanSpk.CATAT_KENDALA, "Catat kendala", true, null),
                klarifikasi
            )
        }

        fun waktuSekarang(): String = OffsetDateTime.now(ZonaWib).truncatedTo(ChronoUnit.SECONDS).format(FORMAT_WAKTU)

        private fun <T> berhasil(hasil: HasilData<T>): T =
            (hasil as? HasilData.Berhasil)?.data ?: error("Data contoh SPK wajib berisi contoh berhasil.")
    }
}
