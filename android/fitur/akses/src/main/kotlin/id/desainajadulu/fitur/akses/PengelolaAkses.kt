package id.desainajadulu.fitur.akses

import id.desainajadulu.core.data.HasilData
import id.desainajadulu.core.data.KodeGalatKlien
import id.desainajadulu.core.data.akses.AksesRepository
import id.desainajadulu.core.data.akses.Pengguna
import id.desainajadulu.core.data.akses.PermintaanDuaLangkah
import id.desainajadulu.core.data.akses.PermintaanMasuk
import id.desainajadulu.core.data.akses.ResponsMasuk
import id.desainajadulu.core.data.akses.SesiBaru
import id.desainajadulu.core.jaringan.PemegangSesi
import id.desainajadulu.core.jaringan.PencegatSesi
import id.desainajadulu.fitur.akses.keamanan.HashPin
import id.desainajadulu.fitur.akses.sesi.HasilBacaSesi
import id.desainajadulu.fitur.akses.sesi.PenyimpanSesi
import id.desainajadulu.fitur.akses.sesi.SesiTersimpan
import kotlinx.coroutines.CoroutineDispatcher
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext

/** Layar akses yang sedang berlaku. Hanya [Terbuka] yang menampilkan isi aplikasi. */
sealed interface KeadaanAkses {
    /** Sesi tersimpan sedang dibaca saat aplikasi dibuka. */
    data object Memuat : KeadaanAkses

    /** Layar masuk. [alasan] menjelaskan kenapa pengguna dikeluarkan, misalnya sesi dicabut Owner. */
    data class PerluMasuk(val alasan: PesanAkses? = null) : KeadaanAkses

    /** Kode TOTP untuk Owner dan Manager (AKS-03). Token tantangan hanya di memori, tidak disimpan. */
    data class PerluDuaLangkah(val tokenTantangan: String) : KeadaanAkses {
        override fun toString(): String = "PerluDuaLangkah(tokenTantangan=***)"
    }

    data class PerluBuatPin(val pengguna: Pengguna) : KeadaanAkses

    data class TawarkanBiometrik(val pengguna: Pengguna) : KeadaanAkses

    /** Aplikasi dibuka lagi: perlu PIN atau sidik jari. [sisaPercobaan] PIN sebelum sesi dihapus. */
    data class Terkunci(val pengguna: Pengguna, val biometrikAktif: Boolean, val sisaPercobaan: Int) : KeadaanAkses

    data class Terbuka(val pengguna: Pengguna) : KeadaanAkses
}

/**
 * Pesan untuk pengguna. [pesan] dari server sudah berbahasa Indonesia; bila `null`, layar memakai teks
 * `strings.xml` sesuai [kode] (lihat [KodeAkses] dan `KodeGalatKlien`).
 */
data class PesanAkses(val kode: String, val pesan: String? = null)

/** Proses yang sedang berjalan di layar akses dan galat terakhirnya. */
data class ProsesAkses(val sedangMemproses: Boolean = false, val galat: PesanAkses? = null)

/** Kode pesan yang dibuat aplikasi sendiri, di luar katalog galat server. */
object KodeAkses {
    const val PIN_SALAH = "PIN_SALAH"
    const val PIN_TERLALU_SERING_SALAH = "PIN_TERLALU_SERING_SALAH"

    /** Sesi tersimpan tidak bisa dibuka, misalnya kunci Keystore hilang setelah kunci layar HP diubah. */
    const val SESI_RUSAK = "SESI_RUSAK"
}

