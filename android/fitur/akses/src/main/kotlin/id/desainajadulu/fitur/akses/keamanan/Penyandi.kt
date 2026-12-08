package id.desainajadulu.fitur.akses.keamanan

import android.security.keystore.KeyGenParameterSpec
import android.security.keystore.KeyProperties
import java.security.GeneralSecurityException
import java.security.KeyStore
import javax.crypto.Cipher
import javax.crypto.KeyGenerator
import javax.crypto.SecretKey
import javax.crypto.spec.GCMParameterSpec

/** Enkripsi data yang disimpan di HP. Galat kunci atau data rusak dilempar sebagai [GeneralSecurityException]. */
interface Penyandi {
    fun enkripsi(data: ByteArray): ByteArray

    fun dekripsi(sandi: ByteArray): ByteArray
}

/**
 * AES-256-GCM: setiap enkripsi memakai IV acak 12 byte yang ditaruh di depan hasil. GCM juga memeriksa
 * keutuhan, jadi data yang diubah atau dibaca dengan kunci lain langsung ditolak.
 *
 * @param kunci penyedia kunci; di HP berasal dari [KunciKeystore] sehingga kunci tidak pernah keluar dari
 * Android Keystore.
 */
class PenyandiAesGcm(private val kunci: () -> SecretKey) : Penyandi {
    override fun enkripsi(data: ByteArray): ByteArray {
        val cipher = Cipher.getInstance(TRANSFORMASI)
        // IV dibuat oleh cipher sendiri; Android Keystore menolak IV dari luar untuk enkripsi.
        cipher.init(Cipher.ENCRYPT_MODE, kunci())
        val iv = cipher.iv
        check(iv.size == PANJANG_IV) { "Panjang IV tidak terduga: ${iv.size}" }
        return iv + cipher.doFinal(data)
    }

    override fun dekripsi(sandi: ByteArray): ByteArray {
        if (sandi.size <= PANJANG_IV) throw GeneralSecurityException("Data terenkripsi terlalu pendek.")
        val cipher = Cipher.getInstance(TRANSFORMASI)
        cipher.init(Cipher.DECRYPT_MODE, kunci(), GCMParameterSpec(PANJANG_TAG_BIT, sandi, 0, PANJANG_IV))
        return cipher.doFinal(sandi, PANJANG_IV, sandi.size - PANJANG_IV)
    }

    private companion object {
        const val TRANSFORMASI = "AES/GCM/NoPadding"
        const val PANJANG_IV = 12
        const val PANJANG_TAG_BIT = 128
    }
}

/** Kunci AES di Android Keystore untuk mengenkripsi sesi login. Kunci tidak bisa diekspor dari HP. */
object KunciKeystore {
    private const val PENYEDIA = "AndroidKeyStore"
    private const val ALIAS = "dad_sesi_akses"
    private const val UKURAN_KUNCI_BIT = 256

    fun ambilAtauBuat(): SecretKey {
        val keystore = KeyStore.getInstance(PENYEDIA).apply { load(null) }
        (keystore.getKey(ALIAS, null) as? SecretKey)?.let { return it }
        val pembuat = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, PENYEDIA)
        pembuat.init(
            KeyGenParameterSpec
                .Builder(ALIAS, KeyProperties.PURPOSE_ENCRYPT or KeyProperties.PURPOSE_DECRYPT)
                .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
                .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
                .setKeySize(UKURAN_KUNCI_BIT)
                .build()
        )
        return pembuat.generateKey()
    }
}
