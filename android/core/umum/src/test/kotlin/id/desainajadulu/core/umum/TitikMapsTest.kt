package id.desainajadulu.core.umum

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

/** Kasus yang sama dengan `server/src/umum/titik-maps.test.ts`, agar HP dan server selalu sepakat. */
class TitikMapsTest {
    private fun titik(tautan: String) = (bacaTitikMaps(tautan) as HasilTitikMaps.Ada).titik

    private fun alasan(tautan: String) = (bacaTitikMaps(tautan) as HasilTitikMaps.TanpaTitik).alasan

    @Test
    fun `tautan Google Maps lengkap memberi titik`() {
        val kasus = listOf(
            "https://www.google.com/maps/place/Tebing+Tinggi/@3.3200000,99.1500000,15z/data=!3m1!4b1!4m6!3m5" +
                "!1s0x0:0x0!8m2!3d3.3285099!4d99.1625126" to Titik(3.32851, 99.162513),
            "https://www.google.com/maps/@3.3285099,99.1625126,17z" to Titik(3.32851, 99.162513),
            "https://maps.google.com/?q=3.3285,99.1625" to Titik(3.3285, 99.1625),
            "https://www.google.com/maps/search/?api=1&query=3.3285%2C99.1625" to Titik(3.3285, 99.1625),
            "https://maps.google.co.id/maps?ll=-6.2,106.816666&z=12" to Titik(-6.2, 106.816666),
            "google.com/maps/@3.3285,99.1625,17z" to Titik(3.3285, 99.1625),
            "  https://www.google.com/maps/@3.3285,99.1625,17z  " to Titik(3.3285, 99.1625)
        )
        kasus.forEach { (tautan, harapan) -> assertEquals(tautan, harapan, titik(tautan)) }
    }

    @Test
    fun `tautan yang tidak memberi titik menyebut alasannya`() {
        val kasus = listOf(
            "https://maps.app.goo.gl/AbCdEf123" to AlasanTanpaTitik.TAUTAN_PENDEK,
            "https://goo.gl/maps/xfe6G7URBT4vQNRB8" to AlasanTanpaTitik.TAUTAN_PENDEK,
            "https://www.google.com/maps/place/Tebing+Tinggi" to AlasanTanpaTitik.TITIK_TIDAK_ADA,
            "https://google.com.penipu.id/maps/@3.3,99.1,17z" to AlasanTanpaTitik.BUKAN_GOOGLE_MAPS,
            "https://www.google.xyz/maps/@3.3,99.1,17z" to AlasanTanpaTitik.BUKAN_GOOGLE_MAPS,
            "https://www.openstreetmap.org/#map=17/3.3285/99.1625" to AlasanTanpaTitik.BUKAN_GOOGLE_MAPS,
            "https://www.google.com/search?q=3.3,99.1" to AlasanTanpaTitik.BUKAN_GOOGLE_MAPS,
            "Jl. Sudirman No. 1" to AlasanTanpaTitik.BUKAN_TAUTAN,
            "   " to AlasanTanpaTitik.BUKAN_TAUTAN,
            "javascript:alert(1)//google.com/maps/@3.3,99.1,17z" to AlasanTanpaTitik.BUKAN_TAUTAN,
            "https://www.google.com/maps/@91.5,99.1625,17z" to AlasanTanpaTitik.TITIK_TIDAK_ADA,
            "https://www.google.com/maps/@3.3,181.2,17z" to AlasanTanpaTitik.TITIK_TIDAK_ADA
        )
        kasus.forEach { (tautan, harapan) -> assertEquals(tautan, harapan, alasan(tautan)) }
    }

    @Test
    fun `tautan pendek dan tanpa titik tetap boleh disimpan, situs lain tidak`() {
        assertTrue(tautanMapsBolehDisimpan("https://maps.app.goo.gl/AbCdEf123"))
        assertTrue(tautanMapsBolehDisimpan("https://www.google.com/maps/place/Tebing+Tinggi"))
        assertFalse(tautanMapsBolehDisimpan("https://www.openstreetmap.org/#map=17/3.3285/99.1625"))
        assertFalse(tautanMapsBolehDisimpan("Jl. Sudirman No. 1"))
    }

    @Test
    fun `tautan buka titik memakai API pencarian Google Maps`() {
        assertEquals(
            "https://www.google.com/maps/search/?api=1&query=3.3285%2C99.1625",
            tautanBukaTitik(Titik(3.3285, 99.1625))
        )
    }
}
