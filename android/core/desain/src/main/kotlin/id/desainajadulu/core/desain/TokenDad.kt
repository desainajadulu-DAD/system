package id.desainajadulu.core.desain

import androidx.compose.animation.core.CubicBezierEasing
import androidx.compose.ui.unit.dp

/**
 * Token non-warna sistem desain DAD. Nilai dari docs/desain/token-dad.json; TokenDadTest memastikan sama persis.
 */
object TokenDad {
    /** Nama keluarga huruf resmi aplikasi; berkasnya dipakai di [KeluargaHurufDad]. */
    const val KELUARGA_HURUF = "Plus Jakarta Sans"

    /** Jarak kelipatan 4. Padding kartu dan layar [j4], antarbagian [j5]. */
    object Jarak {
        val j1 = 4.dp
        val j2 = 8.dp
        val j3 = 12.dp
        val j4 = 16.dp
        val j5 = 24.dp
        val j6 = 32.dp
        val j7 = 48.dp

        /** Area sentuh minimal setiap elemen yang bisa ditekan. */
        val areaSentuhMinimal = 48.dp
    }

    /** Radius sudut. */
    object Sudut {
        val kecil = 8.dp
        val sedang = 12.dp
        val besar = 16.dp
        val ekstraBesar = 28.dp
    }

    /** Elevasi bayangan. */
    object Bayangan {
        val level1 = 1.dp
        val level2 = 3.dp
        val level3 = 6.dp
        val level4 = 8.dp
    }

    /** Efek kaca: hanya untuk layar ringkasan, tidak untuk layar kasir. */
    object Kaca {
        val blur = 16.dp
    }

    /** Durasi (milidetik) dan kurva gerak Material 3 (emphasized easing). */
    object Animasi {
        const val MIKRO_MS = 150
        const val STANDAR_MS = 300
        const val PENEKANAN_MS = 500
        const val INTRO_MAKSIMAL_MS = 1500

        val KURVA_EMPHASIZED_DECELERATE = listOf(0.05f, 0.7f, 0.1f, 1f)
        val KURVA_EMPHASIZED_ACCELERATE = listOf(0.3f, 0f, 0.8f, 0.15f)
        val KURVA_STANDARD = listOf(0.2f, 0f, 0f, 1f)

        /** Elemen masuk layar. */
        val emphasizedDecelerate = KURVA_EMPHASIZED_DECELERATE.keKurva()

        /** Elemen keluar layar. */
        val emphasizedAccelerate = KURVA_EMPHASIZED_ACCELERATE.keKurva()

        /** Perubahan di tempat. */
        val standard = KURVA_STANDARD.keKurva()

        private fun List<Float>.keKurva(): CubicBezierEasing {
            val (x1, y1, x2, y2) = this
            return CubicBezierEasing(x1, y1, x2, y2)
        }
    }
}
