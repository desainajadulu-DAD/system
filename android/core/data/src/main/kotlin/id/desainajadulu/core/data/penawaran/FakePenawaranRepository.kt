package id.desainajadulu.core.data.penawaran

import id.desainajadulu.core.data.HasilData
import id.desainajadulu.core.data.contoh.PembacaContoh
import id.desainajadulu.core.data.pelanggan.ResponsDaftarPelanggan
import id.desainajadulu.core.umum.ZonaWib
import java.time.OffsetDateTime
import java.time.format.DateTimeFormatter
import java.time.temporal.ChronoUnit
import kotlinx.serialization.KSerializer

/**
 * Repositori palsu dari data contoh kontrak penawaran (TASK-039 frontend). Inquiry dan penawaran yang dibuat
 * disimpan di memori selama aplikasi hidup, agar alur inquiry → penawaran → kirim bisa ditinjau Owner tanpa server.
 *
 * Yang ditiru dari server, **disederhanakan**: setiap diskon dianggap di atas batas persetujuan sehingga masuk
 * antrean (batas sebenarnya dari pengaturan A5, hanya diperiksa server); harga manual tidak memicu persetujuan.
 * Penawaran tanpa diskon dengan masa berlaku bisa langsung dikirim.
 *
 * [skenario] mengunci jawaban per endpoint untuk tes, misalnya `mapOf("detailPenawaran" to "disetujui-internal")`.
 */
