package id.desainajadulu.core.data.serahterima

import id.desainajadulu.core.data.HasilData
import id.desainajadulu.core.data.contoh.PembacaContoh
import id.desainajadulu.core.umum.ZonaWib
import java.time.OffsetDateTime
import java.time.format.DateTimeFormatter
import java.time.temporal.ChronoUnit
import java.util.UUID
import kotlinx.serialization.KSerializer

/**
 * Repositori palsu dari data contoh kontrak serah terima (TASK-057 frontend). Perubahan disimpan di memori selama
 * aplikasi hidup agar alur bisa ditinjau Owner tanpa server.
 *
 * Yang ditiru dari server, **disederhanakan** (aturan sebenarnya di TASK-054):
 * - Hak: Owner, Admin, dan Kepala produksi menyerahkan; Manager hanya melihat; peran lain ditolak. Kepala produksi
 *   (Heru) hanya Jalur Proyek; Owner, Admin, dan Manager melihat keduanya (SRT-05).
 * - **Terkunci selama belum lunas** tanpa tempo disetujui Owner (SRT-01); server mengirim status, bukan nominal.
 * - Ekspedisi wajib nomor resi, instalasi hanya Jalur Proyek dan wajib foto sesudah, tanda tangan wajib, jumlah boleh
 *   sebagian per item (SRT-02 sampai SRT-04).
 * - Penguncian optimis `versiData`, kunci idempotensi, dan foto yang sama tidak berlipat.
 *
 * [skenario] mengunci jawaban per endpoint untuk tes, misalnya `mapOf("serahkan" to "sudah-diubah")`.
 */
