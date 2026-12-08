package id.desainajadulu.core.desain.komponen

import androidx.compose.runtime.Composable
import androidx.compose.ui.input.InputMode
import androidx.compose.ui.input.InputModeManager
import androidx.compose.ui.platform.LocalInputModeManager
import androidx.compose.ui.test.SemanticsMatcher
import androidx.compose.ui.test.SemanticsNodeInteraction
import androidx.compose.ui.test.assertHeightIsAtLeast
import androidx.compose.ui.test.assertWidthIsAtLeast
import androidx.compose.ui.test.junit4.ComposeContentTestRule
import androidx.compose.ui.test.requestFocus
import id.desainajadulu.core.desain.TemaDad
import id.desainajadulu.core.desain.TokenDad

/** Pencocok semantik untuk keadaan komponen yang sedang tampil. */
fun keadaan(nilai: KeadaanKomponen): SemanticsMatcher = SemanticsMatcher.expectValue(KunciKeadaanKomponen, nilai)

/** Memastikan area sentuh memenuhi minimal 48 × 48 dp. */
fun SemanticsNodeInteraction.assertAreaSentuhMinimal(): SemanticsNodeInteraction =
    assertHeightIsAtLeast(TokenDad.Jarak.areaSentuhMinimal)
        .assertWidthIsAtLeast(TokenDad.Jarak.areaSentuhMinimal)

/**
 * Memasang isi di dalam [TemaDad] dan mengembalikan pengelola mode masukan, agar tes keadaan Fokus
 * bisa beralih ke mode keyboard (di mode sentuh, tombol memang tidak menerima fokus).
 */
fun ComposeContentTestRule.pasang(gelap: Boolean = false, isi: @Composable () -> Unit): () -> InputModeManager {
    var pengelola: InputModeManager? = null
    setContent {
        pengelola = LocalInputModeManager.current
        TemaDad(gelap = gelap, isi = isi)
    }
    return { checkNotNull(pengelola) }
}

/** Beralih ke mode keyboard lalu memberi fokus ke simpul ini. */
fun SemanticsNodeInteraction.fokuskanDenganKeyboard(
    aturan: ComposeContentTestRule,
    pengelola: () -> InputModeManager
): SemanticsNodeInteraction {
    aturan.runOnIdle { pengelola().requestInputMode(InputMode.Keyboard) }
    return requestFocus()
}
