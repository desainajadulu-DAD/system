package id.desainajadulu.fitur.asisten.layar

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import com.openui.compose.OpenUIActionEvent
import id.desainajadulu.core.data.asisten.AsistenRepository
import id.desainajadulu.core.data.asisten.PesanAsisten
import id.desainajadulu.core.data.asisten.PotonganAsisten
import kotlinx.coroutines.Job
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch

/** Satu pesan di layar. [isi] dikirim ke model; [tampil] ditampilkan bila berbeda (tekan tombol jawaban). */
data class PesanObrolan(
    val id: Long,
    val peran: String,
    val isi: String,
    val tampil: String? = null,
    val keadaanTersimpan: String? = null
)

/** Keadaan layar Asisten Owner. Riwayat hanya di memori; hilang saat aplikasi ditutup. */
data class KeadaanAsisten(
    val pesan: List<PesanObrolan> = emptyList(),
    val mengalir: Boolean = false,
    val status: String? = null,
    val galat: String? = null
)

/** Tautan dari jawaban yang perlu ditangani layar. */
sealed interface PermintaanTautan {
    data class Luar(val alamat: String) : PermintaanTautan

    data class Internal(val jalur: String) : PermintaanTautan

    data object Ditolak : PermintaanTautan
}

class AsistenViewModel(private val repositori: AsistenRepository) : ViewModel() {
    private val _keadaan = MutableStateFlow(KeadaanAsisten())
    val keadaan: StateFlow<KeadaanAsisten> = _keadaan.asStateFlow()
    private var pekerjaan: Job? = null
    private var idBerikut = 0L

    /** Mengirim [teks] ke asisten. Diabaikan bila kosong atau jawaban sebelumnya masih mengalir. */
    fun kirim(teks: String, tampil: String? = null) {
        val isi = teks.trim()
        if (isi.isEmpty() || _keadaan.value.mengalir) return
        val pengguna = PesanObrolan(idBerikut++, PesanAsisten.PENGGUNA, isi, tampil)
        val jawaban = PesanObrolan(idBerikut++, PesanAsisten.ASISTEN, "")
        val riwayat = _keadaan.value.pesan.filter { it.isi.isNotEmpty() } + pengguna
        _keadaan.value = KeadaanAsisten(pesan = riwayat + jawaban, mengalir = true)
        pekerjaan = viewModelScope.launch {
            repositori.alirkan(riwayat.map { PesanAsisten(it.peran, it.isi) }).collect { potongan ->
                when (potongan) {
                    is PotonganAsisten.Teks -> ubahJawaban(jawaban.id) { it.copy(isi = it.isi + potongan.isi) }
                    is PotonganAsisten.Status -> _keadaan.update { it.copy(status = potongan.isi) }
                    is PotonganAsisten.Galat -> _keadaan.update { it.copy(galat = potongan.pesan) }
                }
            }
            selesai()
        }
    }

    /** Menghentikan jawaban yang sedang mengalir; bagian yang sudah tiba tetap tampil. */
    fun hentikan() {
        pekerjaan?.cancel()
        selesai()
    }

    /** Mengirim ulang pertanyaan terakhir setelah galat. */
    fun cobaLagi() {
        val terakhir = _keadaan.value.pesan.lastOrNull { it.peran == PesanAsisten.PENGGUNA } ?: return
        _keadaan.update { k -> k.copy(pesan = k.pesan.filter { it.id != terakhir.id }, galat = null) }
        kirim(terakhir.isi, terakhir.tampil)
    }

    fun obrolanBaru() {
        pekerjaan?.cancel()
        _keadaan.value = KeadaanAsisten()
    }

    fun simpanKeadaan(id: Long, json: String) = ubahJawaban(id) { it.copy(keadaanTersimpan = json) }

    /**
     * Menangani tekan tombol di jawaban. Lanjut obrolan dikirim sebagai pesan berikutnya dengan konteks
     * dan isian formulir pada baris sendiri (format panduan OpenUI); tautan dikembalikan ke layar.
     */
    fun tanganiAksi(aksi: OpenUIActionEvent): PermintaanTautan? = when (aksi) {
        is OpenUIActionEvent.ContinueConversation -> {
            val baris = buildList {
                add(aksi.message)
                aksi.context?.let { add("Context: " + it.toJson()) }
                aksi.formState?.let { add("Form state: " + it.toJson()) }
            }
            kirim(baris.joinToString("\n"), tampil = aksi.message)
            null
        }
        is OpenUIActionEvent.OpenUrl -> tautan(aksi.url)
        is OpenUIActionEvent.Custom -> null
    }

    private fun tautan(alamat: String): PermintaanTautan = when {
        alamat.startsWith("https://") -> PermintaanTautan.Luar(alamat)
        alamat.startsWith("/") && !alamat.startsWith("//") -> PermintaanTautan.Internal(alamat)
        else -> PermintaanTautan.Ditolak
    }

    private fun selesai() {
        // Jawaban kosong dibuang agar riwayat yang dikirim ulang tetap sah.
        _keadaan.update { k ->
            k.copy(
                mengalir = false,
                status = null,
                pesan = k.pesan.filterNot {
                    it.peran == PesanAsisten.ASISTEN &&
                        it.isi.isEmpty()
                }
            )
        }
    }

    private fun ubahJawaban(id: Long, ubah: (PesanObrolan) -> PesanObrolan) {
        _keadaan.update { k -> k.copy(pesan = k.pesan.map { if (it.id == id) ubah(it) else it }) }
    }
}
