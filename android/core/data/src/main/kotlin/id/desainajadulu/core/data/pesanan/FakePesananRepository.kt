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
 * Repositori palsu dari data contoh kontrak pesanan (TASK-040 frontend). Perubahan (tindakan, catatan) disimpan di
 * memori selama aplikasi hidup agar alur bisa ditinjau Owner tanpa server.
 *
 * Yang ditiru dari server, **disederhanakan** (aturan sebenarnya di TASK-034):
 * - Peran tanpa hak lihat pembayaran ([PERAN_TANPA_UANG]) tidak menerima angka uang. Desainer hanya melihat pesanan
 *   contoh yang ia kerjakan; Kepala Produksi hanya pesanan yang punya pekerjaan Jalur Proyek.
 * - Tindakan hanya untuk Owner dan Admin; catatan boleh diubah Owner, Manager, dan Admin.
 * - Pesanan tanpa berkas detail contoh dirakit dari ringkasannya, dengan satu item dan riwayat satu langkah.
 * - Status pesanan gabungan = status pekerjaan yang paling awal di urutan PRD 5.2.
 *
 * [skenario] mengunci jawaban per endpoint untuk tes, misalnya `mapOf("tindakanPesanan" to "sudah-diubah")`.
 */
// Empat endpoint kontrak ditambah peniru mesin status; dipecah hanya akan menyebar keadaan bersama.
@Suppress("TooManyFunctions")
class FakePesananRepository(
    private val pembaca: PembacaContoh = PembacaContoh(),
    private val peran: String? = null,
    private val skenario: Map<String, String> = emptyMap(),
    private val hariIni: () -> LocalDate = { LocalDate.now(ZonaWib) },
    private val sekarang: () -> String = ::waktuSekarang
) : PesananRepository {
    private val kunci = Any()
    private val tanpaUang = peran in PERAN_TANPA_UANG
    private val bolehTindakan = peran == null || peran in PERAN_TINDAKAN
    private val bolehCatatan = peran == null || peran in PERAN_CATATAN

    private val sumberDaftar: ResponsDaftarPesanan by lazy {
        val nama = if (peran == "DESAINER") "desainer" else null
        berhasil(pembaca.jawab(MODUL, DAFTAR, nama, ResponsDaftarPesanan.serializer()))
    }
    private val ringkas: MutableMap<String, RingkasPesanan> by lazy {
        sumberDaftar.pesanan
            .filter { peran != "KEPALA_PRODUKSI" || it.pekerjaan.any { p -> p.jalur == JalurPesanan.PROYEK } }
            .associateByTo(LinkedHashMap()) { it.id }
    }
    private val detail: MutableMap<String, DetailPesanan> by lazy {
        listOf("berhasil", "menunggu-dp")
            .map { berhasil(pembaca.jawab(MODUL, DETAIL, it, ResponsPesanan.serializer())).pesanan }
            .associateByTo(mutableMapOf()) { it.id }
    }

    /** Respons tersimpan per kunci idempotensi: ketukan ganda mendapat jawaban yang sama tanpa diproses ulang. */
    private val jawabanKunci = mutableMapOf<String, HasilData<ResponsPesanan>>()

    override suspend fun daftar(kueri: KueriDaftarPesanan): HasilData<ResponsDaftarPesanan> {
        galatTerkunci(DAFTAR, ResponsDaftarPesanan.serializer())?.let { return it }
        val isi = synchronized(kunci) { ringkas.values.toList() }
            .filter { cocok(it, kueri) }
            .sortedByDescending { OffsetDateTime.parse(it.diubahPada).toInstant() }
            .map { if (tanpaUang) it.copy(pembayaran = null) else it }
        return HasilData.Berhasil(ResponsDaftarPesanan(isi, null, sumberDaftar.pilihanPenanggungJawab))
    }

    private fun cocok(p: RingkasPesanan, k: KueriDaftarPesanan): Boolean =
        (if (k.status == null) p.status !in STATUS_TUTUP else p.status == k.status) &&
            (k.jalur == null || p.jalur == k.jalur || p.pekerjaan.any { it.jalur == k.jalur }) &&
            (k.penanggungJawab == null || p.penanggungJawab?.id == k.penanggungJawab) &&
            cocokTenggat(p.tenggat?.let(LocalDate::parse), k.tenggat) &&
            (!k.terlambat || p.terlambat) &&
            cocokKata(p, k.cari?.trim().orEmpty())

    private fun cocokTenggat(tenggat: LocalDate?, saringan: String?): Boolean {
        val hari = hariIni()
        return when (saringan) {
            SaringanTenggat.HARI_INI -> tenggat == hari
            SaringanTenggat.TUJUH_HARI ->
                tenggat != null && !tenggat.isBefore(hari) && !tenggat.isAfter(hari.plusDays(JANGKA_TUJUH_HARI))
            else -> true
        }
    }

    private fun cocokKata(p: RingkasPesanan, kata: String): Boolean =
        kata.isEmpty() || listOf(p.nomor, p.judul, p.pelanggan.nama).any { it.contains(kata, ignoreCase = true) }

    override suspend fun detail(id: String): HasilData<ResponsPesanan> {
        galatTerkunci(DETAIL, ResponsPesanan.serializer())?.let { return it }
        val ada = synchronized(kunci) { cariDetail(id) }
        return if (ada == null) tidakDitemukan() else HasilData.Berhasil(ResponsPesanan(sesuaikanPeran(ada)))
    }

    override suspend fun tindakan(id: String, permintaan: PermintaanTindakanPesanan): HasilData<ResponsPesanan> {
        galatTerkunci(TINDAKAN, ResponsPesanan.serializer())?.let { return it }
        return synchronized(kunci) {
            jawabanKunci.getOrPut(permintaan.kunciIdempotensi) { jalankanTindakan(id, permintaan) }
        }
    }

    /** Dipanggil di dalam kunci [kunci]. */
    private fun jalankanTindakan(id: String, p: PermintaanTindakanPesanan): HasilData<ResponsPesanan> {
        val lama = cariDetail(id) ?: return tidakDitemukan()
        val t = lama.tindakan.firstOrNull { it.kode == p.kode && it.pekerjaanId == p.pekerjaanId }
        return when {
            !bolehTindakan -> galat(TINDAKAN, "akses-ditolak", DAFTAR)
            lama.versiData != p.versiData -> galat(TINDAKAN, "sudah-diubah")
            t == null -> galat(TINDAKAN, "tidak-sah")
            !t.boleh -> galat(TINDAKAN, "dp-belum")
            t.butuhAlasan && (p.alasan?.trim()?.length ?: 0) < PANJANG_ALASAN_MINIMAL ->
                HasilData.Galat(STATUS_VALIDASI, "VALIDASI_GAGAL", "Tulis alasan minimal 5 huruf.")
            else -> HasilData.Berhasil(ResponsPesanan(sesuaikanPeran(simpan(terapkan(lama, t, p.alasan)))))
        }
    }

    override suspend fun ubahCatatan(id: String, permintaan: PermintaanUbahCatatan): HasilData<ResponsPesanan> {
        galatTerkunci(UBAH_CATATAN, ResponsPesanan.serializer())?.let { return it }
        return synchronized(kunci) {
            jawabanKunci.getOrPut(permintaan.kunciIdempotensi) {
                val lama = cariDetail(id)
                when {
                    lama == null -> tidakDitemukan()
                    !bolehCatatan -> galat(TINDAKAN, "akses-ditolak", DAFTAR)
                    lama.versiData != permintaan.versiData -> galat(TINDAKAN, "sudah-diubah")
                    else -> {
                        val baru = lama.copy(
                            catatan = permintaan.catatan?.trim()?.ifEmpty { null },
                            versiData = lama.versiData + 1,
                            diubahPada = sekarang()
                        )
                        HasilData.Berhasil(ResponsPesanan(sesuaikanPeran(simpan(baru))))
                    }
                }
            }
        }
    }

    /** Dipanggil di dalam kunci [kunci]. */
    private fun cariDetail(id: String): DetailPesanan? = detail[id] ?: ringkas[id]?.let(::rakitDetail)

    /** Detail pesanan yang tidak punya berkas contoh sendiri, dirakit dari ringkasannya. */
    private fun rakitDetail(r: RingkasPesanan): DetailPesanan {
        val bayar = r.pembayaran ?: RingkasBayar(0, 0, false)
        val pekerjaan = r.pekerjaan.mapIndexed { i, k ->
            val item = ItemPekerjaan(
                "${r.id}-itm-${i + 1}",
                r.judul.removePrefix(AWALAN_DEMO),
                null,
                JUMLAH_RAKITAN,
                if (i == 0) bayar.totalRp else 0
            )
            Pekerjaan("${r.id}-${k.jalur.lowercase()}", k.jalur, k.status, r.penanggungJawab, listOf(item))
        }
        val terverifikasi = bayar.totalRp - bayar.sisaRp
        val rincian = RincianBayar(
            bayar.totalRp,
            biayaTambahanRp = 0,
            diskonRp = 0,
            terverifikasiRp = terverifikasi,
            menungguVerifikasiRp = 0,
            sisaRp = bayar.sisaRp,
            dpSyaratRp = if (bayar.dpTerverifikasi) terverifikasi else bayar.totalRp,
            dpTerverifikasi = bayar.dpTerverifikasi,
            riwayat = emptyList()
        )
        val tindakan = TINDAKAN_SAH.getValue(BATAL).takeIf { r.status in it }?.let {
            listOf(TindakanPesanan(BATAL, LABEL_BATAL, null, butuhAlasan = true, boleh = true, alasanTidakBoleh = null))
        }.orEmpty()
        return DetailPesanan(
            r.id, r.nomor, r.demo, 1, r.jalur, r.judul, "PENAWARAN", RujukanPenawaran("${r.id}-pnw", "PNW-DEMO", 1),
            r.pelanggan, r.status, r.tenggat, r.terlambat, r.penanggungJawab, pekerjaan,
            listOf(RiwayatStatus(r.status, null, r.diubahPada, null, null)), rincian, tindakan, null,
            bolehUbahCatatan = true, dibuatPada = r.diubahPada, diubahPada = r.diubahPada
        ).also { detail[it.id] = it }
    }

    /** Meniru penyaringan server menurut peran pelaku. */
    private fun sesuaikanPeran(p: DetailPesanan): DetailPesanan = p.copy(
        pembayaran = if (tanpaUang) null else p.pembayaran,
        pekerjaan = if (tanpaUang) {
            p.pekerjaan.map { k -> k.copy(item = k.item.map { it.copy(subtotalRp = null) }) }
        } else {
            p.pekerjaan
        },
        tindakan = if (bolehTindakan) p.tindakan else emptyList(),
        bolehUbahCatatan = p.bolehUbahCatatan && bolehCatatan
    )

    /** Meniru mesin status: memindahkan pekerjaan (atau semua pekerjaan) lalu menghitung ulang status pesanan. */
    private fun terapkan(lama: DetailPesanan, t: TindakanPesanan, alasan: String?): DetailPesanan {
        if (t.kode == BATAL) {
            val menunggu = t.copy(boleh = false, alasanTidakBoleh = "Pembatalan menunggu persetujuan Owner.")
            return lama.copy(
                tindakan = lama.tindakan.map { if (it == t) menunggu else it },
                versiData = lama.versiData + 1,
                diubahPada = sekarang()
            )
        }
        val tujuan = statusTujuan(t.kode, lama.pembayaran?.sisaRp ?: 0)
        val pekerjaan = lama.pekerjaan.map {
            if (t.pekerjaanId == null ||
                it.id == t.pekerjaanId
            ) {
                it.copy(status = tujuan)
            } else {
                it
            }
        }
        val status = pekerjaan.minBy { URUTAN_STATUS.indexOf(it.status) }.status
        val jalur = pekerjaan.firstOrNull { it.id == t.pekerjaanId }?.jalur
        val waktu = sekarang()
        val tindakan = lama.tindakan.filter { x ->
            val asal = if (x.pekerjaanId == null) status else pekerjaan.firstOrNull { it.id == x.pekerjaanId }?.status
            asal != null && asal in TINDAKAN_SAH.getValue(x.kode)
        }
        return lama.copy(
            pekerjaan = pekerjaan,
            status = status,
            riwayat = lama.riwayat + RiwayatStatus(tujuan, jalur, waktu, PELAKU_CONTOH, alasan?.trim()),
            tindakan = tindakan,
            versiData = lama.versiData + 1,
            diubahPada = waktu
        )
    }

    /** Dipanggil di dalam kunci [kunci]. Ringkasan daftar ikut diperbarui agar daftar sama dengan detail. */
    private fun simpan(p: DetailPesanan): DetailPesanan {
        detail[p.id] = p
        ringkas[p.id]?.let { r ->
            ringkas[p.id] = r.copy(
                status = p.status,
                pekerjaan = p.pekerjaan.map { StatusPekerjaanRingkas(it.jalur, it.status) },
                diubahPada = p.diubahPada
            )
        }
        return p
    }

    private fun <T> galatTerkunci(endpoint: String, serializer: KSerializer<T>): HasilData<T>? =
        skenario[endpoint]?.let { pembaca.jawab(MODUL, endpoint, it, serializer) }

    private fun tidakDitemukan(): HasilData<ResponsPesanan> =
        pembaca.jawab(MODUL, DETAIL, "tidak-ditemukan", ResponsPesanan.serializer())

    private fun galat(endpoint: String, nama: String, endpointContoh: String = endpoint): HasilData<ResponsPesanan> =
        pembaca.jawab(
            MODUL,
            if (nama ==
                "akses-ditolak"
            ) {
                endpointContoh
            } else {
                endpoint
            },
            nama,
            ResponsPesanan.serializer()
        )

    private companion object {
        const val MODUL = "pesanan"
        const val DAFTAR = "daftarPesanan"
        const val DETAIL = "detailPesanan"
        const val TINDAKAN = "tindakanPesanan"
        const val UBAH_CATATAN = "ubahCatatanPesanan"
        const val BATAL = "AJUKAN_PEMBATALAN"
        const val LABEL_BATAL = "Ajukan pembatalan ke Owner"
        const val AWALAN_DEMO = "[DEMO] "
        const val JUMLAH_RAKITAN = "1 pesanan"
        const val JANGKA_TUJUH_HARI = 7L
        const val PANJANG_ALASAN_MINIMAL = 5
        const val STATUS_VALIDASI = 400
        val PERAN_TANPA_UANG = setOf("DESAINER", "KEPALA_PRODUKSI", "PRODUKSI", "PERIKLANAN")
        val PERAN_TINDAKAN = setOf("OWNER", "ADMIN")
        val PERAN_CATATAN = setOf("OWNER", "MANAGER", "ADMIN")
        val PELAKU_CONTOH = OrangPesanan("pgn-demo-anda", "Anda (DEMO)")
        val URUTAN_STATUS = listOf(
            "INQUIRY", "PENAWARAN_TERKIRIM", "MENUNGGU_DP", "PROSES_DESAIN", "MENUNGGU_PERSETUJUAN_DESAIN", "PRODUKSI",
            "QC", "PERBAIKAN", "MENUNGGU_PELUNASAN", "SIAP_DISERAHKAN", "SELESAI", "DIBATALKAN"
        )
        val FORMAT_WAKTU: DateTimeFormatter = DateTimeFormatter.ISO_OFFSET_DATE_TIME

        fun waktuSekarang(): String = OffsetDateTime.now(ZonaWib).truncatedTo(ChronoUnit.SECONDS).format(FORMAT_WAKTU)

        fun statusTujuan(kode: String, sisaRp: Long): String = when (kode) {
            "MULAI_DESAIN", "MINTA_REVISI_DESAIN" -> "PROSES_DESAIN"
            "MULAI_PRODUKSI" -> "PRODUKSI"
            "KIRIM_DRAF_DESAIN" -> "MENUNGGU_PERSETUJUAN_DESAIN"
            "SELESAI_PRODUKSI", "SELESAI_PERBAIKAN" -> "QC"
            "PERLU_PERBAIKAN" -> "PERBAIKAN"
            "LULUS_QC" -> if (sisaRp == 0L) "SIAP_DISERAHKAN" else "MENUNGGU_PELUNASAN"
            "TUTUP_PESANAN" -> "SELESAI"
            else -> error("Tindakan $kode tidak dikenal repositori palsu.")
        }

        fun <T> berhasil(hasil: HasilData<T>): T =
            (hasil as? HasilData.Berhasil)?.data ?: error("Data contoh pesanan wajib berisi contoh berhasil.")
    }
}
