package id.desainajadulu.fitur.produksi.layar

import id.desainajadulu.core.data.pembayaran.AntreanBukti
import id.desainajadulu.core.data.pembayaran.JenisBukti

/** Ringkasan foto progres yang belum sampai server untuk satu SPK. */
data class FotoTertunda(val menunggu: Int = 0, val gagal: Int = 0)

/**
 * Antrean unggah foto progres (TASK-056). Foto disimpan di HP lebih dulu, lalu dikirim pekerja latar saat ada sinyal,
 * sehingga foto dari lokasi proyek tanpa sinyal tetap terkirim setelah koneksi pulih.
 */
interface AntreanFotoProgres {
    suspend fun titipkan(spkId: String, tahapId: String?, isi: ByteArray)

    /** Foto tertunda per SPK. */
    suspend fun tertunda(): Map<String, FotoTertunda>
}

/** Memakai antrean bukti bersama (WorkManager, tahan mati) dengan jenis [JenisBukti.PROGRES_SPK]. */
class AntreanFotoProgresBukti(private val antrean: AntreanBukti, private val jadwalkan: () -> Unit) :
    AntreanFotoProgres {
    override suspend fun titipkan(spkId: String, tahapId: String?, isi: ByteArray) {
        antrean.tambah(JenisBukti.PROGRES_SPK, spkId, isi, TIPE_JPEG, tahapId)
        jadwalkan()
    }

    override suspend fun tertunda(): Map<String, FotoTertunda> = antrean.daftar()
        .filter { it.jenis == JenisBukti.PROGRES_SPK }
        .groupBy { it.targetId }
        .mapValues { (_, b) ->
            FotoTertunda(menunggu = b.count { it.galatPermanen == null }, gagal = b.count { it.galatPermanen != null })
        }

    private companion object {
        const val TIPE_JPEG = "image/jpeg"
    }
}
