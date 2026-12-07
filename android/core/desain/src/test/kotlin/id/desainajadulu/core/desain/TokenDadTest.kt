package id.desainajadulu.core.desain

import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontListFontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.font.ResourceFont
import androidx.compose.ui.unit.Density
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

/** Memastikan tema Android memakai nilai yang sama persis dengan `docs/desain/token-dad.json`. */
class TokenDadTest {
    private val t = TokenDadSumber

    @Test
    fun `skema warna terang dan gelap sama dengan token`() {
        for ((mode, skema) in listOf("terang" to SkemaWarnaTerang, "gelap" to SkemaWarnaGelap)) {
            val peran = t.peranMode(mode)
            assertEquals("Mode $mode harus mengisi semua peran Material 3", t.PERAN_MATERIAL, peran.toSet())
            for (nama in peran) {
                assertWarna("warna.$mode.$nama", skema.peran(nama))
            }
        }
    }

    @Test
    fun `warna tambahan terang dan gelap sama dengan token`() {
        for ((mode, w) in listOf("terang" to WarnaTambahanTerang, "gelap" to WarnaTambahanGelap)) {
            assertWarna("warna.$mode.tautan", w.tautan)
            assertWarna("warna.$mode.latarGradasiAwal", w.latarGradasiAwal)
            assertWarna("warna.$mode.latarGradasiAkhir", w.latarGradasiAkhir)
            assertWarna("warna.$mode.kacaIsi", w.kacaIsi)
            assertWarna("warna.$mode.kacaGaris", w.kacaGaris)
        }
    }

    @Test
    fun `warna status sama dengan token`() {
        val status = mapOf(
            "draf" to WarnaStatusDad.draf,
            "menunggu" to WarnaStatusDad.menunggu,
            "dikerjakan" to WarnaStatusDad.dikerjakan,
            "bermasalah" to WarnaStatusDad.bermasalah,
            "selesai" to WarnaStatusDad.selesai
        )
        for ((nama, w) in status) {
            assertWarna("status.$nama.latar", w.latar)
            assertWarna("status.$nama.teks", w.teks)
            assertWarna("status.$nama.garis", w.garis)
        }
    }

    @Test
    fun `tipografi Material 3 memetakan gaya token dengan angka sama lebar`() {
        val ty = TipografiDad
        val peta = mapOf(
            "angkaPenting" to listOf(
                ty.displayLarge,
                ty.displayMedium,
                ty.displaySmall,
                ty.headlineLarge,
                ty.headlineMedium
            ),
            "judulLayar" to listOf(ty.headlineSmall, ty.titleLarge),
            "label" to listOf(ty.titleMedium, ty.labelLarge),
            "labelKecil" to listOf(ty.titleSmall, ty.labelMedium, ty.labelSmall),
            "isi" to listOf(ty.bodyLarge),
            "keterangan" to listOf(ty.bodyMedium, ty.bodySmall)
        )
        assertEquals("Ke-15 gaya Material 3 harus dipetakan", 15, peta.values.sumOf { it.size })
        for ((gaya, daftar) in peta) {
            daftar.forEach { assertGaya(gaya, it) }
        }
    }

    @Test
    fun `tidak ada gaya huruf di bawah 14 atau di luar ketebalan 400, 500, 600`() {
        for (gaya in daftarGaya()) {
            assertTrue("Ukuran ${gaya.fontSize} di bawah 14", gaya.fontSize.value >= MINIMAL_UKURAN)
            assertTrue("Ketebalan ${gaya.fontWeight}", gaya.fontWeight in KETEBALAN_SAH)
        }
    }

    @Test
    fun `semua gaya memakai berkas Plus Jakarta Sans ketebalan 400, 500, 600`() {
        val keluarga = KeluargaHurufDad as FontListFontFamily
        assertEquals(KETEBALAN_SAH, keluarga.fonts.map { it.weight }.toSet())
        assertTrue("Font harus dari berkas di res/font", keluarga.fonts.all { it is ResourceFont })
        daftarGaya().forEach { assertEquals(KeluargaHurufDad, it.fontFamily) }
    }

