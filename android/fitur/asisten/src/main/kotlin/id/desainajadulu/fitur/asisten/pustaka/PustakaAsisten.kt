package id.desainajadulu.fitur.asisten.pustaka

import com.openui.compose.OpenUILibrary

/**
 * Pustaka OpenUI aplikasi Android: semua komponen yang boleh ditulis model untuk Asisten Owner.
 * Berkas ini sengaja tanpa deklarasi khusus Android agar `./gradlew :fitur:asisten:openuiExportSpec`
 * bisa memuatnya di JVM dan menulis spesifikasi untuk server.
 */
val PustakaAsisten: OpenUILibrary = OpenUILibrary(FiturAsistenOpenUI, root = LayarJawabanComponent)
