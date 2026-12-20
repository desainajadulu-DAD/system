plugins {
    alias(libs.plugins.android.application)
    alias(libs.plugins.kotlin.compose)
    alias(libs.plugins.ksp)
    alias(libs.plugins.hilt)
}

// Sumber data (TASK-009): `contoh` = repositori palsu dari data contoh kontrak, `api` = server sungguhan.
// Bawaan: debug memakai data contoh, rilis memakai API. Ganti lewat properti Gradle, misalnya
// ./gradlew assembleDebug -Pdad.sumberData=api -Pdad.alamatApi=https://alamat-server
val sumberDataDebug = providers.gradleProperty("dad.sumberData").getOrElse("contoh")
val sumberDataRilis = providers.gradleProperty("dad.sumberData").getOrElse("api")
val alamatApi = providers.gradleProperty("dad.alamatApi").getOrElse("")

android {
    namespace = "id.desainajadulu.internal"
    compileSdk {
        version =
            release(libs.versions.compileSdk.get().toInt()) {
                minorApiLevel = libs.versions.compileSdkMinor.get().toInt()
            }
    }

    defaultConfig {
        applicationId = "id.desainajadulu.internal"
        minSdk = libs.versions.minSdk.get().toInt()
        targetSdk = libs.versions.targetSdk.get().toInt()
        versionCode = 1
        versionName = "0.1.0"
        testInstrumentationRunner = "androidx.test.runner.AndroidJUnitRunner"
    }

    androidResources {
        // Aplikasi hanya berbahasa Indonesia; sumber daya bahasa lain dari pustaka dibuang.
        localeFilters += listOf("id")
    }

    buildTypes {
        debug {
            buildConfigField("String", "SUMBER_DATA", "\"$sumberDataDebug\"")
            buildConfigField("String", "ALAMAT_API", "\"$alamatApi\"")
        }
        release {
            buildConfigField("String", "SUMBER_DATA", "\"$sumberDataRilis\"")
            buildConfigField("String", "ALAMAT_API", "\"$alamatApi\"")
            isMinifyEnabled = true
            proguardFiles(getDefaultProguardFile("proguard-android-optimize.txt"), "proguard-rules.pro")
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }

    buildFeatures {
        compose = true
        buildConfig = true
    }

    testOptions {
        unitTests.isIncludeAndroidResources = true
    }
}

kotlin {
    compilerOptions {
        jvmTarget.set(org.jetbrains.kotlin.gradle.dsl.JvmTarget.JVM_17)
        allWarningsAsErrors.set(true)
    }
}

dependencies {
    implementation(project(":core:desain"))
    implementation(project(":core:umum"))
    implementation(project(":core:jaringan"))
    implementation(project(":core:data"))
    implementation(project(":fitur:akses"))
    implementation(project(":fitur:kasir"))
    implementation(project(":fitur:asisten"))
    implementation(project(":fitur:pelanggan"))
    implementation(project(":fitur:katalog"))
    implementation(project(":fitur:penawaran"))
    implementation(project(":fitur:pesanan"))
    implementation(project(":fitur:pembayaran"))
    implementation(project(":fitur:desain"))
    implementation(project(":fitur:produksi"))
    implementation(project(":fitur:pascaproduksi"))
    implementation(project(":fitur:absensi"))

    implementation(libs.androidx.core.ktx)
    implementation(libs.androidx.activity.compose)
    // FragmentActivity dibutuhkan BiometricPrompt (buka aplikasi dengan sidik jari, TASK-017).
    implementation(libs.androidx.fragment)
    implementation(libs.androidx.lifecycle.runtime.compose)
    implementation(libs.androidx.lifecycle.viewmodel.compose)
    implementation(libs.androidx.navigation.compose)
    implementation(libs.hilt.android)
    ksp(libs.hilt.compiler)
    implementation(libs.androidx.hilt.navigation.compose)

    testImplementation(libs.junit)
    testImplementation(libs.kotlinx.coroutines.test)
    testImplementation(libs.robolectric)
    testImplementation(libs.androidx.test.core)
    testImplementation(libs.androidx.test.ext.junit)
    // Espresso untuk menekan tombol kembali HP di tes navigasi (termasuk saat bottom sheet terbuka).
    testImplementation(libs.androidx.test.espresso.core)
    testImplementation(libs.androidx.compose.ui.test.junit4)
    debugImplementation(libs.androidx.compose.ui.test.manifest)
}
