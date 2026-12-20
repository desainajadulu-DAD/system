package id.desainajadulu.internal

import android.content.Context
import android.content.Intent
import android.os.Bundle
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.fragment.app.FragmentActivity
import dagger.hilt.android.AndroidEntryPoint
import id.desainajadulu.core.desain.TemaDad
import id.desainajadulu.fitur.akses.PemintaBiometrikAndroid
import id.desainajadulu.fitur.akses.layar.GerbangAkses
import id.desainajadulu.internal.navigasi.TautanDalam
import java.time.Instant

/**
 * Satu-satunya aktivitas; seluruh layar diatur lewat Navigation Compose. Isi aplikasi berada di balik
 * [GerbangAkses] (masuk, PIN, sidik jari). `FragmentActivity` dibutuhkan dialog sidik jari BiometricPrompt.
 */
@AndroidEntryPoint
class AktivitasUtama : FragmentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()
        val pengelola = (application as AplikasiDadTim).pengelolaAkses
        pengelola.mulai()
        val peminta = PemintaBiometrikAndroid(this)
        setContent {
            TemaDad(internalTim = true) {
                GerbangAkses(pengelola, peminta) { pengguna ->
                    NavigasiAplikasi(sekarang = Instant.now(), pengguna = pengguna, onKeluarAkun = pengelola::keluar)
                }
            }
        }
    }

    companion object {
        /**
         * Intent untuk notifikasi pesanan. Bendera tugas baru membuat Navigation menyusun riwayat induk
         * (Beranda → daftar pesanan → detail), jadi tombol kembali membuka daftar pesanan.
         */
        fun intentDetailPesanan(konteks: Context, idPesanan: String): Intent =
            Intent(Intent.ACTION_VIEW, TautanDalam.detailPesanan(idPesanan), konteks, AktivitasUtama::class.java)
                .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TASK)
    }
}
