package id.desainajadulu.fitur.pascaproduksi.serahterima

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.unit.dp
import id.desainajadulu.core.data.serahterima.CaraSerahTerima
import id.desainajadulu.core.data.serahterima.DetailSerahTerima
import id.desainajadulu.core.data.serahterima.JenisFotoSerahTerima
import id.desainajadulu.core.data.serahterima.KodeTindakanSerahTerima
import id.desainajadulu.core.data.serahterima.KondisiBarang
import id.desainajadulu.core.data.serahterima.PANJANG_MIN_CATATAN_KONDISI
import id.desainajadulu.core.data.serahterima.Penyerahan
import id.desainajadulu.core.desain.TokenDad
import id.desainajadulu.core.desain.WarnaStatusDad
import id.desainajadulu.core.desain.komponen.KartuDad
import id.desainajadulu.core.desain.komponen.TombolKedua
import id.desainajadulu.fitur.pascaproduksi.R
import id.desainajadulu.fitur.pascaproduksi.umum.ChipWarna
import id.desainajadulu.fitur.pascaproduksi.umum.JudulBagian
import id.desainajadulu.fitur.pascaproduksi.umum.Keterangan
import id.desainajadulu.fitur.pascaproduksi.umum.KolomTeksIkat
import id.desainajadulu.fitur.pascaproduksi.umum.PilihanSegmen
import id.desainajadulu.fitur.pascaproduksi.umum.jadwalPasca
import id.desainajadulu.fitur.pascaproduksi.umum.namaCara
import id.desainajadulu.fitur.pascaproduksi.umum.namaJalur
import id.desainajadulu.fitur.pascaproduksi.umum.namaStatusSerahTerima
import id.desainajadulu.fitur.pascaproduksi.umum.tanggalPasca
import id.desainajadulu.fitur.pascaproduksi.umum.waktuPasca
import id.desainajadulu.fitur.pascaproduksi.umum.warnaJalur
import id.desainajadulu.fitur.pascaproduksi.umum.warnaStatusSerahTerima

@Composable
internal fun KepalaSerahTerima(s: DetailSerahTerima) {
    KartuDad(Modifier.fillMaxWidth()) {
        FlowRow(
            horizontalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j2),
            verticalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j1)
        ) {
            ChipWarna(stringResource(namaJalur(s.jalur)), warnaJalur(s.jalur))
            ChipWarna(stringResource(namaStatusSerahTerima(s.status)), warnaStatusSerahTerima(s.status))
        }
        Text(s.pesanan.judul, style = MaterialTheme.typography.titleLarge)
        Keterangan("${s.pesanan.nomor} · ${s.pesanan.pelanggan.nama}")
        Text(
            stringResource(
                R.string.srt_pj_tenggat,
                s.penanggungJawab.nama,
                s.tenggat?.let(::tanggalPasca) ?: stringResource(R.string.pas_tanpa_tenggat)
            ),
            style = MaterialTheme.typography.bodySmall
        )
    }
}

@Composable
internal fun JadwalInstalasi(iso: String) {
    Column(Modifier.fillMaxWidth().semantics(mergeDescendants = true) {}) {
        Keterangan(stringResource(R.string.srt_jadwal_instalasi))
        Text(stringResource(R.string.srt_jadwal_wib, jadwalPasca(iso)), style = MaterialTheme.typography.titleSmall)
    }
    HorizontalDivider()
}

/**
 * Status pembayaran tanpa nominal (least privilege): terkunci, lunas, atau tempo disetujui Owner. Aturan bisnis: barang
 * tidak diserahkan sebelum saldo nol kecuali tempo yang disetujui.
 */
@Composable
internal fun KartuPembayaran(s: DetailSerahTerima) {
    val (warna, teks) = when {
        s.terkunci -> WarnaStatusDad.menunggu to R.string.srt_bayar_terkunci
        s.pembayaran.lunas -> WarnaStatusDad.selesai to R.string.srt_bayar_lunas
        else -> WarnaStatusDad.selesai to R.string.srt_bayar_tempo
    }
    Surface(
        modifier = Modifier.fillMaxWidth(),
        shape = RoundedCornerShape(TokenDad.Sudut.besar),
        color = warna.latar,
        contentColor = warna.teks,
        border = BorderStroke(1.dp, warna.garis)
    ) {
        Text(
            stringResource(teks),
            style = MaterialTheme.typography.bodyLarge,
            modifier = Modifier.padding(TokenDad.Jarak.j4)
        )
    }
}

