package id.desainajadulu.internal

import android.app.Application
import android.os.Build
import dagger.hilt.android.HiltAndroidApp
import id.desainajadulu.core.data.PabrikRepositori
import id.desainajadulu.core.data.pembayaran.AntreanBukti
import id.desainajadulu.core.data.pembayaran.PenyediaAntreanBukti
import id.desainajadulu.core.data.pembayaran.PenyimpananAntreanBuktiBerkas
import id.desainajadulu.core.jaringan.PemegangSesi
import id.desainajadulu.fitur.akses.PemeriksaBiometrikAndroid
import id.desainajadulu.fitur.akses.PengelolaAkses
import id.desainajadulu.fitur.akses.sesi.PenyimpanSesiTerenkripsi
import id.desainajadulu.internal.data.ModulData
import kotlinx.coroutines.MainScope

/**
 * Titik awal aplikasi; menyalakan injeksi dependensi Hilt dan memegang [PengelolaAkses] seumur proses, agar
 * sesi login, PIN, dan keadaan terkunci tidak hilang saat aktivitas dibuat ulang (misalnya layar diputar).
 */
@HiltAndroidApp
open class AplikasiDadTim :
    Application(),
    PenyediaAntreanBukti {
    /** Pabrik repositori tunggal; pencegat sesinya membaca token dari [pengelolaAkses] saat permintaan dikirim. */
    val pabrikRepositori: PabrikRepositori by lazy { ModulData.buatPabrik(PemegangSesiAplikasi()) }

    val pengelolaAkses: PengelolaAkses by lazy { buatPengelolaAkses() }

    /** Antrean foto bukti pembayaran dan refund yang belum terkirim; tersimpan di folder aplikasi (TASK-041). */
    override val antreanBukti: AntreanBukti by lazy {
        AntreanBukti(PenyimpananAntreanBuktiBerkas(filesDir), pabrikRepositori.pengirimBukti())
    }

    /** Dapat diganti aplikasi uji agar tidak memakai Android Keystore yang tidak ada di Robolectric. */
    protected open fun buatPengelolaAkses(): PengelolaAkses = PengelolaAkses(
        repositori = pabrikRepositori.akses(),
        penyimpan = PenyimpanSesiTerenkripsi.buat(this),
        biometrik = PemeriksaBiometrikAndroid(this),
        cakupan = MainScope(),
        namaPerangkat = "${Build.MANUFACTURER} ${Build.MODEL}".trim()
    )

    // Diteruskan lewat kelas kecil, bukan `pengelolaAkses` langsung, karena pengelola sendiri butuh pabrik ini.
    private inner class PemegangSesiAplikasi : PemegangSesi {
        override fun tokenAktif(): String? = pengelolaAkses.tokenAktif()

        override fun sesiTidakBerlaku(kode: String, pesan: String?) = pengelolaAkses.sesiTidakBerlaku(kode, pesan)
    }
}