/**
 * Pengatur alur akses aplikasi internal (F-010, F-011, AKS-02 sampai AKS-04):
 *
 * 1. Masuk dengan nomor HP dan kata sandi; Owner dan Manager lanjut ke verifikasi dua langkah.
 * 2. Token sesi disimpan terenkripsi, lalu pengguna membuat PIN 6 angka dan boleh mengaktifkan sidik jari.
 * 3. Setiap aplikasi dibuka ulang, isi aplikasi terkunci sampai PIN atau sidik jari benar. Setelah itu sesi
 *    diperiksa ke server; sesi yang dicabut atau berakhir membawa pengguna ke layar masuk dengan pesan jelas.
 * 4. [BATAS_GAGAL_PIN] kali PIN salah menghapus sesi sehingga pengguna harus masuk lagi dengan kata sandi.
 *
 * Satu instans per proses (dibuat di `Application`) karena lapisan jaringan membaca token lewat [PemegangSesi].
 *
 * @param cakupan cakupan coroutine aplikasi; semua perubahan keadaan terjadi di sini.
 * @param pengerjaBerat dispatcher untuk hash PIN yang sengaja lambat.
 * @param kunciSaatMulai `false` hanya untuk uji dan pratinjau: sesi yang ada langsung dibuka tanpa PIN.
 */
