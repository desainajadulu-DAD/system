package id.desainajadulu.core.data.asisten

import kotlinx.coroutines.flow.Flow
import kotlinx.serialization.Serializable

// Kontrak mengikuti `server/src/modul/asisten/permintaan.ts` dan baris NDJSON `server/src/modul/asisten/layanan.ts`.

/** Satu pesan obrolan yang dikirim ke server. Jawaban asisten dikirim balik apa adanya (OpenUI Lang). */
@Serializable
data class PesanAsisten(val peran: String, val isi: String) {
    companion object {
        const val PENGGUNA = "pengguna"
        const val ASISTEN = "asisten"
    }
}

/**
 * Isi POST /api/v1/asisten dari aplikasi Android: server memakai pustaka komponen Compose DAD.
 * [klien] sengaja tanpa nilai bawaan: JSON proyek tidak menulis nilai bawaan, padahal server wajib menerimanya.
 */
@Serializable
data class PermintaanAsisten(val pesan: List<PesanAsisten>, val klien: String)

const val KLIEN_ANDROID = "android"

/** Potongan aliran jawaban. */
sealed interface PotonganAsisten {
    /** Sambungan OpenUI Lang berikutnya. */
    data class Teks(val isi: String) : PotonganAsisten

    /** Kemajuan saat asisten memakai alat, misalnya "Mengambil data kasir…". */
    data class Status(val isi: String) : PotonganAsisten

    /** Galat berbahasa Indonesia yang ditampilkan apa adanya; aliran berhenti sesudahnya. */
    data class Galat(val pesan: String) : PotonganAsisten
}

/** Repositori asisten. Layar hanya mengenal antarmuka ini; sumbernya dipilih `PabrikRepositori`. */
interface AsistenRepository {
    /** Mengalirkan jawaban untuk [riwayat] (pesan terakhir dari pengguna). Tidak pernah melempar galat. */
    fun alirkan(riwayat: List<PesanAsisten>): Flow<PotonganAsisten>
}
