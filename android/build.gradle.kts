// Berkas build akar: hanya mendaftarkan plugin dan pemeriksa kode untuk semua modul.
plugins {
    alias(libs.plugins.android.application) apply false
    alias(libs.plugins.android.library) apply false
    // Kotlin Android tidak diterapkan di modul (AGP 9 sudah membawa Kotlin bawaan);
    // dideklarasikan di sini agar versi Kotlin mengikuti katalog.
    alias(libs.plugins.kotlin.android) apply false
    alias(libs.plugins.kotlin.compose) apply false
    alias(libs.plugins.kotlin.serialization) apply false
    alias(libs.plugins.ksp) apply false
    alias(libs.plugins.openui) apply false
    alias(libs.plugins.hilt) apply false
    alias(libs.plugins.ktlint) apply false
    alias(libs.plugins.detekt) apply false
}

subprojects {
    apply(plugin = "org.jlleitschuh.gradle.ktlint")
    apply(plugin = "dev.detekt")

    extensions.configure<org.jlleitschuh.gradle.ktlint.KtlintExtension> {
        android.set(true)
        ignoreFailures.set(false)
        reporters {
            reporter(org.jlleitschuh.gradle.ktlint.reporter.ReporterType.PLAIN)
        }
    }

    extensions.configure<dev.detekt.gradle.extensions.DetektExtension> {
        buildUponDefaultConfig.set(true)
        allRules.set(false)
        ignoreFailures.set(false)
        config.setFrom(rootProject.files("config/detekt/detekt.yml"))
        source.setFrom("src/main/java", "src/main/kotlin", "src/test/java", "src/test/kotlin")
    }
}
