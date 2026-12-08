package id.desainajadulu.fitur.akses.layar

import androidx.annotation.StringRes
import androidx.compose.foundation.text.input.TextFieldState
import androidx.compose.foundation.text.input.clearText
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.lifecycle.ViewModel
import id.desainajadulu.fitur.akses.KeadaanAkses
import id.desainajadulu.fitur.akses.R
import id.desainajadulu.fitur.akses.keamanan.HashPin

/**
 * Isian layar akses yang sedang diketik. Disimpan di ViewModel (bukan `rememberSaveable`) agar tetap ada saat
 * layar diputar, tetapi kata sandi dan PIN tidak pernah ditulis ke penyimpanan keadaan Android.
 */
class IsianAksesViewModel : ViewModel() {
    val nomorHp = TextFieldState()
    val kataSandi = TextFieldState()
    val kode = TextFieldState()

    var pin by mutableStateOf("")
        private set

    /** PIN langkah pertama saat membuat PIN; `null` berarti masih di langkah pertama. */
    var pinPertama by mutableStateOf<String?>(null)
        private set

    @get:StringRes
    var galatNomor by mutableStateOf<Int?>(null)
        private set

    @get:StringRes
    var galatSandi by mutableStateOf<Int?>(null)
        private set

    @get:StringRes
    var galatKode by mutableStateOf<Int?>(null)
        private set

    @get:StringRes
    var galatPin by mutableStateOf<Int?>(null)
        private set

    private var keadaanTerakhir: KeadaanAkses? = null

    /**
     * Membersihkan isian rahasia setiap kali layar akses berganti. Nomor HP dibiarkan agar tidak perlu diketik ulang.
     * Pemanggilan ulang dengan keadaan yang sama (misalnya setelah layar diputar) tidak menghapus apa pun.
     */
    fun sesuaikan(keadaan: KeadaanAkses) {
        if (keadaan == keadaanTerakhir) return
        val dariMasuk = keadaanTerakhir is KeadaanAkses.PerluMasuk
        keadaanTerakhir = keadaan
        if (dariMasuk && keadaan !is KeadaanAkses.PerluMasuk) kataSandi.clearText()
        if (keadaan !is KeadaanAkses.PerluDuaLangkah) kode.clearText()
        pin = ""
        pinPertama = null
        galatPin = null
    }

    /** Nomor HP tanpa spasi dan tanda hubung, misalnya `0812-3456 7890` menjadi `081234567890`. */
    fun nomorRapi(): String = nomorHp.text.filterNot { it == ' ' || it == '-' }.toString()

    /** Memeriksa isian layar masuk; `true` bila boleh dikirim. Aturannya sama dengan kontrak server. */
    fun periksaMasuk(): Boolean {
        val nomor = nomorRapi()
        galatNomor =
            when {
                nomor.isEmpty() -> R.string.akses_nomor_wajib
                !POLA_NOMOR_HP.matches(nomor) -> R.string.akses_nomor_tidak_valid
                else -> null
            }
        galatSandi = if (kataSandi.text.isEmpty()) R.string.akses_sandi_wajib else null
        return galatNomor == null && galatSandi == null
    }

    fun periksaKode(): Boolean {
        galatKode = if (POLA_KODE.matches(kode.text)) null else R.string.akses_kode_tidak_valid
        return galatKode == null
    }

    /** Ketikan di papan PIN saat membuka aplikasi. [onLengkap] dipanggil sekali saat 6 angka terisi. */
    fun ketikPin(baru: String, onLengkap: (String) -> Unit) {
        pin = baru
        if (baru.length == HashPin.PANJANG_PIN) onLengkap(baru)
    }

    /**
     * Ketikan saat membuat PIN: langkah pertama menyimpan PIN sementara, langkah kedua harus sama persis.
     * PIN yang tidak sama mengulang dari langkah pertama dengan pesan galat.
     */
    fun ketikPinBaru(baru: String, onSimpan: (String) -> Unit) {
        pin = baru
        galatPin = null
        if (baru.length < HashPin.PANJANG_PIN) return
        val pertama = pinPertama
        when {
            pertama == null -> {
                pinPertama = baru
                pin = ""
            }
            pertama == baru -> onSimpan(baru)
            else -> {
                pinPertama = null
                pin = ""
                galatPin = R.string.akses_pin_tidak_sama
            }
        }
    }

    /** Tombol kembali di langkah "Ulangi PIN": kembali ke langkah pertama. */
    fun ulangiBuatPin() {
        pinPertama = null
        pin = ""
        galatPin = null
    }

    private companion object {
        /** Sama dengan `skemaNomorHp` di `server/src/kontrak/akses/kontrak.ts`. */
        val POLA_NOMOR_HP = Regex("^(?:\\+62|62|0)8\\d+$")
        val POLA_KODE = Regex("^\\d{6}$")
    }
}
