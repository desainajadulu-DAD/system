package id.desainajadulu.internal

import id.desainajadulu.core.data.akses.Pengguna
import id.desainajadulu.fitur.akses.PengelolaAkses
import id.desainajadulu.fitur.akses.keamanan.HashPin
import id.desainajadulu.fitur.akses.sesi.PenyimpanSesiMemori
import id.desainajadulu.fitur.akses.sesi.SesiTersimpan
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob

/**
 * Aplikasi untuk uji Robolectric (didaftarkan di `robolectric.properties`). Robolectric tidak punya Android
 * Keystore, jadi sesi disimpan di memori. Bawaannya Owner contoh sudah masuk dan aplikasi langsung terbuka,
 * sehingga uji navigasi lama tetap mulai dari Beranda; uji akses mengatur [kunciSaatMulai] sebelum aktivitas dibuat.
 */
class AplikasiUjiDadTim : AplikasiDadTim() {
    val penyimpanUji = PenyimpanSesiMemori(SESI_OWNER)

    override fun buatPengelolaAkses(): PengelolaAkses = PengelolaAkses(
        repositori = pabrikRepositori.akses(),
        penyimpan = penyimpanUji,
        biometrik = { false },
        cakupan = CoroutineScope(SupervisorJob() + Dispatchers.Main.immediate),
        namaPerangkat = "HP Uji",
        hashPin = HASH_PIN,
        pengerjaBerat = Dispatchers.Main.immediate,
        kunciSaatMulai = kunciSaatMulai
    )

    companion object {
        /** PIN contoh untuk uji; bukan data bisnis. */
        const val PIN = "246810"

        /** `true` meniru membuka aplikasi dari keadaan mati (layar kunci PIN). Dikembalikan ke `false` setelah uji. */
        @Volatile
        var kunciSaatMulai = false

        // Iterasi kecil agar uji cepat; aplikasi asli memakai bawaan HashPin.
        private val HASH_PIN = HashPin(iterasi = 1_000)

        val PENGGUNA_OWNER = Pengguna(id = "contoh-pengguna-owner", nama = "Owner Contoh", peran = "OWNER")

        private val SESI_OWNER =
            SesiTersimpan(
                token = "token-uji-owner-0123456789abcdef0123456789",
                kedaluwarsa = "2027-01-07T10:00:00+07:00",
                pengguna = PENGGUNA_OWNER,
                pin = HASH_PIN.buat(PIN)
            )
    }
}