    @Test
    fun `jarak sudut bayangan dan kaca sama dengan token`() {
        val jarak = listOf(
            TokenDad.Jarak.j1,
            TokenDad.Jarak.j2,
            TokenDad.Jarak.j3,
            TokenDad.Jarak.j4,
            TokenDad.Jarak.j5,
            TokenDad.Jarak.j6,
            TokenDad.Jarak.j7
        )
        jarak.forEachIndexed { i, nilai -> assertDp("jarak.${i + 1}", nilai) }
        assertDp("jarak.areaSentuhMinimal", TokenDad.Jarak.areaSentuhMinimal)

        assertDp("sudut.kecil", TokenDad.Sudut.kecil)
        assertDp("sudut.sedang", TokenDad.Sudut.sedang)
        assertDp("sudut.besar", TokenDad.Sudut.besar)
        assertDp("sudut.ekstraBesar", TokenDad.Sudut.ekstraBesar)
        assertSudut("sudut.kecil", BentukDad.extraSmall as RoundedCornerShape)
        assertSudut("sudut.kecil", BentukDad.small as RoundedCornerShape)
        assertSudut("sudut.sedang", BentukDad.medium as RoundedCornerShape)
        assertSudut("sudut.besar", BentukDad.large as RoundedCornerShape)
        assertSudut("sudut.ekstraBesar", BentukDad.extraLarge as RoundedCornerShape)

        val bayangan = listOf(
            TokenDad.Bayangan.level1,
            TokenDad.Bayangan.level2,
            TokenDad.Bayangan.level3,
            TokenDad.Bayangan.level4
        )
        bayangan.forEachIndexed { i, nilai -> assertDp("bayangan.${i + 1}", nilai) }
        assertDp("kaca.blur", TokenDad.Kaca.blur)
    }

    @Test
    fun `durasi dan kurva animasi sama dengan token`() {
        assertEquals(t.angka("animasi.mikro"), TokenDad.Animasi.MIKRO_MS)
        assertEquals(t.angka("animasi.standar"), TokenDad.Animasi.STANDAR_MS)
        assertEquals(t.angka("animasi.penekanan"), TokenDad.Animasi.PENEKANAN_MS)
        assertEquals(t.angka("animasi.introMaksimal"), TokenDad.Animasi.INTRO_MAKSIMAL_MS)
        assertEquals(
            t.nilai("animasi.kurvaEmphasizedDecelerate"),
            TokenDad.Animasi.KURVA_EMPHASIZED_DECELERATE.joinToString(",") { it.toCompactString() }
        )
        assertEquals(
            t.nilai("animasi.kurvaEmphasizedAccelerate"),
            TokenDad.Animasi.KURVA_EMPHASIZED_ACCELERATE.joinToString(",") { it.toCompactString() }
        )
        assertEquals(
            t.nilai("animasi.kurvaStandard"),
            TokenDad.Animasi.KURVA_STANDARD.joinToString(",") { it.toCompactString() }
        )
    }

    @Test
    fun `keluarga huruf sama dengan token`() {
        assertEquals(t.nilai("huruf.keluarga"), TokenDad.KELUARGA_HURUF)
    }

    private fun daftarGaya(): List<TextStyle> = with(TipografiDad) {
        listOf(
            displayLarge, displayMedium, displaySmall, headlineLarge, headlineMedium, headlineSmall,
            titleLarge, titleMedium, titleSmall, bodyLarge, bodyMedium, bodySmall,
            labelLarge, labelMedium, labelSmall
        )
    }

    private fun assertWarna(kunci: String, aktual: Color) {
        assertEquals(kunci, t.warna(kunci), aktual)
    }

    private fun assertDp(kunci: String, aktual: Dp) {
        assertEquals(kunci, t.angka(kunci).dp, aktual)
    }

    private fun assertSudut(kunci: String, bentuk: RoundedCornerShape) {
        val kepadatan = Density(1f)
        val ukuran = Size(KANVAS, KANVAS)
        assertEquals(kunci, t.angka(kunci).toFloat(), bentuk.topStart.toPx(ukuran, kepadatan))
        assertEquals(kunci, t.angka(kunci).toFloat(), bentuk.bottomEnd.toPx(ukuran, kepadatan))
    }

    private fun assertGaya(gaya: String, aktual: TextStyle) {
        assertEquals("$gaya ukuran", t.angka("huruf.$gaya.ukuran").sp, aktual.fontSize)
        assertEquals("$gaya tebal", FontWeight(t.angka("huruf.$gaya.tebal")), aktual.fontWeight)
        assertEquals("$gaya tinggi baris", t.angka("huruf.$gaya.tinggiBaris").sp, aktual.lineHeight)
        assertEquals("$gaya angka sama lebar", "tnum", aktual.fontFeatureSettings)
    }

    private fun Float.toCompactString(): String = if (this == toInt().toFloat()) toInt().toString() else toString()

    private companion object {
        const val MINIMAL_UKURAN = 14f
        const val KANVAS = 200f
        val KETEBALAN_SAH = setOf(FontWeight(400), FontWeight(500), FontWeight(600))
    }
}
