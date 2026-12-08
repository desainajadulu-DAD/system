package id.desainajadulu.fitur.akses

import android.content.Context
import androidx.biometric.BiometricManager
import androidx.biometric.BiometricManager.Authenticators.BIOMETRIC_STRONG
import androidx.biometric.BiometricPrompt
import androidx.core.content.ContextCompat
import androidx.fragment.app.FragmentActivity

/** Apakah HP ini punya sidik jari (biometrik kelas kuat) yang sudah didaftarkan pemiliknya. */
fun interface PemeriksaBiometrik {
    fun tersedia(): Boolean
}

class PemeriksaBiometrikAndroid(private val konteks: Context) : PemeriksaBiometrik {
    override fun tersedia(): Boolean =
        BiometricManager.from(konteks).canAuthenticate(BIOMETRIC_STRONG) == BiometricManager.BIOMETRIC_SUCCESS
}

/** Hasil satu permintaan sidik jari. */
sealed interface HasilBiometrik {
    data object Berhasil : HasilBiometrik

    /** Pengguna menekan "Pakai PIN" atau menutup dialog; tidak perlu pesan galat. */
    data object Dibatalkan : HasilBiometrik

    /** Sidik jari tidak bisa dipakai, misalnya terlalu sering gagal; [pesan] dari sistem Android. */
    data class Gagal(val pesan: String) : HasilBiometrik
}

/** Teks dialog sidik jari, diambil dari `strings.xml`. */
data class TeksBiometrik(val judul: String, val subjudul: String, val tombolBatal: String)

/** Menampilkan dialog sidik jari sistem. Dipisah dari layar agar tes bisa memakai pengganti. */
fun interface PemintaBiometrik {
    fun minta(teks: TeksBiometrik, onHasil: (HasilBiometrik) -> Unit)
}

/** [PemintaBiometrik] dengan `BiometricPrompt` AndroidX; hanya menerima sidik jari kelas kuat. */
class PemintaBiometrikAndroid(private val aktivitas: FragmentActivity) : PemintaBiometrik {
    override fun minta(teks: TeksBiometrik, onHasil: (HasilBiometrik) -> Unit) {
        val panggilan =
            object : BiometricPrompt.AuthenticationCallback() {
                override fun onAuthenticationSucceeded(result: BiometricPrompt.AuthenticationResult) {
                    onHasil(HasilBiometrik.Berhasil)
                }

                override fun onAuthenticationError(errorCode: Int, errString: CharSequence) {
                    val dibatalkan =
                        errorCode == BiometricPrompt.ERROR_NEGATIVE_BUTTON ||
                            errorCode == BiometricPrompt.ERROR_USER_CANCELED ||
                            errorCode == BiometricPrompt.ERROR_CANCELED
                    onHasil(if (dibatalkan) HasilBiometrik.Dibatalkan else HasilBiometrik.Gagal(errString.toString()))
                }
                // onAuthenticationFailed (sidik jari tidak dikenali) ditangani dialog sistem;
                // pengguna bisa langsung mencoba lagi.
            }
        val info =
            BiometricPrompt.PromptInfo
                .Builder()
                .setTitle(teks.judul)
                .setSubtitle(teks.subjudul)
                .setNegativeButtonText(teks.tombolBatal)
                .setAllowedAuthenticators(BIOMETRIC_STRONG)
                .build()
        BiometricPrompt(aktivitas, ContextCompat.getMainExecutor(aktivitas), panggilan).authenticate(info)
    }
}
