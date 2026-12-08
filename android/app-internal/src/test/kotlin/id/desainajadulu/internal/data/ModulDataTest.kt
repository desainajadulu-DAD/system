package id.desainajadulu.internal.data

import id.desainajadulu.core.data.HasilData
import id.desainajadulu.core.data.SumberData
import id.desainajadulu.core.data.kesehatan.FakeKesehatanRepository
import kotlinx.coroutines.test.runTest
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

class ModulDataTest {
    @Test
    fun `build debug bawaan memakai data contoh`() {
        assertEquals(SumberData.CONTOH, ModulData.konfigurasiBuild().sumber)
    }

    @Test
    fun `repositori kesehatan dari konfigurasi build membaca data contoh kontrak`() = runTest {
        val repo = ModulData.kesehatanRepository(ModulData.pabrikRepositori())
        assertTrue(repo is FakeKesehatanRepository)
        assertTrue(repo.periksa() is HasilData.Berhasil)
    }
}