// Delapan endpoint kontrak ditambah pembantu penyusun respons; dipecah hanya akan menyebar keadaan bersama.
@Suppress("TooManyFunctions")
class FakePenawaranRepository(
    private val pembaca: PembacaContoh = PembacaContoh(),
    private val skenario: Map<String, String> = emptyMap(),
    private val sekarang: () -> String = ::waktuSekarang
) : PenawaranRepository {
    private val kunci = Any()
    private var nomorBaru = 0
    private val inquiry: MutableMap<String, Inquiry> by lazy {
        val contoh = berhasil(pembaca.jawab(MODUL, DETAIL_INQUIRY, null, ResponsInquiry.serializer())).inquiry
        mutableMapOf(contoh.id to contoh)
    }
    private val penawaran: MutableMap<String, Penawaran> by lazy {
        val contoh = berhasil(pembaca.jawab(MODUL, DETAIL, null, ResponsPenawaran.serializer())).penawaran
        mutableMapOf(contoh.id to contoh)
    }
    private val pelanggan by lazy {
        berhasil(pembaca.jawab("pelanggan", "daftarPelanggan", null, ResponsDaftarPelanggan.serializer())).pelanggan
            .associate { it.id to RingkasPelangganPenawaran(it.id, it.nama, it.namaUsaha) }
    }

    override suspend fun buatInquiry(permintaan: PermintaanBuatInquiry): HasilData<ResponsInquiry> {
        galatTerkunci(BUAT_INQUIRY, ResponsInquiry.serializer())?.let { return it }
        val p = pelanggan[permintaan.pelangganId]
        return if (p == null) {
            tidakDitemukan(DETAIL_INQUIRY, ResponsInquiry.serializer())
        } else {
            HasilData.Berhasil(ResponsInquiry(synchronized(kunci) { inquiryBaru(p, permintaan) }))
        }
    }

    /** Dipanggil di dalam kunci [kunci]. */
    private fun inquiryBaru(p: RingkasPelangganPenawaran, permintaan: PermintaanBuatInquiry): Inquiry {
        val urut = berikutnya()
        val id = "inq-baru-$urut"
        return Inquiry(
            id = id,
            nomor = "INQ-DEMO-${urut.toString().padStart(PANJANG_NOMOR, '0')}",
            status = "INQUIRY",
            pelanggan = p,
            kanal = permintaan.kanal,
            jalur = permintaan.jalur,
            kebutuhan = permintaan.kebutuhan.trim(),
            survei = permintaan.survei?.let {
                SurveiInquiry(it.alamat, it.tautanMaps, it.jadwal, it.catatan, status = "TERJADWAL", petugas = null)
            },
            tenggat = permintaan.tenggat,
            item = permintaan.item.mapIndexed { i, x ->
                ItemInquiry(
                    "$id-itm-${i + 1}", x.jalur, x.kodeProduk, x.idVarian, x.deskripsi.trim(), x.ukuran,
                    x.jumlah, x.satuan, x.catatan
                )
            },
            penawaranId = null,
            dibuatPada = sekarang(),
            versi = 1
        ).also { inquiry[id] = it }
    }

    override suspend fun detailInquiry(id: String): HasilData<ResponsInquiry> {
        galatTerkunci(DETAIL_INQUIRY, ResponsInquiry.serializer())?.let { return it }
        val ada = synchronized(kunci) { inquiry[id] }
        return ada?.let { HasilData.Berhasil(ResponsInquiry(it)) } ?: tidakDitemukan(
            DETAIL_INQUIRY,
            ResponsInquiry.serializer()
        )
    }

    override suspend fun buatPenawaran(permintaan: PermintaanBuatPenawaran): HasilData<ResponsPenawaran> {
        galatTerkunci(BUAT, ResponsPenawaran.serializer())?.let { return it }
        return synchronized(kunci) {
            val asal =
                inquiry[permintaan.inquiryId]
                    ?: return@synchronized tidakDitemukan(DETAIL, ResponsPenawaran.serializer())
            val urut = berikutnya()
            val waktu = sekarang()
            val baru = susun(
                id = "pnw-baru-$urut",
                nomor = "PNW-DEMO-${urut.toString().padStart(PANJANG_NOMOR, '0')}",
                versi = 1,
                versiData = 1,
                asal = asal,
                isi = permintaan.isi,
                dibuatPada = waktu,
                diubahPada = waktu
            )
            penawaran[baru.id] = baru
            inquiry[asal.id] = asal.copy(status = "DITAWARKAN", penawaranId = baru.id)
            HasilData.Berhasil(ResponsPenawaran(baru))
        }
    }

    override suspend fun detail(id: String): HasilData<ResponsPenawaran> {
        galatTerkunci(DETAIL, ResponsPenawaran.serializer())?.let { return it }
        val ada = synchronized(kunci) { penawaran[id] }
        return ada?.let { HasilData.Berhasil(ResponsPenawaran(it)) } ?: tidakDitemukan(
            DETAIL,
            ResponsPenawaran.serializer()
        )
    }

    override suspend fun ubah(id: String, permintaan: PermintaanUbahPenawaran): HasilData<ResponsPenawaran> {
        galatTerkunci(UBAH, ResponsPenawaran.serializer())?.let { return it }
        return synchronized(kunci) {
            val lama = penawaran[id]
            when {
                lama == null -> tidakDitemukan(DETAIL, ResponsPenawaran.serializer())
                !lama.bisaDiubah -> pembaca.jawab(MODUL, UBAH, "terkunci", ResponsPenawaran.serializer())
                lama.versiData != permintaan.versiData ->
                    pembaca.jawab(MODUL, UBAH, "sudah-diubah", ResponsPenawaran.serializer())
                else -> {
                    val asal = inquiry[lama.inquiry.id] ?: inquiryDari(lama)
                    val baru = susun(
                        lama.id, lama.nomor, lama.versi, lama.versiData + 1, asal, permintaan.isi,
                        lama.dibuatPada, sekarang(), lama.persetujuan, lama.diskon?.nominalRp
                    )
                    penawaran[id] = baru
                    HasilData.Berhasil(ResponsPenawaran(baru))
                }
            }
        }
    }

    override suspend fun kirim(id: String, permintaan: PermintaanTanpaIsi): HasilData<ResponsPenawaran> {
        galatTerkunci(KIRIM, ResponsPenawaran.serializer())?.let { return it }
        return synchronized(kunci) {
            val lama = penawaran[id]
            when {
                lama == null -> tidakDitemukan(DETAIL, ResponsPenawaran.serializer())
                // Mengirim ulang penawaran yang sudah terkirim mengembalikan tautan yang sama.
                lama.tautan != null -> HasilData.Berhasil(ResponsPenawaran(lama))
                !lama.bolehDikirim -> HasilData.Galat(
                    STATUS_KONFLIK,
                    "PERSETUJUAN_BELUM_DISETUJUI",
                    lama.alasanTidakBisaDikirim ?: "Penawaran belum bisa dikirim."
                )
                else -> {
                    val waktu = sekarang()
                    val baru = lama.copy(
                        status = StatusPenawaran.TERKIRIM,
                        versiData = lama.versiData + 1,
                        tautan = TautanPenawaran("$ALAMAT_TAUTAN${lama.id}", waktu),
                        bolehDikirim = false,
                        alasanTidakBisaDikirim = ALASAN_TERKIRIM,
                        diubahPada = waktu
                    )
                    penawaran[id] = baru
                    HasilData.Berhasil(ResponsPenawaran(baru))
                }
            }
        }
    }

    override suspend fun versiBaru(id: String, permintaan: PermintaanTanpaIsi): HasilData<ResponsPenawaran> {
        galatTerkunci(VERSI_BARU, ResponsPenawaran.serializer())?.let { return it }
        return synchronized(kunci) {
            val lama = penawaran[id] ?: return@synchronized tidakDitemukan(DETAIL, ResponsPenawaran.serializer())
            val asal = inquiry[lama.inquiry.id] ?: inquiryDari(lama)
            val waktu = sekarang()
            val baru = susun(
                "${lama.id}-v${lama.versi + 1}", lama.nomor, lama.versi + 1, 1, asal, isiDariPenawaran(lama),
                waktu, waktu, lama.persetujuan, lama.diskon?.nominalRp
            )
            penawaran[baru.id] = baru
            HasilData.Berhasil(ResponsPenawaran(baru))
        }
    }

    override suspend fun tautanBaru(id: String, permintaan: PermintaanTautanBaru): HasilData<ResponsPenawaran> {
        galatTerkunci(TAUTAN_BARU, ResponsPenawaran.serializer())?.let { return it }
        return synchronized(kunci) {
            val lama = penawaran[id]
            when {
                lama == null -> tidakDitemukan(DETAIL, ResponsPenawaran.serializer())
                lama.tautan == null -> HasilData.Galat(
                    STATUS_VALIDASI,
                    "VALIDASI_GAGAL",
                    "Kirim penawaran dulu sebelum membuat tautan pelanggan."
                )
                else -> {
                    val waktu = sekarang()
                    val baru = lama.copy(tautan = TautanPenawaran("$ALAMAT_TAUTAN${lama.id}-${berikutnya()}", waktu))
                    penawaran[id] = baru
                    HasilData.Berhasil(ResponsPenawaran(baru))
                }
            }
        }
    }

    /** Dipanggil di dalam kunci [kunci]. */
    private fun berikutnya(): Int {
        nomorBaru += 1
        return nomorBaru
    }

    /**
     * Menyusun penawaran seperti server. Persetujuan diskon lama dipertahankan bila nominal diskonnya sama;
     * diskon baru atau berubah diajukan ulang dan menunggu Manager memeriksa.
     */
    @Suppress("LongParameterList")
    private fun susun(
        id: String,
        nomor: String,
        versi: Int,
        versiData: Int,
        asal: Inquiry,
        isi: IsiPenawaran,
        dibuatPada: String,
        diubahPada: String,
        persetujuanLama: List<PersetujuanPenawaran> = emptyList(),
        diskonLamaRp: Long? = null
    ): Penawaran {
        val hitung = hitungPenawaran(isi)
        val diskon = isi.diskon?.let { DiskonPenawaran(it.jenis, it.nilaiBp, hitung.diskonRp, it.alasan.trim()) }
        val persetujuan = persetujuanDiskon(id, versiData, diskon, persetujuanLama, diskonLamaRp)
        val menunggu = persetujuan.firstOrNull { it.status == "MENUNGGU" }
        val alasan = alasanTidakBisaDikirim(persetujuan, isi)
        return Penawaran(
            id = id,
            // Sama dengan data contoh server: satu id penawaran untuk semua versi satu nomor.
            penawaranId = "pnw-$nomor",
            nomor = nomor,
            versi = versi,
            versiData = versiData,
            status = if (menunggu != null) StatusPenawaran.MENUNGGU_PERSETUJUAN_INTERNAL else StatusPenawaran.DRAF,
            inquiry = RujukanInquiry(asal.id, asal.nomor),
            pelanggan = asal.pelanggan,
            baris = isi.baris.mapIndexed { i, b ->
                BarisPenawaran(
                    "$id-brs-${i + 1}", b.itemInquiryId, b.jalur, b.kodeProduk, b.idVarian, b.deskripsi.trim(),
                    b.spesifikasi, b.ukuran, b.jumlah, b.satuan, b.hargaSatuanRp, subtotalBaris(b), b.sumberHarga
                )
            },
            biayaTambahan = isi.biayaTambahan,
            subtotalRp = hitung.subtotalRp,
            diskon = diskon,
            totalRp = hitung.totalRp,
            termin = isi.termin.mapIndexed { i, t ->
                TerminPenawaran(
                    i + 1,
                    t.nama,
                    t.persenBp,
                    hitung.terminRp.getOrElse(i) { 0L },
                    t.syarat,
                    t.wajibFotoBukti
                )
            },
            berlakuSampai = isi.berlakuSampai,
            ketentuan = isi.ketentuan,
            catatan = isi.catatan,
            persetujuan = persetujuan,
            tautan = null,
            bolehDikirim = alasan == null,
            alasanTidakBisaDikirim = alasan,
            dibuatPada = dibuatPada,
            diubahPada = diubahPada
        )
    }

    private fun persetujuanDiskon(
        id: String,
        versiData: Int,
        diskon: DiskonPenawaran?,
        persetujuanLama: List<PersetujuanPenawaran>,
        diskonLamaRp: Long?
    ): List<PersetujuanPenawaran> {
        val lamaDiskon = persetujuanLama.firstOrNull { it.jenis == JENIS_DISKON }
        return when {
            diskon == null -> emptyList()
            lamaDiskon != null && diskonLamaRp == diskon.nominalRp -> listOf(lamaDiskon)
            else -> listOf(
                PersetujuanPenawaran(
                    "apv-$id-$versiData",
                    "APV-DEMO-$versiData",
                    JENIS_DISKON,
                    "MENUNGGU",
                    "MANAGER",
                    null
                )
            )
        }
    }

    private fun alasanTidakBisaDikirim(persetujuan: List<PersetujuanPenawaran>, isi: IsiPenawaran): String? {
        val menunggu = persetujuan.firstOrNull { it.status == "MENUNGGU" }
        return when {
            menunggu != null -> "Diskon menunggu persetujuan ${namaPeran(menunggu.menungguPeran)} (${menunggu.nomor})."
            persetujuan.any { it.status == "DITOLAK" } -> "Diskon ditolak. Ubah atau hapus diskonnya dulu."
            isi.berlakuSampai == null -> "Isi masa berlaku penawaran dulu."
            else -> null
        }
    }

    private fun <T> galatTerkunci(endpoint: String, serializer: KSerializer<T>): HasilData<T>? =
        skenario[endpoint]?.let { pembaca.jawab(MODUL, endpoint, it, serializer) }

    private fun <T> tidakDitemukan(endpoint: String, serializer: KSerializer<T>): HasilData<T> =
        pembaca.jawab(MODUL, endpoint, "tidak-ditemukan", serializer)

    private companion object {
        const val MODUL = "penawaran"
        const val BUAT_INQUIRY = "buatInquiry"
        const val DETAIL_INQUIRY = "detailInquiry"
        const val BUAT = "buatPenawaran"
        const val DETAIL = "detailPenawaran"
        const val UBAH = "ubahPenawaran"
        const val KIRIM = "kirimPenawaran"
        const val VERSI_BARU = "versiBaruPenawaran"
        const val TAUTAN_BARU = "tautanBaruPenawaran"
        const val JENIS_DISKON = "DISKON"
        const val PANJANG_NOMOR = 4
        const val STATUS_KONFLIK = 409
        const val STATUS_VALIDASI = 400
        const val ALAMAT_TAUTAN = "https://desainajadulu.com/p/DEMO-"
        const val ALASAN_TERKIRIM = "Penawaran sudah terkirim. Buat versi baru untuk mengubahnya."
        val FORMAT_WAKTU: DateTimeFormatter = DateTimeFormatter.ISO_OFFSET_DATE_TIME

        fun waktuSekarang(): String = OffsetDateTime.now(ZonaWib).truncatedTo(ChronoUnit.SECONDS).format(FORMAT_WAKTU)

        fun namaPeran(peran: String?): String = if (peran == "OWNER") "Owner" else "Manager"

        fun <T> berhasil(hasil: HasilData<T>): T =
            (hasil as? HasilData.Berhasil)?.data ?: error("Data contoh penawaran wajib berisi contoh berhasil.")

        fun inquiryDari(p: Penawaran) = Inquiry(
            p.inquiry.id, p.inquiry.nomor, "DITAWARKAN", p.pelanggan, "LAINNYA",
            p.baris.map { it.jalur }.distinct(), "-", null, null, emptyList(), p.id, p.dibuatPada, 1
        )
    }
}
