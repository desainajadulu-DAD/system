package id.desainajadulu.fitur.produksi.layar

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.text.input.clearText
import androidx.compose.foundation.text.input.rememberTextFieldState
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalUriHandler
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import id.desainajadulu.core.data.spk.BerkasSpk
import id.desainajadulu.core.data.spk.DetailSpk
import id.desainajadulu.core.data.spk.KlarifikasiSpk
import id.desainajadulu.core.data.spk.KodeTindakanSpk
import id.desainajadulu.core.data.spk.LokasiSpk
import id.desainajadulu.core.data.spk.PANJANG_MIN_ALASAN_SPK
import id.desainajadulu.core.data.spk.StatusTahap
import id.desainajadulu.core.data.spk.TahapSpk
import id.desainajadulu.core.desain.TokenDad
import id.desainajadulu.core.desain.WarnaStatusDad
import id.desainajadulu.core.desain.komponen.KartuDad
import id.desainajadulu.core.desain.komponen.KolomTeks
import id.desainajadulu.core.desain.komponen.TombolKedua
import id.desainajadulu.core.desain.komponen.TombolTeks
import id.desainajadulu.core.desain.komponen.TombolUtama
import id.desainajadulu.fitur.produksi.R
import id.desainajadulu.fitur.produksi.model.namaJalurSpk
import id.desainajadulu.fitur.produksi.model.namaStatusSpk
import id.desainajadulu.fitur.produksi.model.namaStatusTahap
import id.desainajadulu.fitur.produksi.model.tanggalSpk
import id.desainajadulu.fitur.produksi.model.tautanMapsLokasi
import id.desainajadulu.fitur.produksi.model.waktuSpk
import id.desainajadulu.fitur.produksi.model.warnaStatusSpk
import id.desainajadulu.fitur.produksi.model.warnaStatusTahap

/** Spanduk SPK tertahan (SPK-06; Stitch layar 3) dengan kolom jawaban untuk Admin atau Kepala produksi. */
@Composable
internal fun KartuTertahan(s: DetailSpk, k: KlarifikasiSpk, proses: String?, onJawab: (String, () -> Unit) -> Unit) {
    val jawab = s.tindakan(KodeTindakanSpk.JAWAB_KLARIFIKASI)
    val teks = rememberTextFieldState()
    KartuDad(Modifier.fillMaxWidth()) {
        ChipWarna(stringResource(R.string.prd_tertahan_judul), WarnaStatusDad.bermasalah)
        Text(k.alasan, style = MaterialTheme.typography.bodyLarge, color = WarnaStatusDad.bermasalah.teks)
        Keterangan(stringResource(R.string.prd_dilaporkan, k.dimintaOleh.nama, waktuSpk(k.dimintaPada)))
        Keterangan(stringResource(R.string.prd_menunggu_jawaban))
        if (jawab != null) {
            if (jawab.boleh) KolomTeks(teks, stringResource(R.string.prd_jawab_label), satuBaris = false)
            TombolUtama(
                teks = jawab.label,
                onKlik = { onJawab(teks.text.toString()) { teks.clearText() } },
                modifier = Modifier.fillMaxWidth(),
                aktif = jawab.boleh && proses == null && teks.text.trim().length >= PANJANG_MIN_ALASAN_SPK,
                memuat = proses == jawab.kode,
                alasanNonaktif = jawab.alasanTidakBoleh
                    ?: stringResource(R.string.prd_teks_pendek, PANJANG_MIN_ALASAN_SPK)
            )
        }
    }
}

@Composable
internal fun KepalaSpk(s: DetailSpk) {
    KartuDad(Modifier.fillMaxWidth()) {
        FlowRow(horizontalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j2)) {
            ChipWarna(stringResource(namaStatusSpk(s.status)), warnaStatusSpk(s.status))
            ChipWarna(stringResource(namaJalurSpk(s.jalur)), WarnaStatusDad.draf)
            if (s.terlambat) ChipWarna(stringResource(R.string.prd_terlambat), WarnaStatusDad.bermasalah)
        }
        Text(s.pesanan.judul, style = MaterialTheme.typography.titleLarge)
        Keterangan("${s.pesanan.nomor} · ${s.pesanan.pelanggan.nama}")
        Text(
            s.tenggat?.let { stringResource(R.string.prd_tenggat, tanggalSpk(it)) }
                ?: stringResource(R.string.prd_tanpa_tenggat),
            style = MaterialTheme.typography.bodyMedium
        )
        Text(
            stringResource(R.string.prd_pj, s.penanggungJawab.joinToString { it.nama }),
            style = MaterialTheme.typography.bodyMedium
        )
        Keterangan(stringResource(R.string.prd_terbit, waktuSpk(s.terbitPada), s.diterbitkanOleh.nama))
    }
}

