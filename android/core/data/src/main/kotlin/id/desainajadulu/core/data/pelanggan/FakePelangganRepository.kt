package id.desainajadulu.core.data.pelanggan

import id.desainajadulu.core.data.HasilData
import id.desainajadulu.core.data.contoh.PembacaContoh
import id.desainajadulu.core.umum.HasilTitikMaps
import id.desainajadulu.core.umum.ZonaWib
import id.desainajadulu.core.umum.bacaTitikMaps
import id.desainajadulu.core.umum.bakukanNomor
import id.desainajadulu.core.umum.bersihkanNomor
import java.time.OffsetDateTime
import java.time.format.DateTimeFormatter
import java.time.temporal.ChronoUnit
import kotlinx.serialization.KSerializer

/**
 * Repositori palsu dari data contoh kontrak pelanggan. Berbeda dari repositori palsu lain, perubahan
 * disimpan di memori selama aplikasi hidup, agar alur tambah → detail → ubah bisa ditinjau Owner
 * tanpa server. Aturan yang ditiru dari server: nomor WhatsApp unik (PLG-02), titik dari tautan Maps,
 * pencarian nomor minimal 4 angka.
 *
 * [skenario] mengunci jawaban galat per endpoint untuk tes dan tinjauan, misalnya
 * `mapOf("daftarPelanggan" to "akses-ditolak")`.
 */
