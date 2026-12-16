package id.desainajadulu.core.data.absensi

import id.desainajadulu.core.data.HasilData
import id.desainajadulu.core.data.contoh.PembacaContoh
import id.desainajadulu.core.umum.ZonaWib
import java.time.LocalTime
import java.time.OffsetDateTime
import java.time.format.DateTimeFormatter
import java.time.temporal.ChronoUnit
import kotlinx.serialization.KSerializer

/**
 * Repositori palsu dari data contoh kontrak absensi (TASK-074 frontend). Keadaan disimpan di memori selama aplikasi
 * hidup agar alur bisa ditinjau Owner tanpa server.
 *
 * Yang ditiru dari server, **disederhanakan** (aturan sebenarnya di TASK-073):
 * - Pemberitahuan privasi wajib disetujui dulu (ABS-04); absen masuk dulu, lalu pulang, masing-masing sekali sehari.
 * - Jarak ke area kerja **tidak** dihitung di sini; skenario `mapOf("absen" to "di-luar-area")` meniru penolakan.
 * - Menit terlambat dihitung dari jam masuk pengaturan pada contoh (ABS-07).
 * - Kunci idempotensi yang sama mengembalikan jawaban yang sama.
 *
 * [skenario] mengunci jawaban per endpoint untuk tes, misalnya `mapOf("hariIniAbsensi" to "libur")`.
 */