/** Lokasi pemasangan Jalur Proyek dengan tombol Google Maps (titik, atau pencarian alamat bila titik belum ada). */
@Composable
internal fun KartuLokasi(lokasi: LokasiSpk, onPesan: (String, Boolean) -> Unit) {
    val pembuka = LocalUriHandler.current
    val gagal = stringResource(R.string.prd_maps_gagal)
    KartuDad(Modifier.fillMaxWidth()) {
        JudulBagian(stringResource(R.string.prd_lokasi))
        Text(lokasi.alamat, style = MaterialTheme.typography.bodyLarge)
        if (lokasi.lintang == null) Keterangan(stringResource(R.string.prd_maps_alamat))
        TombolKedua(
            teks = stringResource(R.string.prd_buka_maps),
            onKlik = {
                // Tidak semua HP punya aplikasi yang bisa membuka tautan; jangan biarkan aplikasi berhenti.
                runCatching { pembuka.openUri(tautanMapsLokasi(lokasi)) }.onFailure { onPesan(gagal, false) }
            },
            modifier = Modifier.fillMaxWidth()
        )
    }
}

@Composable
internal fun BagianSpesifikasi(s: DetailSpk) {
    KartuDad(Modifier.fillMaxWidth()) {
        JudulBagian(stringResource(R.string.prd_spesifikasi))
        s.spesifikasi.forEach { b ->
            Column(Modifier.fillMaxWidth().semantics(mergeDescendants = true) {}) {
                Keterangan(b.label)
                Text(b.nilai, style = MaterialTheme.typography.bodyLarge)
            }
        }
        s.catatan?.let {
            Keterangan(stringResource(R.string.prd_catatan))
            Text(it, style = MaterialTheme.typography.bodyMedium)
        }
    }
}

@Composable
internal fun BagianFileFinal(berkas: List<BerkasSpk>) {
    KartuDad(Modifier.fillMaxWidth()) {
        JudulBagian(stringResource(R.string.prd_file_final))
        if (berkas.isEmpty()) Keterangan(stringResource(R.string.prd_file_kosong))
        berkas.forEach { b ->
            Row(
                Modifier.fillMaxWidth().padding(vertical = TokenDad.Jarak.j1),
                horizontalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j2),
                verticalAlignment = Alignment.CenterVertically
            ) {
                ChipWarna(
                    stringResource(
                        if (b.tipe ==
                            "application/pdf"
                        ) {
                            R.string.prd_tipe_pdf
                        } else {
                            R.string.prd_tipe_gambar
                        }
                    ),
                    WarnaStatusDad.draf
                )
                Text(
                    b.nama,
                    style = MaterialTheme.typography.bodyMedium,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis,
                    modifier = Modifier.weight(1f)
                )
            }
        }
    }
}

/** Tahap kerja berurutan (SPK-02, SPK-04); tombol mulai atau selesai hanya di tahap aktif. */
@Composable
internal fun BagianTahap(s: DetailSpk, proses: String?, onPerbarui: () -> Unit) {
    val aktif = s.tahapSekarang
    val tindakan = s.tindakan(KodeTindakanSpk.MULAI_TAHAP) ?: s.tindakan(KodeTindakanSpk.SELESAIKAN_TAHAP)
    KartuDad(Modifier.fillMaxWidth()) {
        JudulBagian(stringResource(R.string.prd_tahap_kerja))
        BilahTahap(s.tahapSelesai, s.tahapTotal, s.status)
        s.tahap.forEach { t ->
            BarisTahap(t)
            if (t.id == aktif?.id && tindakan != null) {
                TombolUtama(
                    teks = tindakan.label,
                    onKlik = onPerbarui,
                    modifier = Modifier.fillMaxWidth(),
                    aktif = tindakan.boleh && proses == null,
                    memuat = proses == tindakan.kode,
                    alasanNonaktif = tindakan.alasanTidakBoleh
                )
            }
        }
    }
}

