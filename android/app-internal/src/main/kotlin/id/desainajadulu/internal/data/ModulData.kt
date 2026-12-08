package id.desainajadulu.internal.data

import dagger.Module
import dagger.Provides
import dagger.hilt.InstallIn
import dagger.hilt.components.SingletonComponent
import id.desainajadulu.core.data.KonfigurasiData
import id.desainajadulu.core.data.PabrikRepositori
import id.desainajadulu.core.data.kesehatan.KesehatanRepository
import id.desainajadulu.internal.BuildConfig
import javax.inject.Singleton

/**
 * Penyedia repositori untuk Hilt. Sumber data (contoh atau API) dibaca dari `BuildConfig`,
 * yang diisi properti Gradle `dad.sumberData` dan `dad.alamatApi` (lihat `build.gradle.kts`).
 */
@Module
@InstallIn(SingletonComponent::class)
object ModulData {
    fun konfigurasiBuild(): KonfigurasiData = KonfigurasiData.dari(BuildConfig.SUMBER_DATA, BuildConfig.ALAMAT_API)

    @Provides
    @Singleton
    fun pabrikRepositori(): PabrikRepositori = PabrikRepositori(konfigurasiBuild())

    @Provides
    fun kesehatanRepository(pabrik: PabrikRepositori): KesehatanRepository = pabrik.kesehatan()
}
