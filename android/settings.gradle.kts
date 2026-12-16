pluginManagement {
    repositories {
        google {
            content {
                includeGroupByRegex("com\\.android.*")
                includeGroupByRegex("com\\.google.*")
                includeGroupByRegex("androidx.*")
            }
        }
        mavenCentral()
        gradlePluginPortal()
    }
}

dependencyResolutionManagement {
    repositoriesMode.set(RepositoriesMode.FAIL_ON_PROJECT_REPOS)
    repositories {
        google()
        mavenCentral()
    }
}

rootProject.name = "dad-android"

include(":app-internal")
include(":app-member")
include(":core:desain")
include(":core:jaringan")
include(":core:data")
include(":core:umum")
include(":core:printer")
include(":core:kamera")
include(":fitur:akses")
include(":fitur:kasir")
include(":fitur:asisten")
include(":fitur:pelanggan")
include(":fitur:penawaran")
include(":fitur:katalog")
include(":fitur:pesanan")
include(":fitur:pembayaran")
include(":fitur:desain")
include(":fitur:produksi")
include(":fitur:pascaproduksi")
include(":fitur:absensi")