@Suppress("TooManyFunctions")
class PengelolaAkses(
    private val repositori: AksesRepository,
    private val penyimpan: PenyimpanSesi,
    private val biometrik: PemeriksaBiometrik,
    private val cakupan: CoroutineScope,
    private val namaPerangkat: String,
    private val hashPin: HashPin = HashPin(),
    private val pengerjaBerat: CoroutineDispatcher = Dispatchers.Default,
    private val kunciSaatMulai: Boolean = true
) : PemegangSesi {
    private val _keadaan = MutableStateFlow<KeadaanAkses>(KeadaanAkses.Memuat)
    val keadaan: StateFlow<KeadaanAkses> = _keadaan.asStateFlow()

    private val _proses = MutableStateFlow(ProsesAkses())
    val proses: StateFlow<ProsesAkses> = _proses.asStateFlow()

    private var sesi: SesiTersimpan? = null
    private var sudahMulai = false

    @Volatile
    private var token: String? = null

    /** Membaca sesi tersimpan. Aman dipanggil berulang (misalnya saat aktivitas dibuat ulang). */
    fun mulai() {
        if (sudahMulai) return
        sudahMulai = true
        cakupan.launch {
            when (val hasil = penyimpan.baca()) {
                HasilBacaSesi.Kosong -> _keadaan.value = KeadaanAkses.PerluMasuk()
                HasilBacaSesi.Rusak -> akhiriSesi(PesanAkses(KodeAkses.SESI_RUSAK))
                is HasilBacaSesi.Ada ->
                    if (hasil.sesi.pin == null) {
                        // Aplikasi tertutup sebelum PIN dibuat: sesi tanpa PIN tidak boleh dibuka siapa pun.
                        akhiriSesi(null)
                    } else {
                        pakaiSesi(hasil.sesi)
                        _keadaan.value =
                            if (kunciSaatMulai) terkunci(hasil.sesi) else KeadaanAkses.Terbuka(hasil.sesi.pengguna)
                    }
            }
        }
    }

    fun masuk(nomorHp: String, kataSandi: String) = jalankan {
        val permintaan = PermintaanMasuk(nomorHp.trim(), kataSandi, namaPerangkat)
        when (val hasil = repositori.masuk(permintaan)) {
            is HasilData.Galat -> tampilkanGalat(hasil)
            is HasilData.Berhasil -> {
                val respons = hasil.data
                val sesiBaru = respons.sesi
                val tantangan = respons.tokenTantangan
                when {
                    respons.langkah == ResponsMasuk.LANGKAH_SELESAI && sesiBaru != null -> simpanSesiBaru(sesiBaru)
                    respons.langkah == ResponsMasuk.LANGKAH_DUA_LANGKAH && tantangan != null ->
                        _keadaan.value = KeadaanAkses.PerluDuaLangkah(tantangan)
                    else -> galat(PesanAkses(KodeGalatKlien.RESPONS_TIDAK_DIKENALI))
                }
            }
        }
    }

    fun verifikasiDuaLangkah(kode: String) = jalankan {
        val tantangan = (_keadaan.value as? KeadaanAkses.PerluDuaLangkah)?.tokenTantangan ?: return@jalankan
        when (val hasil = repositori.verifikasiDuaLangkah(PermintaanDuaLangkah(tantangan, kode))) {
            is HasilData.Berhasil -> simpanSesiBaru(hasil.data)
            is HasilData.Galat ->
                if (hasil.kode == KODE_TANTANGAN_KEDALUWARSA) {
                    _keadaan.value = KeadaanAkses.PerluMasuk(PesanAkses(hasil.kode, hasil.pesan))
                } else {
                    tampilkanGalat(hasil)
                }
        }
    }

    fun batalDuaLangkah() {
        if (_keadaan.value is KeadaanAkses.PerluDuaLangkah) {
            _proses.value = ProsesAkses()
            _keadaan.value = KeadaanAkses.PerluMasuk()
        }
    }

    fun buatPin(pin: String) = jalankan {
        val sekarang = sesi ?: return@jalankan
        if (!HashPin.pinSah(pin)) return@jalankan
        val tersimpan = withContext(pengerjaBerat) { hashPin.buat(pin) }
        simpan(sekarang.copy(pin = tersimpan, gagalPin = 0))
        _keadaan.value =
            if (biometrik.tersedia()) {
                KeadaanAkses.TawarkanBiometrik(sekarang.pengguna)
            } else {
                KeadaanAkses.Terbuka(sekarang.pengguna)
            }
    }

    /** Dipanggil setelah pengguna memilih di tawaran sidik jari (dan dialog sidik jari berhasil bila aktif). */
    fun aturBiometrik(aktif: Boolean) = jalankan {
        val sekarang = sesi ?: return@jalankan
        simpan(sekarang.copy(biometrikAktif = aktif))
        _keadaan.value = KeadaanAkses.Terbuka(sekarang.pengguna)
    }

    fun bukaDenganPin(pin: String) = jalankan {
        val sekarang = sesi ?: return@jalankan
        val pinTersimpan = sekarang.pin ?: return@jalankan
        if (_keadaan.value !is KeadaanAkses.Terkunci) return@jalankan
        val cocok = withContext(pengerjaBerat) { hashPin.cocok(pin, pinTersimpan) }
        if (cocok) {
            if (sekarang.gagalPin != 0) simpan(sekarang.copy(gagalPin = 0))
            periksaSesiLaluBuka()
            return@jalankan
        }
        val gagal = sekarang.gagalPin + 1
        if (gagal >= BATAS_GAGAL_PIN) {
            akhiriSesi(PesanAkses(KodeAkses.PIN_TERLALU_SERING_SALAH))
        } else {
            val baru = sekarang.copy(gagalPin = gagal)
            simpan(baru)
            _keadaan.value = terkunci(baru)
            galat(PesanAkses(KodeAkses.PIN_SALAH))
        }
    }

    /** Dipanggil setelah dialog sidik jari berhasil. Diabaikan bila sidik jari tidak diaktifkan pengguna. */
    fun bukaDenganBiometrik() = jalankan {
        val sekarang = sesi ?: return@jalankan
        if (!sekarang.biometrikAktif || _keadaan.value !is KeadaanAkses.Terkunci) return@jalankan
        if (sekarang.gagalPin != 0) simpan(sekarang.copy(gagalPin = 0))
        periksaSesiLaluBuka()
    }

    /** Keluar dari akun (juga dipakai "Lupa PIN"): sesi di HP dihapus dan pengguna masuk lagi dengan kata sandi. */
    fun keluar() {
        cakupan.launch {
            if (token != null) {
                // Hasil sengaja tidak menghalangi: sesi lokal tetap dihapus walau server tidak terjangkau,
                // dan server menolak token lama pada permintaan berikutnya bila Owner mencabutnya.
                repositori.keluar()
            }
            akhiriSesi(null)
        }
    }

    fun hapusGalat() {
        _proses.value = _proses.value.copy(galat = null)
    }

    override fun tokenAktif(): String? = token

    /** Laporan [PencegatSesi]: server menolak sesi ini. Bisa dipanggil dari thread jaringan. */
    override fun sesiTidakBerlaku(kode: String, pesan: String?) {
        cakupan.launch {
            if (sesi != null) akhiriSesi(PesanAkses(kode, pesan))
        }
    }

    private suspend fun periksaSesiLaluBuka() {
        val sekarang = sesi ?: return
        when (val hasil = repositori.periksaSesi()) {
            // Pemeriksaan ini hanya memastikan sesi masih berlaku. Peran yang tampil tetap dari login terakhir;
            // hak akses sesungguhnya selalu diperiksa server per permintaan (AKS-05).
            is HasilData.Berhasil -> _keadaan.value = KeadaanAkses.Terbuka(sekarang.pengguna)
            is HasilData.Galat ->
                if (hasil.kode in PencegatSesi.KODE_SESI_TIDAK_BERLAKU) {
                    akhiriSesi(PesanAkses(hasil.kode, hasil.pesan))
                } else {
                    // Tanpa internet atau server sedang galat: PIN sudah benar, jadi aplikasi tetap dibuka.
                    // Server tetap menolak sesi yang dicabut pada permintaan berikutnya (lewat PencegatSesi).
                    _keadaan.value = KeadaanAkses.Terbuka(sekarang.pengguna)
                }
        }
    }

    private suspend fun simpanSesiBaru(baru: SesiBaru) {
        val tersimpan = SesiTersimpan(baru.token, baru.kedaluwarsa, baru.pengguna)
        simpan(tersimpan)
        pakaiSesi(tersimpan)
        _keadaan.value = KeadaanAkses.PerluBuatPin(baru.pengguna)
    }

    private suspend fun simpan(baru: SesiTersimpan) {
        penyimpan.simpan(baru)
        sesi = baru
    }

    private fun pakaiSesi(tersimpan: SesiTersimpan) {
        sesi = tersimpan
        token = tersimpan.token
    }

    private suspend fun akhiriSesi(alasan: PesanAkses?) {
        token = null
        sesi = null
        penyimpan.hapus()
        _proses.value = ProsesAkses()
        _keadaan.value = KeadaanAkses.PerluMasuk(alasan)
    }

    private fun terkunci(tersimpan: SesiTersimpan) =
        KeadaanAkses.Terkunci(tersimpan.pengguna, tersimpan.biometrikAktif, BATAS_GAGAL_PIN - tersimpan.gagalPin)

    private fun tampilkanGalat(hasil: HasilData.Galat) = galat(PesanAkses(hasil.kode, hasil.pesan))

    private fun galat(pesan: PesanAkses) {
        _proses.value = _proses.value.copy(galat = pesan)
    }

    /** Menjalankan satu aksi; tekanan berulang saat aksi masih berjalan diabaikan agar tidak terkirim dua kali. */
    private fun jalankan(aksi: suspend () -> Unit) {
        if (_proses.value.sedangMemproses) return
        _proses.value = ProsesAkses(sedangMemproses = true)
        cakupan.launch {
            try {
                aksi()
            } finally {
                _proses.value = _proses.value.copy(sedangMemproses = false)
            }
        }
    }

    companion object {
        /**
         * Batas PIN salah berturut-turut sebelum sesi dihapus. Mengikuti angka lima kali di AKS-06 (login);
         * dicatat di `docs/keputusan-terbuka.md` untuk dikonfirmasi Owner.
         */
        const val BATAS_GAGAL_PIN = 5

        private const val KODE_TANTANGAN_KEDALUWARSA = "TANTANGAN_KEDALUWARSA"
    }
}