@Composable
private fun BarisTahap(t: TahapSpk) {
    Row(
        Modifier.fillMaxWidth().padding(vertical = TokenDad.Jarak.j1).semantics(mergeDescendants = true) {},
        horizontalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j2),
        verticalAlignment = Alignment.CenterVertically
    ) {
        Column(Modifier.weight(1f)) {
            Text(
                "${t.urutan}. ${t.nama}",
                style = MaterialTheme.typography.bodyLarge,
                fontWeight = if (t.status == StatusTahap.DIKERJAKAN) FontWeight.Bold else FontWeight.Normal
            )
            val oleh = t.oleh
            val waktu = t.selesaiPada ?: t.mulaiPada
            if (oleh != null &&
                waktu != null
            ) {
                Keterangan(stringResource(R.string.prd_tahap_oleh, oleh.nama, waktuSpk(waktu)))
            }
        }
        ChipWarna(stringResource(namaStatusTahap(t.status)), warnaStatusTahap(t.status))
    }
}

/** Foto progres (SPK-04): foto di server dan foto yang masih di antrean unggah HP. */
@Composable
internal fun BagianFoto(s: DetailSpk, tertunda: FotoTertunda, onAmbil: () -> Unit) {
    val ambil = s.tindakan(KodeTindakanSpk.UNGGAH_FOTO)
    KartuDad(Modifier.fillMaxWidth()) {
        JudulBagian(stringResource(R.string.prd_foto_progres))
        TandaFotoTertunda(tertunda)
        if (tertunda.menunggu > 0) Keterangan(stringResource(R.string.prd_foto_menunggu_keterangan))
        if (s.foto.isEmpty()) {
            Keterangan(stringResource(R.string.prd_foto_kosong))
        } else {
            Keterangan(stringResource(R.string.prd_foto_jumlah, s.foto.size))
        }
        s.foto.forEach { f ->
            val tahap = s.tahap.firstOrNull { it.id == f.tahapId }
            Column(Modifier.fillMaxWidth().semantics(mergeDescendants = true) {}) {
                Text(
                    stringResource(R.string.prd_foto_oleh, f.oleh.nama, waktuSpk(f.pada)),
                    style = MaterialTheme.typography.bodyMedium
                )
                tahap?.let { Keterangan(stringResource(R.string.prd_foto_tahap, it.nama)) }
            }
        }
        if (ambil != null) {
            TombolKedua(
                teks = stringResource(R.string.prd_ambil_foto),
                onKlik = onAmbil,
                modifier = Modifier.fillMaxWidth(),
                aktif = ambil.boleh,
                alasanNonaktif = ambil.alasanTidakBoleh
            )
        }
    }
}

@Composable
internal fun BagianKendala(s: DetailSpk, onCatat: () -> Unit) {
    val catat = s.tindakan(KodeTindakanSpk.CATAT_KENDALA)
    KartuDad(Modifier.fillMaxWidth()) {
        JudulBagian(stringResource(R.string.prd_kendala))
        if (s.kendala.isEmpty()) Keterangan(stringResource(R.string.prd_kendala_kosong))
        s.kendala.forEach { k ->
            Column(Modifier.fillMaxWidth().semantics(mergeDescendants = true) {}) {
                Keterangan("${k.oleh.nama} · ${waktuSpk(k.pada)}")
                Text(k.catatan, style = MaterialTheme.typography.bodyMedium)
            }
        }
        if (catat != null) {
            TombolTeks(teks = catat.label, onKlik = onCatat, aktif = catat.boleh)
        }
    }
}

/** Klarifikasi yang sudah dijawab, sebagai jejak keputusan untuk pelaksana. */
@Composable
internal fun BagianRiwayatKlarifikasi(s: DetailSpk) {
    val selesai = s.klarifikasi.filter { it.jawaban != null }
    if (selesai.isEmpty()) return
    KartuDad(Modifier.fillMaxWidth()) {
        JudulBagian(stringResource(R.string.prd_klarifikasi))
        selesai.forEach { k ->
            Column(Modifier.fillMaxWidth().semantics(mergeDescendants = true) {}) {
                Text(k.alasan, style = MaterialTheme.typography.bodyMedium)
                Keterangan(stringResource(R.string.prd_dilaporkan, k.dimintaOleh.nama, waktuSpk(k.dimintaPada)))
                Keterangan(
                    stringResource(
                        R.string.prd_dijawab,
                        k.dijawabOleh?.nama.orEmpty(),
                        k.dijawabPada?.let { waktuSpk(it) }.orEmpty(),
                        k.jawaban.orEmpty()
                    )
                )
            }
        }
    }
}