@Composable
internal fun BagianCara(s: DetailSerahTerima, isian: IsianSerahTerima, onPilih: (String) -> Unit) {
    KartuDad(Modifier.fillMaxWidth()) {
        JudulBagian(stringResource(R.string.srt_cara))
        PilihanSegmen(
            pilihan = s.caraTersedia.map { it to stringResource(namaCara(it)) },
            terpilih = isian.cara,
            onPilih = onPilih
        )
        if (s.jalur != "PROYEK") Keterangan(stringResource(R.string.srt_cara_instalasi_proyek))
    }
}

/**
 * Foto serah terima yang belum dipakai penyerahan. Instalasi memisahkan foto sebelum dan sesudah pemasangan; foto
 * sesudah wajib (SRT-03).
 */
@Composable
internal fun BagianFotoSerahTerima(
    s: DetailSerahTerima,
    instalasi: Boolean,
    proses: String?,
    onAmbil: (String) -> Unit
) {
    val ambil = s.tindakan(KodeTindakanSerahTerima.UNGGAH_FOTO)
    val dasar = if (instalasi) {
        listOf(JenisFotoSerahTerima.SEBELUM, JenisFotoSerahTerima.SESUDAH)
    } else {
        listOf(JenisFotoSerahTerima.BARANG)
    }
    val jenis = (dasar + s.fotoBaru.map { it.jenis }).distinct()
    if (ambil == null && s.fotoBaru.isEmpty()) return
    KartuDad(Modifier.fillMaxWidth()) {
        JudulBagian(stringResource(R.string.srt_foto))
        jenis.forEachIndexed { i, j ->
            if (i > 0) HorizontalDivider()
            val foto = s.fotoBaru.filter { it.jenis == j }
            Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                Text(stringResource(namaJenisFoto(j)), style = MaterialTheme.typography.titleSmall)
                Keterangan(stringResource(R.string.srt_foto_jumlah, foto.size))
            }
            if (instalasi && j == JenisFotoSerahTerima.SESUDAH && foto.isEmpty()) {
                ChipWarna(stringResource(R.string.srt_foto_sesudah_wajib), WarnaStatusDad.menunggu)
            }
            foto.forEach {
                Keterangan(stringResource(R.string.srt_foto_oleh, it.oleh.nama, waktuPasca(it.pada)))
            }
            if (ambil != null) {
                val kode = "${KodeTindakanSerahTerima.UNGGAH_FOTO}:$j"
                TombolKedua(
                    teks = stringResource(R.string.srt_ambil_foto, stringResource(namaJenisFoto(j)).lowercase()),
                    onKlik = { onAmbil(j) },
                    modifier = Modifier.fillMaxWidth(),
                    aktif = ambil.boleh && proses == null,
                    memuat = proses == kode,
                    alasanNonaktif = ambil.alasanTidakBoleh
                )
            }
        }
    }
}

private fun namaJenisFoto(jenis: String) = when (jenis) {
    JenisFotoSerahTerima.SEBELUM -> R.string.srt_foto_sebelum
    JenisFotoSerahTerima.SESUDAH -> R.string.srt_foto_sesudah
    else -> R.string.srt_foto_barang
}

