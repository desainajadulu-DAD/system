package id.desainajadulu.fitur.akses

import id.desainajadulu.core.data.HasilData
import id.desainajadulu.core.data.akses.AksesRepository
import id.desainajadulu.core.data.akses.FakeAksesRepository
import id.desainajadulu.core.data.akses.Pengguna
import id.desainajadulu.core.data.akses.PermintaanDuaLangkah
import id.desainajadulu.core.data.akses.PermintaanMasuk
import id.desainajadulu.core.data.akses.ResponsKeluar
import id.desainajadulu.core.data.akses.StatusSesi
import id.desainajadulu.core.data.contoh.PembacaContoh
import id.desainajadulu.fitur.akses.keamanan.HashPin
import id.desainajadulu.fitur.akses.sesi.SesiTersimpan

/** Data uji bersama. Akun dan kode verifikasi diambil dari contoh permintaan kontrak `akses`. */
object DataUjiAkses {
    private val pembaca = PembacaContoh()

    val owner = pembaca.bacaPermintaan("akses", "masuk", "permintaan-owner", PermintaanMasuk.serializer())
    val admin = pembaca.bacaPermintaan("akses", "masuk", "permintaan-admin", PermintaanMasuk.serializer())
    val kodeBenar: String =
        pembaca.bacaPermintaan("akses", "verifikasiDuaLangkah", "permintaan", PermintaanDuaLangkah.serializer()).kode

    const val PIN = "246810"

    /** Hash cepat untuk uji; aplikasi memakai jumlah putaran bawaan. */
    val hashPinUji = HashPin(iterasi = 1_000)

    val penggunaAdmin = Pengguna("contoh-pengguna-admin", "Admin Contoh", "ADMIN")

    fun sesiDenganPin(biometrikAktif: Boolean = false, gagalPin: Int = 0, pengguna: Pengguna = penggunaAdmin) =
        SesiTersimpan(
            token = "token-uji-bukan-rahasia-0123456789",
            kedaluwarsa = "2027-01-07T08:00:00+07:00",
            pengguna = pengguna,
            pin = hashPinUji.buat(PIN),
            biometrikAktif = biometrikAktif,
            gagalPin = gagalPin
        )
}

/** Repositori palsu yang jawaban periksa sesinya bisa diatur dan panggilan keluarnya dihitung. */
class RepositoriAksesUji(
    private val dasar: AksesRepository = FakeAksesRepository(),
    var jawabanSesi: HasilData<StatusSesi>? = null
) : AksesRepository by dasar {
    var jumlahKeluar = 0
        private set

    override suspend fun periksaSesi(): HasilData<StatusSesi> = jawabanSesi ?: dasar.periksaSesi()

    override suspend fun keluar(): HasilData<ResponsKeluar> {
        jumlahKeluar++
        return dasar.keluar()
    }
}
