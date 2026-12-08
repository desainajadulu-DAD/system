package id.desainajadulu.core.desain

import androidx.compose.material3.ColorScheme
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.compositeOver
import androidx.compose.ui.graphics.toArgb
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

/** Tes kontras otomatis untuk setiap pasangan tulisan–latar yang dipakai tema Android (minimal 4,5:1). */
class KontrasTemaTest {
    private data class Pasangan(val nama: String, val teks: Color, val latar: Color)

    @Test
    fun `rumus kontras sesuai angka di arah-visual`() {
        assertEquals(KONTRAS_UNGU_PUTIH, rasioKontras(Color.White, Color(0xFF784FAF)), TOLERANSI)
        assertEquals(KONTRAS_TEAL_PUTIH, rasioKontras(Color.White, Color(0xFF28AAB1)), TOLERANSI)
        assertEquals(KONTRAS_HITAM_PUTIH, rasioKontras(Color.Black, Color.White), TOLERANSI)
    }

    @Test
    fun `semua pasangan tema terang minimal 4,5`() {
        periksaKontras(pasangan(SkemaWarnaTerang, WarnaTambahanTerang))
    }

    @Test
    fun `semua pasangan tema gelap minimal 4,5`() {
        periksaKontras(pasangan(SkemaWarnaGelap, WarnaTambahanGelap))
    }

    @Test
    fun `teal dan oranye tidak pernah menjadi latar tulisan putih`() {
        val semua = pasangan(SkemaWarnaTerang, WarnaTambahanTerang) + pasangan(SkemaWarnaGelap, WarnaTambahanGelap)
        val terlarang = semua.filter { it.teks.toArgb() == Color.White.toArgb() && it.latar in TEAL_DAN_ORANYE }
        assertTrue("Pasangan terlarang: ${terlarang.map { it.nama }}", terlarang.isEmpty())
    }

    private fun periksaKontras(daftar: List<Pasangan>) {
        assertTrue("Pasangan terlalu sedikit: ${daftar.size}", daftar.size >= MINIMAL_PASANGAN)
        val gagal = daftar.filter { rasioKontras(it.teks, it.latar) < KONTRAS_MINIMAL }
        val rincian = gagal.joinToString { "${it.nama} (%.2f)".format(rasioKontras(it.teks, it.latar)) }
        assertTrue("Kontras di bawah 4,5: $rincian", gagal.isEmpty())
    }

    private fun pasangan(s: ColorScheme, w: WarnaTambahanDad): List<Pasangan> {
        val hasil = mutableListOf(
            Pasangan("onPrimary", s.onPrimary, s.primary),
            Pasangan("onPrimaryContainer", s.onPrimaryContainer, s.primaryContainer),
            Pasangan("onSecondary", s.onSecondary, s.secondary),
            Pasangan("onSecondaryContainer", s.onSecondaryContainer, s.secondaryContainer),
            Pasangan("onTertiary", s.onTertiary, s.tertiary),
            Pasangan("onTertiaryContainer", s.onTertiaryContainer, s.tertiaryContainer),
            Pasangan("onError", s.onError, s.error),
            Pasangan("onErrorContainer", s.onErrorContainer, s.errorContainer),
            Pasangan("onBackground", s.onBackground, s.background),
            Pasangan("onSurface", s.onSurface, s.surface),
            Pasangan("onSurfaceVariant", s.onSurfaceVariant, s.surfaceVariant),
            Pasangan("onSurfaceVariant di surface", s.onSurfaceVariant, s.surface),
            Pasangan("inverseOnSurface", s.inverseOnSurface, s.inverseSurface),
            Pasangan("inversePrimary di inverseSurface", s.inversePrimary, s.inverseSurface),
            Pasangan("tautan di surface", w.tautan, s.surface),
            Pasangan("tautan di background", w.tautan, s.background)
        )
        listOf(
            s.surfaceContainerLowest,
            s.surfaceContainerLow,
            s.surfaceContainer,
            s.surfaceContainerHigh,
            s.surfaceContainerHighest
        ).forEachIndexed { i, latar -> hasil += Pasangan("onSurface di surfaceContainer $i", s.onSurface, latar) }
        for (ujung in listOf(w.latarGradasiAwal, w.latarGradasiAkhir)) {
            hasil += Pasangan("onSurface di gradasi", s.onSurface, ujung)
            hasil += Pasangan("onSurface di kaca", s.onSurface, w.kacaIsi.compositeOver(ujung))
        }
        with(WarnaStatusDad) {
            listOf(draf, menunggu, dikerjakan, bermasalah, selesai).forEachIndexed { i, st ->
                hasil += Pasangan("status $i", st.teks, st.latar)
            }
        }
        return hasil
    }

    private companion object {
        const val KONTRAS_MINIMAL = 4.5
        const val MINIMAL_PASANGAN = 30
        const val TOLERANSI = 0.01
        const val KONTRAS_UNGU_PUTIH = 5.94
        const val KONTRAS_TEAL_PUTIH = 2.81
        const val KONTRAS_HITAM_PUTIH = 21.0

        // Semua nada teal dan oranye dari docs/desain/arah-visual.md bagian 2.
        val TEAL_DAN_ORANYE = listOf(
            0xFFEEF8F9, 0xFFD4EEEF, 0xFFA9DDE0, 0xFF73C8CC, 0xFF28AAB1, 0xFF229096, 0xFF1C777C, 0xFF165E61,
            0xFF104447, 0xFFFEF7ED, 0xFFFCECD3, 0xFFFAD9A6, 0xFFF7C16F, 0xFFF29F21, 0xFFCE871C, 0xFFA96F17,
            0xFF855712, 0xFF61400D
        ).map { Color(it) }
    }
}