/** Jumlah per item (boleh sebagian, SRT-04), resi ekspedisi, kondisi, penerima, dan tanda tangan. */
@Composable
internal fun BagianFormulir(s: DetailSerahTerima, isian: IsianSerahTerima, model: DetailSerahTerimaViewModel) {
    KartuDad(Modifier.fillMaxWidth()) {
        JudulBagian(stringResource(R.string.srt_detail))
        s.item.forEach { item ->
            if (item.sisa <= 0) {
                Keterangan(stringResource(R.string.srt_item_habis, item.nama))
            } else {
                val teks = isian.jumlah[item.id].orEmpty()
                val n = teks.trim().toIntOrNull()
                KolomTeksIkat(
                    nilai = teks,
                    onUbah = { model.ubahJumlah(item.id, it) },
                    label = stringResource(R.string.srt_jumlah_label, item.nama),
                    petunjuk = stringResource(R.string.srt_jumlah_sisa, item.sisa, item.satuan, item.jumlahPesanan),
                    pesanGalat = stringResource(R.string.srt_jumlah_galat, item.sisa)
                        .takeIf { teks.isNotBlank() && (n == null || n !in 0..item.sisa) },
                    opsiKeyboard = KeyboardOptions(keyboardType = KeyboardType.Number)
                )
            }
        }
        if (isian.cara == CaraSerahTerima.EKSPEDISI) {
            KolomTeksIkat(isian.nomorResi, model::ubahResi, stringResource(R.string.srt_resi))
            KolomTeksIkat(isian.kurir, model::ubahKurir, stringResource(R.string.srt_kurir))
        }
        Text(stringResource(R.string.srt_kondisi), style = MaterialTheme.typography.labelLarge)
        PilihanSegmen(
            pilihan = listOf(
                KondisiBarang.BAIK to stringResource(R.string.srt_kondisi_baik),
                KondisiBarang.ADA_CATATAN to stringResource(R.string.srt_kondisi_catatan)
            ),
            terpilih = isian.kondisi,
            onPilih = model::pilihKondisi
        )
        if (isian.kondisi == KondisiBarang.ADA_CATATAN) {
            val panjang = isian.catatanKondisi.trim().length
            KolomTeksIkat(
                isian.catatanKondisi,
                model::ubahCatatanKondisi,
                stringResource(R.string.srt_catatan_kondisi),
                pesanGalat = stringResource(R.string.pas_teks_pendek, PANJANG_MIN_CATATAN_KONDISI)
                    .takeIf { panjang in 1 until PANJANG_MIN_CATATAN_KONDISI },
                satuBaris = false
            )
        }
        KolomTeksIkat(isian.namaPenerima, model::ubahNamaPenerima, stringResource(R.string.srt_nama_penerima))
        PapanTandaTangan(isian.tandaTanganPng != null, model::ubahTandaTangan)
        if (isian.cara == CaraSerahTerima.INSTALASI) Keterangan(stringResource(R.string.srt_garansi_keterangan))
    }
}

/** Penyerahan yang sudah tersimpan, terbaru di atas. */
@Composable
internal fun BagianRiwayatPenyerahan(s: DetailSerahTerima) {
    if (s.penyerahan.isEmpty()) return
    KartuDad(Modifier.fillMaxWidth()) {
        JudulBagian(stringResource(R.string.srt_riwayat))
        s.penyerahan.forEachIndexed { i, p ->
            if (i > 0) HorizontalDivider()
            BarisPenyerahan(s, p)
        }
    }
}

@Composable
private fun BarisPenyerahan(s: DetailSerahTerima, p: Penyerahan) {
    Column(
        Modifier.fillMaxWidth().semantics(mergeDescendants = true) {},
        verticalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j1)
    ) {
        Text(
            stringResource(R.string.srt_riwayat_baris, stringResource(namaCara(p.cara)), waktuPasca(p.pada)),
            style = MaterialTheme.typography.labelLarge
        )
        p.jumlah.forEach { j ->
            val item = s.item.firstOrNull { it.id == j.itemId }
            Text(
                stringResource(R.string.srt_riwayat_item, item?.nama ?: j.itemId, j.jumlah, item?.satuan.orEmpty()),
                style = MaterialTheme.typography.bodySmall
            )
        }
        p.nomorResi?.let {
            Text(
                stringResource(R.string.srt_riwayat_resi, it, p.kurir ?: stringResource(R.string.srt_tanpa_kurir)),
                style = MaterialTheme.typography.bodySmall
            )
        }
        p.catatanKondisi?.let {
            Text(stringResource(R.string.srt_riwayat_kondisi, it), style = MaterialTheme.typography.bodySmall)
        }
        Keterangan(stringResource(R.string.srt_riwayat_penerima, p.namaPenerima, p.oleh.nama))
        p.garansiMulai?.let {
            Text(
                stringResource(R.string.srt_garansi_mulai, tanggalPasca(it)),
                style = MaterialTheme.typography.bodySmall
            )
        }
    }
}
