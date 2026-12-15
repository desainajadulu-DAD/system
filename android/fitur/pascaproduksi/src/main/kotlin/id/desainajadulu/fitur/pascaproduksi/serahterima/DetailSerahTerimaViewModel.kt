package id.desainajadulu.fitur.pascaproduksi.serahterima

import androidx.annotation.StringRes
import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import id.desainajadulu.core.data.HasilData
import id.desainajadulu.core.data.serahterima.CaraSerahTerima
import id.desainajadulu.core.data.serahterima.DetailSerahTerima
import id.desainajadulu.core.data.serahterima.JenisFotoSerahTerima
import id.desainajadulu.core.data.serahterima.JumlahItem
import id.desainajadulu.core.data.serahterima.KodeTindakanSerahTerima
import id.desainajadulu.core.data.serahterima.KondisiBarang
import id.desainajadulu.core.data.serahterima.PANJANG_MAKS_TANDA_TANGAN
import id.desainajadulu.core.data.serahterima.PANJANG_MIN_CATATAN_KONDISI
import id.desainajadulu.core.data.serahterima.PANJANG_MIN_NAMA_PENERIMA
import id.desainajadulu.core.data.serahterima.PANJANG_MIN_RESI
import id.desainajadulu.core.data.serahterima.PermintaanSerahkan
import id.desainajadulu.core.data.serahterima.ResponsSerahTerima
import id.desainajadulu.core.data.serahterima.SerahTerimaRepository
import id.desainajadulu.core.data.serahterima.StatusSerahTerima
import id.desainajadulu.fitur.pascaproduksi.R
import id.desainajadulu.fitur.pascaproduksi.umum.KODE_TIDAK_DITEMUKAN
import id.desainajadulu.fitur.pascaproduksi.umum.PenjagaKunci
import id.desainajadulu.fitur.pascaproduksi.umum.PesanPasca
import id.desainajadulu.fitur.pascaproduksi.umum.STATUS_KONFLIK
import id.desainajadulu.fitur.pascaproduksi.umum.TIPE_FOTO_JPEG
import java.util.UUID
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch

/** Isian serah terima yang belum disimpan. [jumlah] berupa teks ketikan per item. */
data class IsianSerahTerima(
    val cara: String? = null,
    val jumlah: Map<String, String> = emptyMap(),
    val kondisi: String = KondisiBarang.BAIK,
    val catatanKondisi: String = "",
    val nomorResi: String = "",
    val kurir: String = "",
    val namaPenerima: String = "",
    /** Tanda tangan PNG dalam base64; `null` bila papan masih kosong. */
    val tandaTanganPng: String? = null
) {
    companion object {
        /** Isian awal: instalasi untuk Jalur Proyek, ambil di toko untuk lainnya; jumlah diisi sisa tiap item. */
        fun awal(s: DetailSerahTerima) = IsianSerahTerima(
            cara = CaraSerahTerima.INSTALASI.takeIf { it in s.caraTersedia } ?: s.caraTersedia.firstOrNull(),
            jumlah = s.item.filter { it.sisa > 0 }.associate { it.id to it.sisa.toString() }
        )
    }
}

/** Jumlah ketikan yang sah (0 sampai sisa) per item; `null` bila ada yang tidak sah. */
fun jumlahSah(s: DetailSerahTerima, isian: IsianSerahTerima): List<JumlahItem>? {
    val ketikan = s.item.filter { it.sisa > 0 }.map { item ->
        item to isian.jumlah[item.id].orEmpty().trim().ifEmpty { "0" }.toIntOrNull()
    }
    val sah = ketikan.all { (item, n) -> n != null && n in 0..item.sisa }
    val hasil = ketikan.mapNotNull { (item, n) -> n?.takeIf { it > 0 }?.let { JumlahItem(item.id, it) } }
    return hasil.takeIf { sah && it.isNotEmpty() }
}

/**
 * Alasan isian belum bisa disimpan, urut dari atas layar; `null` bila lengkap. Aturannya sama dengan kontrak
 * `PermintaanSerahkan`. Kunci saldo tidak di sini: alasannya datang dari `tindakan` server.
 */
