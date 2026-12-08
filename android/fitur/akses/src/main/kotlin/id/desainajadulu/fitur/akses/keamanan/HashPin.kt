package id.desainajadulu.fitur.akses.keamanan

import java.security.MessageDigest
import java.security.SecureRandom
import java.util.Base64
import javax.crypto.SecretKeyFactory
import javax.crypto.spec.PBEKeySpec
import kotlinx.serialization.Serializable

/** Hash PIN yang disimpan; PIN aslinya tidak pernah disimpan. Semua nilai biner dalam Base64. */
@Serializable
data class PinTersimpan(val hash: String, val garam: String, val iterasi: Int)

/**
 * Hash PIN 6 angka dengan PBKDF2-HMAC-SHA256 dan garam acak per PIN. PIN hanya dipakai di HP untuk membuka
 * token sesi yang tersimpan terenkripsi; PIN tidak dikirim ke server (AKS-02).
 *
 * Perhitungannya sengaja lambat (ratusan milidetik di HP), jadi panggil dari luar thread utama.
 */
class HashPin(private val iterasi: Int = ITERASI_BAWAAN, private val acak: SecureRandom = SecureRandom()) {
    fun buat(pin: String): PinTersimpan {
        require(pinSah(pin)) { "PIN harus $PANJANG_PIN angka." }
        val garam = ByteArray(PANJANG_GARAM).also(acak::nextBytes)
        return PinTersimpan(keBase64(turunkan(pin, garam, iterasi)), keBase64(garam), iterasi)
    }

    /** Membandingkan dalam waktu tetap agar lama perbandingan tidak membocorkan isi hash. */
    fun cocok(pin: String, tersimpan: PinTersimpan): Boolean {
        if (!pinSah(pin)) return false
        val garam = Base64.getDecoder().decode(tersimpan.garam)
        val hash = Base64.getDecoder().decode(tersimpan.hash)
        return MessageDigest.isEqual(turunkan(pin, garam, tersimpan.iterasi), hash)
    }

    private fun turunkan(pin: String, garam: ByteArray, iterasi: Int): ByteArray {
        val spek = PBEKeySpec(pin.toCharArray(), garam, iterasi, PANJANG_HASH_BIT)
        return try {
            SecretKeyFactory.getInstance(ALGORITMA).generateSecret(spek).encoded
        } finally {
            spek.clearPassword()
        }
    }

    private fun keBase64(data: ByteArray): String = Base64.getEncoder().encodeToString(data)

    companion object {
        const val PANJANG_PIN = 6

        /** Jumlah putaran PBKDF2; nilai teknis keamanan, bukan angka bisnis. */
        const val ITERASI_BAWAAN = 120_000

        private const val ALGORITMA = "PBKDF2WithHmacSHA256"
        private const val PANJANG_GARAM = 16
        private const val PANJANG_HASH_BIT = 256

        fun pinSah(pin: String): Boolean = pin.length == PANJANG_PIN && pin.all { it in '0'..'9' }
    }
}
