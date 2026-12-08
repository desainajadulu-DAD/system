package id.desainajadulu.internal

import android.content.Context
import android.content.Intent
import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import dagger.hilt.android.AndroidEntryPoint
import id.desainajadulu.core.desain.TemaDad
import id.desainajadulu.internal.navigasi.TautanDalam
import java.time.Instant

/** Satu-satunya aktivitas; seluruh layar diatur lewat Navigation Compose. */
@AndroidEntryPoint
class AktivitasUtama : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()
        setContent {
            TemaDad {
                NavigasiAplikasi(sekarang = Instant.now())
            }
        }
    }

    companion object {
        /**
         * Intent untuk notifikasi pesanan. Bendera tugas baru membuat Navigation menyusun riwayat induk
         * (Beranda → daftar pesanan → detail), jadi tombol kembali membuka daftar pesanan.
         */
        fun intentDetailPesanan(konteks: Context, nomor: String): Intent =
            Intent(Intent.ACTION_VIEW, TautanDalam.detailPesanan(nomor), konteks, AktivitasUtama::class.java)
                .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TASK)
    }
}