@StringRes
@Suppress("CyclomaticComplexMethod") // satu aturan per baris, sama urutannya dengan kontrak
fun alasanIsianSerahTerima(s: DetailSerahTerima, isian: IsianSerahTerima): Int? {
    val cara = isian.cara
    val sesudah = s.fotoBaru.any { it.jenis == JenisFotoSerahTerima.SESUDAH }
    return when {
        cara == null || cara !in s.caraTersedia -> R.string.srt_isian_cara
        jumlahSah(s, isian) == null -> R.string.srt_isian_jumlah
        cara == CaraSerahTerima.EKSPEDISI && isian.nomorResi.trim().length < PANJANG_MIN_RESI -> R.string.srt_isian_resi
        isian.kondisi == KondisiBarang.ADA_CATATAN &&
            isian.catatanKondisi.trim().length < PANJANG_MIN_CATATAN_KONDISI -> R.string.srt_isian_kondisi
        cara == CaraSerahTerima.INSTALASI && !sesudah -> R.string.srt_isian_foto_sesudah
        isian.namaPenerima.trim().length < PANJANG_MIN_NAMA_PENERIMA -> R.string.srt_isian_nama
        isian.tandaTanganPng.isNullOrEmpty() -> R.string.srt_isian_ttd
        isian.tandaTanganPng.length > PANJANG_MAKS_TANDA_TANGAN -> R.string.srt_isian_ttd_besar
        else -> null
    }
}

data class KeadaanDetailSerahTerima(
    val data: DetailSerahTerima? = null,
    val memuat: Boolean = true,
    val galat: Boolean = false,
    val pesanGalat: String? = null,
    val tidakDitemukan: Boolean = false,
    val isian: IsianSerahTerima = IsianSerahTerima(),
    /** Kode tindakan yang sedang berjalan (foto memakai `UNGGAH_FOTO:<jenis>`). */
    val proses: String? = null,
    val pesan: PesanPasca? = null
)

/**
 * Rincian serah terima (TASK-057, SRT-01 sampai SRT-05): cara serah terima, jumlah per item (boleh bertahap), kondisi,
 * resi ekspedisi, foto (sebelum dan sesudah untuk instalasi Proyek), nama penerima, dan tanda tangan di layar.
 * Tombol dari `tindakan` server: terkunci selama saldo belum lunas dan tempo belum disetujui.
 */