class FakeSerahTerimaRepository(
    private val pembaca: PembacaContoh = PembacaContoh(),
    private val peran: String? = null,
    private val skenario: Map<String, String> = emptyMap(),
    private val sekarang: () -> String = ::waktuSekarang,
    private val buatId: () -> String = { UUID.randomUUID().toString().take(PANJANG_ID) }
) : SerahTerimaRepository {
    private val kunci = Any()
    private val pelaku: OrangSerahTerima = PELAKU[peran] ?: AYURA
    private val bolehKelola = peran == null || peran in PERAN_KELOLA
    private val bolehLihat = bolehKelola || peran == "MANAGER"
    private val jalurTerlihat = if (peran ==
        "KEPALA_PRODUKSI"
    ) {
        setOf(JALUR_PROYEK)
    } else {
        setOf(JALUR_CETAK, JALUR_PROYEK)
    }

    private val data: MutableMap<String, DetailSerahTerima> by lazy {
        CONTOH_DETAIL
            .map { berhasil(pembaca.jawab(MODUL, DETAIL, it, ResponsSerahTerima.serializer())).serahTerima }
            .associateByTo(LinkedHashMap()) { it.id }
    }
    private val jawabanKunci = mutableMapOf<String, HasilData<ResponsSerahTerima>>()
    private val sidikFoto = mutableMapOf<String, MutableSet<String>>()

    override suspend fun antrean(kursor: String?): HasilData<ResponsAntreanSerahTerima> =
        terkunci(ANTREAN, ResponsAntreanSerahTerima.serializer())
            ?: if (!bolehLihat) {
                pembaca.jawab(MODUL, ANTREAN, "akses-ditolak", ResponsAntreanSerahTerima.serializer())
            } else {
                val isi = synchronized(kunci) { data.values.toList() }
                    .filter { it.jalur in jalurTerlihat && it.status != StatusSerahTerima.SELESAI }
                    .sortedBy { it.jadwalInstalasi?.take(PANJANG_TANGGAL) ?: it.tenggat ?: TANPA_TENGGAT }
                    .map { ringkas(it) }
                HasilData.Berhasil(ResponsAntreanSerahTerima(isi, null))
            }

    override suspend fun detail(id: String): HasilData<ResponsSerahTerima> {
        val ada = synchronized(kunci) { data[id] }
        return terkunci(DETAIL, ResponsSerahTerima.serializer())
            ?: when {
                !bolehLihat -> galatAkses()
                ada == null || ada.jalur !in jalurTerlihat ->
                    pembaca.jawab(MODUL, DETAIL, "tidak-ditemukan", ResponsSerahTerima.serializer())
                else -> HasilData.Berhasil(ResponsSerahTerima(sesuaikan(ada)))
            }
    }

    override suspend fun unggahFoto(
        id: String,
        jenis: String,
        isi: ByteArray,
        tipe: String
    ): HasilData<ResponsSerahTerima> {
        terkunci(FOTO, ResponsSerahTerima.serializer())?.let { return it }
        return synchronized(kunci) {
            val lama = data[id] ?: return@synchronized galatTidakDitemukan()
            val sidik = "$jenis-${isi.size}-${isi.contentHashCode()}"
            when {
                !bolehKelola -> galatAkses()
                lama.status == StatusSerahTerima.SELESAI -> galatTransisi("Serah terima sudah selesai.")
                jenis != JenisFotoSerahTerima.BARANG && lama.jalur != JALUR_PROYEK ->
                    validasi("Foto sebelum dan sesudah hanya untuk instalasi Jalur Proyek.")
                tipe !in TIPE_FOTO_SERAH_TERIMA ->
                    HasilData.Galat(STATUS_TIPE, "BERKAS_TIDAK_DIDUKUNG", "Foto harus JPG, PNG, atau WebP.")
                isi.size > BATAS_UKURAN_BYTE -> pembaca.jawab(
                    MODUL,
                    FOTO,
                    "terlalu-besar",
                    ResponsSerahTerima.serializer()
                )
                sidik in sidikFoto[id].orEmpty() -> HasilData.Berhasil(ResponsSerahTerima(sesuaikan(lama)))
                else -> {
                    sidikFoto.getOrPut(id) { mutableSetOf() } += sidik
                    val fid = "fst-$id-${buatId()}"
                    val url = "/api/v1/serah-terima/$id/foto/$fid"
                    val foto = FotoSerahTerima(fid, jenis, tipe, isi.size.toLong(), url, null, pelaku, sekarang())
                    simpan(lama.copy(foto = listOf(foto) + lama.foto))
                }
            }
        }
    }

    override suspend fun serahkan(id: String, permintaan: PermintaanSerahkan): HasilData<ResponsSerahTerima> {
        terkunci(SERAHKAN, ResponsSerahTerima.serializer())?.let { return it }
        return synchronized(kunci) {
            jawabanKunci[permintaan.kunciIdempotensi]?.let { return@synchronized it }
            val lama = data[id] ?: return@synchronized galatTidakDitemukan()
            val hasil = periksa(lama, permintaan) ?: periksaIsi(lama, permintaan) ?: simpan(terapkan(lama, permintaan))
            if (hasil is HasilData.Berhasil) jawabanKunci[permintaan.kunciIdempotensi] = hasil
            hasil
        }
    }

    /** Hak, penguncian optimis, dan kunci saldo; `null` bila lolos. */
    private fun periksa(s: DetailSerahTerima, p: PermintaanSerahkan): HasilData<ResponsSerahTerima>? = when {
        !bolehKelola -> galatAkses()
        p.versiData != s.versiData -> pembaca.jawab(MODUL, SERAHKAN, "sudah-diubah", ResponsSerahTerima.serializer())
        s.status == StatusSerahTerima.SELESAI -> galatTransisi("Semua item pesanan sudah diserahkan.")
        s.terkunci -> pembaca.jawab(MODUL, SERAHKAN, "terkunci", ResponsSerahTerima.serializer())
        p.cara !in s.caraTersedia -> validasi("Cara serah terima ini tidak tersedia untuk jalur pesanan.")
        else -> null
    }

    /** Isian penerimaan: resi, kurir, kondisi, penerima, dan tanda tangan; `null` bila lolos. */
    private fun periksaIsi(s: DetailSerahTerima, p: PermintaanSerahkan): HasilData<ResponsSerahTerima>? {
        val ekspedisi = p.cara == CaraSerahTerima.EKSPEDISI
        val resiPendek = ekspedisi && p.nomorResi.orEmpty().trim().length < PANJANG_MIN_RESI
        val catatanPendek = p.catatanKondisi != null && p.catatanKondisi.trim().length < PANJANG_MIN_CATATAN_KONDISI
        return when {
            ekspedisi != (p.nomorResi != null) || resiPendek -> validasi("Nomor resi wajib untuk ekspedisi.")
            !ekspedisi && p.kurir != null -> validasi("Kurir hanya untuk ekspedisi.")
            (p.kondisi == KondisiBarang.ADA_CATATAN) != (p.catatanKondisi != null) || catatanPendek ->
                validasi("Tulis catatan kondisi minimal $PANJANG_MIN_CATATAN_KONDISI huruf.")
            p.namaPenerima.trim().length < PANJANG_MIN_NAMA_PENERIMA -> validasi("Tulis nama penerima.")
            p.tandaTanganPng.isBlank() || p.tandaTanganPng.length > PANJANG_MAKS_TANDA_TANGAN ->
                validasi("Minta pelanggan menandatangani di layar.")
            else -> periksaBarang(s, p)
        }
    }

    /** Jumlah per item dan foto penyerahan; `null` bila lolos. */
    private fun periksaBarang(s: DetailSerahTerima, p: PermintaanSerahkan): HasilData<ResponsSerahTerima>? {
        val sisa = s.item.associate { it.id to it.sisa }
        val fotoBaru = s.fotoBaru.associateBy { it.id }
        val jumlahGanda = p.jumlah.map { it.itemId }.toSet().size != p.jumlah.size
        return when {
            p.jumlah.isEmpty() || jumlahGanda || p.jumlah.any { it.jumlah < 1 || it.jumlah > (sisa[it.itemId] ?: 0) } ->
                validasi("Jumlah diserahkan harus 1 sampai sisa item.")
            p.fotoId.any { it !in fotoBaru } -> validasi("Foto tidak dikenal atau sudah dipakai.")
            p.cara == CaraSerahTerima.INSTALASI &&
                p.fotoId.none { fotoBaru[it]?.jenis == JenisFotoSerahTerima.SESUDAH } ->
                validasi("Instalasi wajib disertai foto sesudah.")
            else -> null
        }
    }

    private fun terapkan(s: DetailSerahTerima, p: PermintaanSerahkan): DetailSerahTerima {
        val pid = "pny-${s.id}-${buatId()}"
        val tambah = p.jumlah.associate { it.itemId to it.jumlah }
        val item = s.item.map { it.copy(jumlahDiserahkan = it.jumlahDiserahkan + (tambah[it.id] ?: 0)) }
        val status = when {
            item.all { it.sisa == 0 } -> StatusSerahTerima.SELESAI
            else -> StatusSerahTerima.SEBAGIAN
        }
        val penyerahan = Penyerahan(
            id = pid,
            cara = p.cara,
            nomorResi = p.nomorResi?.trim(),
            kurir = p.kurir?.trim(),
            jumlah = p.jumlah,
            kondisi = p.kondisi,
            catatanKondisi = p.catatanKondisi?.trim(),
            namaPenerima = p.namaPenerima.trim(),
            tandaTanganUrl = "/api/v1/serah-terima/${s.id}/tanda-tangan/$pid",
            // Garansi instalasi mulai hari serah terima; lamanya mengikuti produk di server.
            garansiMulai = sekarang().take(PANJANG_TANGGAL).takeIf { p.cara == CaraSerahTerima.INSTALASI },
            oleh = pelaku,
            pada = sekarang()
        )
        val foto = s.foto.map { if (it.id in p.fotoId) it.copy(penyerahanId = pid) else it }
        return s.copy(item = item, status = status, foto = foto, penyerahan = listOf(penyerahan) + s.penyerahan)
    }

    /** Dipanggil di dalam kunci; menaikkan `versiData` seperti server. */
    private fun simpan(baru: DetailSerahTerima): HasilData<ResponsSerahTerima> {
        val tersimpan = baru.copy(versiData = baru.versiData + 1, diubahPada = sekarang())
        data[tersimpan.id] = tersimpan
        return HasilData.Berhasil(ResponsSerahTerima(sesuaikan(tersimpan)))
    }

    private fun sesuaikan(s: DetailSerahTerima): DetailSerahTerima = s.copy(tindakan = hitungTindakan(s, peran))

    private fun <T> terkunci(endpoint: String, serializer: KSerializer<T>): HasilData<T>? =
        skenario[endpoint]?.let { pembaca.jawab(MODUL, endpoint, it, serializer) }

    companion object {
        /** Pembentuk galat dan ringkasan tanpa keadaan instans, dipakai semua tindakan. */
        private fun <T> galatTidakDitemukan(): HasilData<T> =
            HasilData.Galat(STATUS_TIDAK_DITEMUKAN, "TIDAK_DITEMUKAN", "Serah terima tidak ditemukan.")

        private fun <T> galatAkses(): HasilData<T> =
            HasilData.Galat(STATUS_DILARANG, "AKSES_DITOLAK", "Peran Anda tidak boleh menyerahkan pesanan.")

        private fun <T> galatTransisi(pesan: String): HasilData<T> =
            HasilData.Galat(STATUS_KONFLIK, "TRANSISI_TIDAK_SAH", pesan)

        private fun <T> validasi(pesan: String): HasilData<T> =
            HasilData.Galat(STATUS_VALIDASI, "VALIDASI_GAGAL", pesan)

        private fun ringkas(s: DetailSerahTerima) = RingkasSerahTerima(
            s.id, s.demo, s.pesanan, s.jalur, s.status, s.terkunci, s.jadwalInstalasi, s.penanggungJawab, s.tenggat,
            s.diubahPada
        )

        private const val MODUL = "serah-terima"
        private const val ANTREAN = "antreanSerahTerima"
        private const val DETAIL = "detailSerahTerima"
        private const val FOTO = "fotoSerahTerima"
        private const val SERAHKAN = "serahkan"
        private const val PANJANG_ID = 8
        private const val PANJANG_TANGGAL = 10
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

        /** Alasan kunci, sama dengan pesan galat `SERAH_TERIMA_TERKUNCI`. */
        const val ALASAN_TERKUNCI =
            "Saldo pesanan belum lunas. Serah terima terkunci sampai lunas atau tempo disetujui Owner."

        private val CONTOH_DETAIL = listOf("berhasil", "terkunci", "tempo", "instalasi")
        private val PERAN_KELOLA = setOf("OWNER", "ADMIN", "KEPALA_PRODUKSI")
        private val AYURA = OrangSerahTerima("pgn-demo-ayura", "Ayura")
        private val PELAKU = mapOf(
            "OWNER" to OrangSerahTerima("pgn-demo-surya", "Surya (DEMO)"),
            "ADMIN" to AYURA,
            "KEPALA_PRODUKSI" to OrangSerahTerima("pgn-demo-heru", "Heru"),
            "MANAGER" to OrangSerahTerima("pgn-demo-manager", "Manager (DEMO)")
        )
        private val FORMAT_WAKTU: DateTimeFormatter = DateTimeFormatter.ISO_OFFSET_DATE_TIME

        /** Aturan tindakan yang sama dengan data contoh kontrak; [peran] `null` berarti semua hak (mode tes). */
        fun hitungTindakan(s: DetailSerahTerima, peran: String?): List<TindakanSerahTerima> {
            val kelola = peran == null || peran in PERAN_KELOLA
            if (!kelola || s.status == StatusSerahTerima.SELESAI) return emptyList()
            val label = if (s.jalur == JALUR_PROYEK) "Simpan serah terima" else "Serahkan ke pelanggan"
            return listOf(
                TindakanSerahTerima(KodeTindakanSerahTerima.UNGGAH_FOTO, "Ambil foto", true, null),
                TindakanSerahTerima(
                    KodeTindakanSerahTerima.SERAHKAN,
                    label,
                    !s.terkunci,
                    ALASAN_TERKUNCI.takeIf { s.terkunci }
                )
            )
        }

        fun waktuSekarang(): String = OffsetDateTime.now(ZonaWib).truncatedTo(ChronoUnit.SECONDS).format(FORMAT_WAKTU)

        private fun <T> berhasil(hasil: HasilData<T>): T =
            (hasil as? HasilData.Berhasil)?.data ?: error("Data contoh serah terima wajib berisi contoh berhasil.")
    }
}