class FakePelangganRepository(
    private val pembaca: PembacaContoh = PembacaContoh(),
    private val skenario: Map<String, String> = emptyMap(),
    private val sekarang: () -> String = { waktuSekarang() }
) : PelangganRepository {
    private val kunci = Any()
    private var nomorBaru = 0
    private val data: MutableList<DetailPelanggan> by lazy { awal().toMutableList() }

    override suspend fun daftar(cari: String?, jenis: String?): HasilData<ResponsDaftarPelanggan> {
        galatTerkunci(DAFTAR, ResponsDaftarPelanggan.serializer())?.let { return it }
        val kata = cari?.trim().orEmpty()
        val hasil = synchronized(kunci) {
            data.filter { (jenis == null || it.jenis == jenis) && cocok(it, kata) }.map(::ringkas)
        }
        return HasilData.Berhasil(ResponsDaftarPelanggan(hasil))
    }

    override suspend fun cekWhatsapp(nomor: String): HasilData<ResponsCekWhatsapp> {
        val baku = bakukanNomor(nomor)
        val terdaftar = synchronized(kunci) { data.firstOrNull { it.whatsapp == baku } }
        return HasilData.Berhasil(ResponsCekWhatsapp(terdaftar?.let { PelangganTerdaftar(it.id, it.nama) }))
    }

    override suspend fun detail(id: String): HasilData<ResponsDetailPelanggan> {
        galatTerkunci(DETAIL, ResponsDetailPelanggan.serializer())?.let { return it }
        val ketemu = synchronized(kunci) { data.firstOrNull { it.id == id } }
        return ketemu?.let { HasilData.Berhasil(ResponsDetailPelanggan(it)) } ?: tidakDitemukan()
    }

    override suspend fun buat(permintaan: PermintaanBuatPelanggan): HasilData<ResponsDetailPelanggan> {
        val terkunci = galatTerkunci(BUAT, ResponsDetailPelanggan.serializer())
        val whatsapp = bakukanNomor(permintaan.whatsapp)
        return when {
            terkunci != null -> terkunci
            whatsapp == null -> nomorTidakSah()
            else -> synchronized(kunci) { simpanBaru(permintaan, whatsapp) }
        }
    }

    override suspend fun ubah(id: String, permintaan: PermintaanUbahPelanggan): HasilData<ResponsDetailPelanggan> {
        val terkunci = galatTerkunci(UBAH, ResponsDetailPelanggan.serializer())
        val whatsapp = bakukanNomor(permintaan.whatsapp)
        return when {
            terkunci != null -> terkunci
            whatsapp == null -> nomorTidakSah()
            else -> synchronized(kunci) { simpanUbahan(id, permintaan, whatsapp) }
        }
    }

    /** Dipanggil di dalam kunci [kunci]. */
    private fun simpanBaru(permintaan: PermintaanBuatPelanggan, whatsapp: String): HasilData<ResponsDetailPelanggan> {
        if (data.any { it.whatsapp == whatsapp }) return nomorTerdaftar()
        nomorBaru += 1
        val id = "plg-baru-$nomorBaru"
        val waktu = sekarang()
        val baru = DetailPelanggan(
            id = id,
            nama = permintaan.nama.trim(),
            namaUsaha = permintaan.namaUsaha?.trim()?.ifEmpty { null },
            whatsapp = whatsapp,
            jenis = permintaan.jenis,
            sumber = permintaan.sumber,
            jumlahPesanan = 0,
            saldoRp = 0,
            terakhirTransaksi = null,
            dibuat = waktu,
            diubah = waktu,
            alamat = alamatDari(id, permintaan.alamat),
            izin = izinBaru(permintaan.izin, null, waktu),
            riwayat = emptyList()
        )
        data.add(0, baru)
        return HasilData.Berhasil(ResponsDetailPelanggan(baru))
    }

    /** Dipanggil di dalam kunci [kunci]. */
    private fun simpanUbahan(
        id: String,
        permintaan: PermintaanUbahPelanggan,
        whatsapp: String
    ): HasilData<ResponsDetailPelanggan> {
        val indeks = data.indexOfFirst { it.id == id }
        return when {
            indeks < 0 -> tidakDitemukan()
            data.any { it.id != id && it.whatsapp == whatsapp } -> nomorTerdaftar()
            else -> {
                val lama = data[indeks]
                val waktu = sekarang()
                val baru = lama.copy(
                    nama = permintaan.nama.trim(),
                    namaUsaha = permintaan.namaUsaha?.trim()?.ifEmpty { null },
                    whatsapp = whatsapp,
                    jenis = permintaan.jenis,
                    sumber = permintaan.sumber,
                    diubah = waktu,
                    alamat = alamatDari(id, permintaan.alamat),
                    izin = izinBaru(permintaan.izin, lama.izin, waktu)
                )
                data[indeks] = baru
                HasilData.Berhasil(ResponsDetailPelanggan(baru))
            }
        }
    }

    private fun awal(): List<DetailPelanggan> {
        val daftar = (pembaca.jawab(MODUL, DAFTAR, null, ResponsDaftarPelanggan.serializer()) as HasilData.Berhasil)
            .data.pelanggan
        val contohDetail = (
            pembaca.jawab(
                MODUL,
                DETAIL,
                null,
                ResponsDetailPelanggan.serializer()
            ) as HasilData.Berhasil
            )
            .data.pelanggan
        return daftar.map { r -> if (r.id == contohDetail.id) contohDetail else detailDari(r) }
    }

    private fun <T> galatTerkunci(endpoint: String, serializer: KSerializer<T>): HasilData<T>? =
        skenario[endpoint]?.let { pembaca.jawab(MODUL, endpoint, it, serializer) }

    private fun tidakDitemukan(): HasilData<ResponsDetailPelanggan> =
        pembaca.jawab(MODUL, DETAIL, "tidak-ditemukan", ResponsDetailPelanggan.serializer())

    private fun nomorTerdaftar(): HasilData<ResponsDetailPelanggan> =
        pembaca.jawab(MODUL, BUAT, "nomor-terdaftar", ResponsDetailPelanggan.serializer())

    private companion object {
        const val MODUL = "pelanggan"
        const val DAFTAR = "daftarPelanggan"
        const val DETAIL = "detailPelanggan"
        const val BUAT = "buatPelanggan"
        const val UBAH = "ubahPelanggan"
        const val MIN_ANGKA_CARI_NOMOR = 4
        const val SUMBER_IZIN_STAF = "STAF"
        val FORMAT_WAKTU: DateTimeFormatter = DateTimeFormatter.ISO_OFFSET_DATE_TIME

        fun waktuSekarang(): String = OffsetDateTime.now(ZonaWib).truncatedTo(ChronoUnit.SECONDS).format(FORMAT_WAKTU)

        /** Nama atau nama usaha memuat kata; atau nomor memuat angka yang diketik (minimal 4 angka). */
        fun cocok(p: DetailPelanggan, kata: String): Boolean {
            if (kata.isEmpty()) return true
            val teks = listOfNotNull(p.nama, p.namaUsaha).any { it.contains(kata, ignoreCase = true) }
            val angka = bersihkanNomor(kata)
            val nomor = angka.length >= MIN_ANGKA_CARI_NOMOR &&
                angka.all(Char::isDigit) &&
                (p.whatsapp.contains(angka) || (angka.startsWith("0") && p.whatsapp.contains("62${angka.drop(1)}")))
            return teks || nomor
        }

        fun ringkas(p: DetailPelanggan) = RingkasanPelanggan(
            p.id, p.nama, p.namaUsaha, p.whatsapp, p.jenis, p.sumber, p.jumlahPesanan, p.saldoRp, p.terakhirTransaksi
        )

        fun detailDari(r: RingkasanPelanggan): DetailPelanggan {
            val waktu = r.terakhirTransaksi ?: "2026-12-01T09:00:00+07:00"
            return DetailPelanggan(
                r.id, r.nama, r.namaUsaha, r.whatsapp, r.jenis, r.sumber, r.jumlahPesanan, r.saldoRp,
                r.terakhirTransaksi, waktu, waktu, emptyList(),
                IzinPelanggan(StatusIzin(false, null, null), StatusIzin(false, null, null)), emptyList()
            )
        }

        fun alamatDari(idPelanggan: String, isian: List<IsianAlamat>) = isian.mapIndexed { i, a ->
            val tautan = a.tautanMaps?.trim()?.ifEmpty { null }
            val titik = tautan?.let { bacaTitikMaps(it) as? HasilTitikMaps.Ada }?.titik
            AlamatPelanggan(
                "$idPelanggan-alm-${i + 1}",
                a.label,
                a.alamat.trim(),
                tautan,
                titik?.let {
                    TitikLokasi(it.lintang, it.bujur)
                }
            )
        }

        /** Izin hanya mencatat waktu dan sumber bila nilainya berubah, sama dengan server (N34). */
        fun izinBaru(isian: IsianIzin, lama: IzinPelanggan?, waktu: String): IzinPelanggan {
            fun satu(aktif: Boolean, sebelum: StatusIzin?): StatusIzin = when {
                sebelum != null && sebelum.aktif == aktif -> sebelum
                sebelum == null && !aktif -> StatusIzin(false, null, null)
                else -> StatusIzin(aktif, waktu, SUMBER_IZIN_STAF)
            }
            return IzinPelanggan(
                satu(isian.promosiWhatsapp, lama?.promosiWhatsapp),
                satu(isian.portofolio, lama?.portofolio)
            )
        }
    }
}

private const val STATUS_TIDAK_VALID = 400

// Layar sudah menolak nomor tidak sah; galat ini hanya jaring pengaman, sama dengan galat validasi server.
private fun nomorTidakSah(): HasilData<ResponsDetailPelanggan> = HasilData.Galat(
    STATUS_TIDAK_VALID,
    "VALIDASI_GAGAL",
    "Nomor WhatsApp harus diawali 08 atau 628 dan berisi 10–15 angka."
)
