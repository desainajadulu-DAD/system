package id.desainajadulu.internal.data

import android.content.Context
import dagger.Module
import dagger.Provides
import dagger.hilt.InstallIn
import dagger.hilt.android.qualifiers.ApplicationContext
import dagger.hilt.components.SingletonComponent
import id.desainajadulu.core.data.KonfigurasiData
import id.desainajadulu.core.data.PabrikRepositori
import id.desainajadulu.core.data.kesehatan.KesehatanRepository
import id.desainajadulu.core.jaringan.PemegangSesi
import id.desainajadulu.internal.AplikasiDadTim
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

    /** Pabrik dengan [pemegangSesi] agar setiap permintaan API membawa token sesi login (TASK-017). */
    fun buatPabrik(pemegangSesi: PemegangSesi? = null): PabrikRepositori =
        PabrikRepositori(konfigurasiBuild(), pemegangSesi = pemegangSesi)

    /** Pabrik yang sama dengan milik aplikasi, sehingga hanya ada satu klien jaringan dan satu sesi. */
    @Provides
    @Singleton
    fun pabrikRepositori(@ApplicationContext konteks: Context): PabrikRepositori =
        (konteks.applicationContext as AplikasiDadTim).pabrikRepositori

    @Provides
    fun kesehatanRepository(pabrik: PabrikRepositori): KesehatanRepository = pabrik.kesehatan()
}
