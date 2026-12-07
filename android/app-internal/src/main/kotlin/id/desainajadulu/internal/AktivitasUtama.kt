package id.desainajadulu.internal

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import dagger.hilt.android.AndroidEntryPoint
import id.desainajadulu.core.desain.TemaDad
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
}