class FakeAbsensiRepository(
    private val pembaca: PembacaContoh = PembacaContoh(),
    private val skenario: Map<String, String> = emptyMap(),
    private val sekarang: () -> OffsetDateTime = { OffsetDateTime.now(ZonaWib).truncatedTo(ChronoUnit.SECONDS) }
) : AbsensiRepository {
    private val kunci = Any()
    private var keadaan: HariIniAbsensi? = null
    private val jawabanKunci = mutableMapOf<String, HasilData<ResponsAbsensi>>()

    private fun awal(): HariIniAbsensi = keadaan ?: berhasil(
        pembaca.jawab(MODUL, HARI_INI, skenario[HARI_INI] ?: "belum-setuju", ResponsAbsensi.serializer())
    ).absensi.also { keadaan = it }

    override suspend fun hariIni(): HasilData<ResponsAbsensi> = terkunci(HARI_INI, ResponsAbsensi.serializer())
        ?: synchronized(kunci) { HasilData.Berhasil(ResponsAbsensi(awal())) }

    override suspend fun setujuiPrivasi(permintaan: PermintaanPrivasiAbsensi): HasilData<ResponsAbsensi> {
        terkunci(PRIVASI, ResponsAbsensi.serializer())?.let { return it }
        return synchronized(kunci) {
            jawabanKunci[permintaan.kunciIdempotensi]?.let { return@synchronized it }
            val lama = awal()
            val hasil = if (permintaan.versi != lama.privasi.versi) {
                validasi("Pemberitahuan sudah diperbarui. Baca versi terbaru.")
            } else {
                val privasi = lama.privasi.copy(disetujui = true, disetujuiPada = sekarang().format(FORMAT_WAKTU))
                simpan(susunTindakan(lama.copy(privasi = privasi)))
            }
            jawabanKunci[permintaan.kunciIdempotensi] = hasil
            hasil
        }
    }

    override suspend fun absen(permintaan: PermintaanAbsen): HasilData<ResponsAbsensi> {
        terkunci(ABSEN, ResponsAbsensi.serializer())?.let { return it }
        return synchronized(kunci) {
            jawabanKunci[permintaan.kunciIdempotensi]?.let { return@synchronized it }
            val hasil = periksa(awal(), permintaan) ?: simpan(susunTindakan(catat(awal(), permintaan)))
            jawabanKunci[permintaan.kunciIdempotensi] = hasil
            hasil
        }
    }

    override suspend fun riwayat(bulan: String?): HasilData<ResponsRiwayatAbsensi> {
        terkunci(RIWAYAT, ResponsRiwayatAbsensi.serializer())?.let { return it }
        val isi = berhasil(pembaca.jawab(MODUL, RIWAYAT, null, ResponsRiwayatAbsensi.serializer()))
        return when {
            bulan == null || bulan == isi.bulan -> HasilData.Berhasil(isi)
            BULAN.matches(bulan) -> HasilData.Berhasil(
                berhasil(
                    pembaca.jawab(MODUL, RIWAYAT, "kosong", ResponsRiwayatAbsensi.serializer())
                ).copy(bulan = bulan)
            )
            else -> validasi("Bulan berformat YYYY-MM.")
        }
    }

    private fun periksa(h: HariIniAbsensi, p: PermintaanAbsen): HasilData<ResponsAbsensi>? {
        val kode = if (p.jenis == JenisAbsen.MASUK) KodeTindakanAbsen.ABSEN_MASUK else KodeTindakanAbsen.ABSEN_PULANG
        return when {
            !h.privasi.disetujui -> pembaca.jawab(MODUL, ABSEN, "privasi-belum", ResponsAbsensi.serializer())
            p.jenis == JenisAbsen.MASUK && h.masuk != null || p.jenis == JenisAbsen.PULANG && h.pulang != null ->
                pembaca.jawab(MODUL, ABSEN, "sudah-tercatat", ResponsAbsensi.serializer())
            h.tindakan(kode)?.boleh != true ->
                HasilData.Galat(STATUS_KONFLIK, "TRANSISI_TIDAK_SAH", h.tindakan(kode)?.alasanTidakBoleh)
            p.lokasi.akurasiMeter > AKURASI_MAKS_METER -> validasi("Lokasi kurang akurat. Coba lagi di tempat terbuka.")
            p.swafotoJpeg.length !in PANJANG_MIN_SWAFOTO..PANJANG_MAKS_SWAFOTO -> validasi(
                "Swafoto tidak terbaca. Ambil ulang."
            )
            p.spkId != null &&
                h.spkProyek.none {
                    it.id == p.spkId
                } -> validasi("SPK proyek tidak ditugaskan untuk Anda hari ini.")
            else -> null
        }
    }

    private fun catat(h: HariIniAbsensi, p: PermintaanAbsen): HariIniAbsensi {
        val waktu = sekarang()
        val spk = h.spkProyek.firstOrNull { it.id == p.spkId }
        val kerja = h.lokasiKerja.firstOrNull()
        val lokasi = when {
            spk != null -> LokasiAbsen(JenisLokasiAbsen.PROYEK, "Proyek", spk.nomor)
            kerja != null -> LokasiAbsen(kerja.jenis, kerja.nama, null)
            else -> LokasiAbsen(JenisLokasiAbsen.TOKO, "Toko", null)
        }
        return if (p.jenis == JenisAbsen.MASUK) {
            val jamMasuk = h.jamKerja?.let { LocalTime.parse(it.masuk) } ?: LocalTime.MIDNIGHT
            val telat = ChronoUnit.MINUTES.between(jamMasuk, waktu.toLocalTime()).coerceAtLeast(0).toInt()
            h.copy(masuk = CatatanAbsen(waktu.format(FORMAT_WAKTU), lokasi, telat))
        } else {
            h.copy(pulang = CatatanAbsen(waktu.format(FORMAT_WAKTU), lokasi, null))
        }
    }

    private fun simpan(h: HariIniAbsensi): HasilData<ResponsAbsensi> {
        keadaan = h
        return HasilData.Berhasil(ResponsAbsensi(h))
    }

    private fun <T> terkunci(endpoint: String, serializer: KSerializer<T>): HasilData<T>? =
        skenario[endpoint]?.takeIf { endpoint != HARI_INI }?.let { pembaca.jawab(MODUL, endpoint, it, serializer) }

    companion object {
        private const val MODUL = "absensi"
        private const val HARI_INI = "hariIniAbsensi"
        private const val PRIVASI = "privasiAbsensi"
        private const val ABSEN = "absen"
        private const val RIWAYAT = "riwayatAbsensi"
        private const val STATUS_VALIDASI = 400
        private const val STATUS_KONFLIK = 409
        private const val PANJANG_MIN_SWAFOTO = 100
        private val BULAN = Regex("^[0-9]{4}-(0[1-9]|1[0-2])$")
        private val FORMAT_WAKTU: DateTimeFormatter = DateTimeFormatter.ISO_OFFSET_DATE_TIME

        private const val ALASAN_PRIVASI = "Setujui pemberitahuan data absensi dulu."
        private const val ALASAN_LIBUR = "Hari ini libur."
        private const val ALASAN_SUDAH_MASUK = "Anda sudah absen masuk hari ini."
        private const val ALASAN_BELUM_MASUK = "Absen masuk dulu."
        private const val ALASAN_SUDAH_PULANG = "Anda sudah absen pulang hari ini."

        /** Tindakan disusun ulang dari keadaan, sama dengan aturan server. */
        fun susunTindakan(h: HariIniAbsensi): HariIniAbsensi {
            val alasanMasuk = when {
                !h.privasi.disetujui -> ALASAN_PRIVASI
                h.libur -> ALASAN_LIBUR
                h.masuk != null -> ALASAN_SUDAH_MASUK
                else -> null
            }
            val alasanPulang = when {
                !h.privasi.disetujui -> ALASAN_PRIVASI
                h.libur -> ALASAN_LIBUR
                h.masuk == null -> ALASAN_BELUM_MASUK
                h.pulang != null -> ALASAN_SUDAH_PULANG
                else -> null
            }
            return h.copy(
                tindakan = listOf(
                    TindakanAbsen(KodeTindakanAbsen.ABSEN_MASUK, "Absen masuk", alasanMasuk == null, alasanMasuk),
                    TindakanAbsen(KodeTindakanAbsen.ABSEN_PULANG, "Absen pulang", alasanPulang == null, alasanPulang)
                )
            )
        }

        private fun <T> validasi(pesan: String): HasilData<T> =
            HasilData.Galat(STATUS_VALIDASI, "VALIDASI_GAGAL", pesan)

        private fun <T> berhasil(hasil: HasilData<T>): T =
            (hasil as? HasilData.Berhasil)?.data ?: error("Data contoh absensi wajib berisi contoh berhasil.")
    }
}
