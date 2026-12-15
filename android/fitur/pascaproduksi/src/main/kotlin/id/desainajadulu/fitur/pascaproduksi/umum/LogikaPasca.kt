package id.desainajadulu.fitur.pascaproduksi.umum

import android.net.Uri
import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import id.desainajadulu.core.data.HasilData
import id.desainajadulu.core.umum.LocaleIndonesia
import id.desainajadulu.core.umum.Titik
import id.desainajadulu.core.umum.ZonaWib
import id.desainajadulu.core.umum.tautanBukaTitik
import java.time.LocalDate
import java.time.OffsetDateTime
import java.time.format.DateTimeFormatter
import java.time.format.DateTimeParseException
import kotlinx.coroutines.Job
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch

internal const val STATUS_KONFLIK = 409
internal const val KODE_TIDAK_DITEMUKAN = "TIDAK_DITEMUKAN"
internal const val TIPE_FOTO_JPEG = "image/jpeg"

/**
 * Kunci idempotensi per tindakan. Kunci dipakai ulang selama isi permintaannya sama, agar ketukan ganda atau sambungan
 * putus tidak mencatat dua kali. Setelah server memutuskan (berhasil atau ditolak), kunci dilepas.
 */
internal class PenjagaKunci(private val buat: () -> String) {
    private val peta = mutableMapOf<String, Pair<Any, String>>()

    fun ambil(tanda: String, isi: Any): String {
        val ada = peta[tanda]
        if (ada != null && ada.first == isi) return ada.second
        return buat().also { peta[tanda] = isi to it }
    }

    fun lepas(tanda: String) {
        peta.remove(tanda)
    }

    /** Galat jaringan (status 0) menyimpan kunci untuk dicoba lagi; galat dari server berarti sudah diputuskan. */
    fun setelahGalat(tanda: String, status: Int) {
        if (status != 0) lepas(tanda)
    }
}

/** Satu halaman antrean dari server. */
data class Halaman<T>(val item: List<T>, val kursor: String?)

data class KeadaanAntrean<T>(
    val item: List<T> = emptyList(),
    val kursor: String? = null,
    val memuat: Boolean = true,
    val memuatBerikutnya: Boolean = false,
    val galat: Boolean = false,
    val pesanGalat: String? = null
)

/** Antrean berhalaman untuk QC dan serah terima; urutan dari server. */
class AntreanViewModel<T>(
    private val kunci: (T) -> String,
    private val ambil: suspend (kursor: String?) -> HasilData<Halaman<T>>
) : ViewModel() {
    private val _keadaan = MutableStateFlow(KeadaanAntrean<T>())
    val keadaan: StateFlow<KeadaanAntrean<T>> = _keadaan.asStateFlow()
    private var tugas: Job? = null

    init {
        muat()
    }

    fun muat() {
        tugas?.cancel()
        tugas = viewModelScope.launch {
            _keadaan.update { it.copy(memuat = true, galat = false, pesanGalat = null) }
            when (val hasil = ambil(null)) {
                is HasilData.Berhasil -> _keadaan.update {
                    it.copy(item = hasil.data.item, kursor = hasil.data.kursor, memuat = false)
                }
                is HasilData.Galat -> _keadaan.update {
                    it.copy(item = emptyList(), memuat = false, galat = true, pesanGalat = hasil.pesan)
                }
            }
        }
    }

    fun muatBerikutnya() {
        val k = _keadaan.value
        val kursor = k.kursor ?: return
        if (k.memuatBerikutnya || k.memuat) return
        tugas = viewModelScope.launch {
            _keadaan.update { it.copy(memuatBerikutnya = true) }
            when (val hasil = ambil(kursor)) {
                is HasilData.Berhasil -> _keadaan.update {
                    it.copy(
                        item = (it.item + hasil.data.item).distinctBy(kunci),
                        kursor = hasil.data.kursor,
                        memuatBerikutnya = false
                    )
                }
                is HasilData.Galat -> _keadaan.update { it.copy(memuatBerikutnya = false) }
            }
        }
    }
}

/** Mengubah isi [HasilData.Berhasil] tanpa menyentuh galat. */
internal inline fun <A, B> HasilData<A>.peta(ubah: (A) -> B): HasilData<B> = when (this) {
    is HasilData.Berhasil -> HasilData.Berhasil(ubah(data))
    is HasilData.Galat -> this
}

private val formatTanggal: DateTimeFormatter = DateTimeFormatter.ofPattern("d MMM yyyy", LocaleIndonesia)
private val formatJadwal: DateTimeFormatter =
    DateTimeFormatter.ofPattern("EEEE, d MMM yyyy, HH.mm", LocaleIndonesia).withZone(ZonaWib)
private val formatWaktu: DateTimeFormatter =
    DateTimeFormatter.ofPattern("d MMM yyyy, HH.mm", LocaleIndonesia).withZone(ZonaWib)

/** Titik singkatan setelah huruf ("Des.") dibuang; titik jam ("15.10") tidak tersentuh. */
private val titikSingkatan = Regex("""(?<=\p{L})\.""")

private fun rapikan(teks: String) = teks.replace(titikSingkatan, "")

/** `2026-12-15` menjadi `15 Des 2026`. Teks yang bukan tanggal dikembalikan apa adanya. */
fun tanggalPasca(iso: String): String = try {
    rapikan(LocalDate.parse(iso).format(formatTanggal))
} catch (_: DateTimeParseException) {
    iso
}

/** Jadwal instalasi (ISO dengan zona) menjadi `Minggu, 20 Des 2026, 10.00` WIB. */
fun jadwalPasca(iso: String): String = try {
    rapikan(formatJadwal.format(OffsetDateTime.parse(iso)))
} catch (_: DateTimeParseException) {
    iso
}

/** Waktu server (ISO dengan zona) menjadi `13 Des 2026, 15.10` WIB. */
fun waktuPasca(iso: String): String = try {
    rapikan(formatWaktu.format(OffsetDateTime.parse(iso)))
} catch (_: DateTimeParseException) {
    iso
}

/** Tautan Google Maps: titik bila sudah ditandai, selain itu pencarian alamat. */
fun tautanMaps(alamat: String, lintang: Double?, bujur: Double?): String = if (lintang != null && bujur != null) {
    tautanBukaTitik(Titik(lintang, bujur))
} else {
    "https://www.google.com/maps/search/?api=1&query=${Uri.encode(alamat)}"
}