@Suppress("TooManyFunctions") // satu fungsi per isian formulir, dipanggil langsung dari layar
class DetailSerahTerimaViewModel(
    private val repositori: SerahTerimaRepository,
    private val id: String,
    buatKunci: () -> String = { UUID.randomUUID().toString() }
) : ViewModel() {
    private val _keadaan = MutableStateFlow(KeadaanDetailSerahTerima())
    val keadaan: StateFlow<KeadaanDetailSerahTerima> = _keadaan.asStateFlow()
    private val kunci = PenjagaKunci(buatKunci)

    init {
        muat()
    }

    fun muat() {
        viewModelScope.launch {
            _keadaan.update { it.copy(memuat = it.data == null, galat = false, tidakDitemukan = false) }
            when (val hasil = repositori.detail(id)) {
                is HasilData.Berhasil -> terima(hasil.data.serahTerima, aturUlang = false)
                is HasilData.Galat -> _keadaan.update {
                    it.copy(
                        memuat = false,
                        galat = it.data == null,
                        pesanGalat = hasil.pesan,
                        tidakDitemukan = hasil.kode == KODE_TIDAK_DITEMUKAN
                    )
                }
            }
        }
    }

    fun pesanTerbaca() {
        _keadaan.update { it.copy(pesan = null) }
    }

    fun pilihCara(cara: String) = ubah { it.copy(cara = cara) }

    fun ubahJumlah(itemId: String, teks: String) = ubah { it.copy(jumlah = it.jumlah + (itemId to teks)) }

    fun pilihKondisi(kondisi: String) = ubah { it.copy(kondisi = kondisi) }

    fun ubahCatatanKondisi(teks: String) = ubah { it.copy(catatanKondisi = teks) }

    fun ubahResi(teks: String) = ubah { it.copy(nomorResi = teks) }

    fun ubahKurir(teks: String) = ubah { it.copy(kurir = teks) }

    fun ubahNamaPenerima(teks: String) = ubah { it.copy(namaPenerima = teks) }

    fun ubahTandaTangan(png: String?) = ubah { it.copy(tandaTanganPng = png) }

    /** Foto dikirim langsung; penyerahan merujuk id foto yang sudah diterima server. */
    fun unggahFoto(jenis: String, isi: ByteArray) {
        val kode = "${KodeTindakanSerahTerima.UNGGAH_FOTO}:$jenis"
        jalankan(kode, R.string.srt_foto_terkirim, aturUlang = false) {
            repositori.unggahFoto(id, jenis, isi, TIPE_FOTO_JPEG)
        }
    }

    fun serahkan() {
        val k = _keadaan.value
        val s = k.data
        val i = k.isian
        val cara = i.cara
        // Isian lengkap menjamin cara dan jumlah sah; tombol juga nonaktif selama alasan masih ada.
        val jumlah = s?.takeIf { alasanIsianSerahTerima(it, i) == null }?.let { jumlahSah(it, i) }
        if (s == null || cara == null || jumlah == null) return
        val ekspedisi = cara == CaraSerahTerima.EKSPEDISI
        val adaCatatan = i.kondisi == KondisiBarang.ADA_CATATAN
        val isi = PermintaanSerahkan(
            kunciIdempotensi = "",
            versiData = s.versiData,
            cara = cara,
            nomorResi = i.nomorResi.trim().takeIf { ekspedisi },
            kurir = i.kurir.trim().takeIf { ekspedisi && it.isNotEmpty() },
            jumlah = jumlah,
            kondisi = i.kondisi,
            catatanKondisi = i.catatanKondisi.trim().takeIf { adaCatatan },
            namaPenerima = i.namaPenerima.trim(),
            tandaTanganPng = i.tandaTanganPng.orEmpty(),
            fotoId = s.fotoBaru.map { it.id }
        )
        val kode = KodeTindakanSerahTerima.SERAHKAN
        val sebagian = jumlah.sumOf { it.jumlah } < s.item.sumOf { it.sisa }
        jalankan(kode, if (sebagian) R.string.srt_tersimpan_sebagian else R.string.srt_tersimpan, aturUlang = true) {
            repositori.serahkan(id, isi.copy(kunciIdempotensi = kunci.ambil(kode, isi)))
        }
    }

    private fun jalankan(
        kode: String,
        @StringRes berhasil: Int,
        aturUlang: Boolean,
        kirim: suspend () -> HasilData<ResponsSerahTerima>
    ) {
        if (_keadaan.value.proses != null) return
        viewModelScope.launch {
            _keadaan.update { it.copy(proses = kode) }
            when (val hasil = kirim()) {
                is HasilData.Berhasil -> {
                    kunci.lepas(kode)
                    terima(hasil.data.serahTerima, aturUlang)
                    pesan(PesanPasca.Berhasil(berhasil))
                }
                is HasilData.Galat -> {
                    kunci.setelahGalat(kode, hasil.status)
                    pesan(PesanPasca.Gagal(hasil.pesan))
                    // Data berubah di tempat lain: muat ulang agar tombol dan versiData segar.
                    if (hasil.status == STATUS_KONFLIK) muat()
                }
            }
            _keadaan.update { it.copy(proses = null) }
        }
    }

    private fun ubah(ubah: (IsianSerahTerima) -> IsianSerahTerima) {
        _keadaan.update { it.copy(isian = ubah(it.isian)) }
    }

    /** Isian diisi awal saat pertama dimuat dan setelah penyerahan tersimpan; selain itu dipertahankan. */
    private fun terima(s: DetailSerahTerima, aturUlang: Boolean) {
        _keadaan.update {
            val awal = it.data == null || aturUlang
            it.copy(
                data = s,
                memuat = false,
                galat = false,
                tidakDitemukan = false,
                isian = if (awal && s.status != StatusSerahTerima.SELESAI) IsianSerahTerima.awal(s) else it.isian
            )
        }
    }

    private fun pesan(p: PesanPasca) {
        _keadaan.update { it.copy(pesan = p) }
    }
}
