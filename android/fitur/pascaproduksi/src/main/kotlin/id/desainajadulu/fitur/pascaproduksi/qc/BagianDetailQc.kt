package id.desainajadulu.fitur.pascaproduksi.qc

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.selection.selectable
import androidx.compose.foundation.selection.selectableGroup
import androidx.compose.material3.FilterChip
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.RadioButton
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import id.desainajadulu.core.data.qc.ButirQc
import id.desainajadulu.core.data.qc.DetailQc
import id.desainajadulu.core.data.qc.HasilQc
import id.desainajadulu.core.data.qc.KELOMPOK_QC
import id.desainajadulu.core.data.qc.KodeTindakanQc
import id.desainajadulu.core.data.qc.PANJANG_MAKS_ALASAN_QC
import id.desainajadulu.core.data.qc.PANJANG_MIN_ALASAN_QC
import id.desainajadulu.core.data.qc.RiwayatQc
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
import id.desainajadulu.fitur.pascaproduksi.umum.namaJalur
import id.desainajadulu.fitur.pascaproduksi.umum.namaKelompokQc
import id.desainajadulu.fitur.pascaproduksi.umum.namaStatusQc
import id.desainajadulu.fitur.pascaproduksi.umum.tanggalPasca
import id.desainajadulu.fitur.pascaproduksi.umum.waktuPasca
import id.desainajadulu.fitur.pascaproduksi.umum.warnaJalur
import id.desainajadulu.fitur.pascaproduksi.umum.warnaStatusQc

private const val SESUAI = "SESUAI"
private const val TIDAK_SESUAI = "TIDAK_SESUAI"

@Composable
internal fun KepalaQc(q: DetailQc) {
    KartuDad(Modifier.fillMaxWidth()) {
        FlowRow(
            horizontalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j2),
            verticalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j1)
        ) {
            ChipWarna(q.spk.nomor, WarnaStatusDad.draf)
            ChipWarna(stringResource(namaJalur(q.jalur)), warnaJalur(q.jalur))
            ChipWarna(stringResource(namaStatusQc(q.status)), warnaStatusQc(q.status))
            if (q.terlambat) ChipWarna(stringResource(R.string.pas_terlambat), WarnaStatusDad.bermasalah)
        }
        Text(q.pesanan.judul, style = MaterialTheme.typography.titleLarge)
        Keterangan("${q.pesanan.nomor} · ${q.pesanan.pelanggan.nama}")
        Text(
            stringResource(
                R.string.qc_putaran_pemeriksa,
                q.putaran,
                q.pemeriksa.nama,
                q.tenggat?.let(::tanggalPasca) ?: stringResource(R.string.pas_tanpa_tenggat)
            ),
            style = MaterialTheme.typography.bodySmall
        )
    }
}

@Composable
internal fun BagianSpesifikasiQc(q: DetailQc) {
    if (q.spesifikasi.isEmpty()) return
    KartuDad(Modifier.fillMaxWidth()) {
        JudulBagian(stringResource(R.string.qc_spesifikasi))
        q.spesifikasi.forEach { s ->
            Column(Modifier.fillMaxWidth().semantics(mergeDescendants = true) {}) {
                Keterangan(s.label)
                Text(s.nilai, style = MaterialTheme.typography.bodyMedium)
            }
        }
    }
}

/** Checklist per kelompok SOP (QC-02). Butir tidak sesuai wajib catatan. */
@Composable
internal fun BagianChecklist(
    q: DetailQc,
    isian: IsianQc,
    bisaIsi: Boolean,
    onNilai: (String, Boolean) -> Unit,
    onCatatan: (String, String) -> Unit
) {
    val sesuai = q.butir.count { isian.butir[it.id]?.sesuai == true }
    KartuDad(Modifier.fillMaxWidth()) {
        Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
            JudulBagian(stringResource(R.string.qc_checklist))
            if (bisaIsi) Keterangan(stringResource(R.string.qc_jumlah_sesuai, sesuai, q.butir.size))
        }
        if (!bisaIsi) Keterangan(stringResource(R.string.qc_checklist_hanya_baca))
        val urut = q.butir.sortedBy { KELOMPOK_QC.indexOf(it.kelompok) }
        urut.forEachIndexed { i, b ->
            if (i > 0) HorizontalDivider()
            BarisButir(i + 1, b, isian.butir[b.id] ?: PenilaianButir(), bisaIsi, onNilai, onCatatan)
        }
    }
}

@Composable
private fun BarisButir(
    nomor: Int,
    b: ButirQc,
    nilai: PenilaianButir,
    bisaIsi: Boolean,
    onNilai: (String, Boolean) -> Unit,
    onCatatan: (String, String) -> Unit
) {
    Column(Modifier.fillMaxWidth(), verticalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j1)) {
        val kelompok = stringResource(namaKelompokQc(b.kelompok))
        Text(
            stringResource(R.string.qc_butir_judul, nomor, b.nama),
            style = MaterialTheme.typography.titleSmall,
            fontWeight = FontWeight.Bold
        )
        if (!kelompok.equals(b.nama, ignoreCase = true)) Keterangan(stringResource(R.string.qc_kelompok, kelompok))
        Text(b.acuan, style = MaterialTheme.typography.bodyMedium)
        if (bisaIsi) {
            PilihanSegmen(
                pilihan = listOf(
                    SESUAI to stringResource(R.string.qc_sesuai),
                    TIDAK_SESUAI to stringResource(R.string.qc_tidak_sesuai)
                ),
                terpilih = when (nilai.sesuai) {
                    true -> SESUAI
                    false -> TIDAK_SESUAI
                    null -> null
                },
                onPilih = { onNilai(b.id, it == SESUAI) }
            )
            if (nilai.sesuai == false) {
                KolomTeksIkat(
                    nilai = nilai.catatan,
                    onUbah = { onCatatan(b.id, it) },
                    label = stringResource(R.string.qc_catatan_butir, b.nama),
                    petunjuk = stringResource(R.string.qc_catatan_petunjuk),
                    pesanGalat = stringResource(R.string.qc_catatan_wajib).takeIf { nilai.catatan.isBlank() },
                    satuBaris = false
                )
            }
        }
    }
}

/** Foto bukti putaran berjalan; wajib minimal satu untuk Jalur Proyek (QC-04). */
@Composable
internal fun BagianFotoQc(q: DetailQc, proses: String?, onAmbil: () -> Unit) {
    val ambil = q.tindakan(KodeTindakanQc.UNGGAH_FOTO)
    val putaranIni = q.fotoPutaranIni
    KartuDad(Modifier.fillMaxWidth()) {
        JudulBagian(
            stringResource(if (q.fotoWajib) R.string.qc_foto_judul_wajib else R.string.qc_foto_judul)
        )
        Keterangan(stringResource(R.string.qc_foto_keterangan))
        if (putaranIni.isEmpty()) {
            val warna = if (q.fotoWajib) WarnaStatusDad.menunggu else WarnaStatusDad.draf
            ChipWarna(stringResource(R.string.qc_foto_kosong), warna)
        } else {
            Text(
                stringResource(R.string.qc_foto_jumlah, putaranIni.size, q.putaran),
                style = MaterialTheme.typography.labelLarge
            )
        }
        q.foto.forEach { f ->
            Text(
                stringResource(R.string.qc_foto_oleh, f.putaran, f.oleh.nama, waktuPasca(f.pada)),
                style = MaterialTheme.typography.bodySmall
            )
        }
        if (ambil != null) {
            TombolKedua(
                teks = ambil.label,
                onKlik = onAmbil,
                modifier = Modifier.fillMaxWidth(),
                aktif = ambil.boleh && proses == null,
                memuat = proses == ambil.kode,
                alasanNonaktif = ambil.alasanTidakBoleh
            )
        }
    }
}

/** Kumpulan aksi bagian hasil, agar fungsi tidak berparameter panjang. */
internal class AksiHasilQc(
    val onPilih: (String) -> Unit,
    val onAlasan: (String) -> Unit,
    val onPenanggungJawab: (String) -> Unit
)

/** Pilihan hasil QC-03: Lulus, Perbaikan (alasan dan penanggung jawab), Tolak (alasan, keputusan Manager). */
@Composable
internal fun BagianHasilQc(q: DetailQc, isian: IsianQc, aksi: AksiHasilQc) {
    KartuDad(Modifier.fillMaxWidth()) {
        JudulBagian(stringResource(R.string.qc_pilih_hasil))
        Column(Modifier.selectableGroup()) {
            PilihanHasil(HasilQc.LULUS, R.string.qc_hasil_lulus, R.string.qc_hasil_lulus_ket, isian.hasil, aksi.onPilih)
            PilihanHasil(
                HasilQc.PERBAIKAN,
                R.string.qc_hasil_perbaikan,
                R.string.qc_hasil_perbaikan_ket,
                isian.hasil,
                aksi.onPilih
            )
            PilihanHasil(HasilQc.TOLAK, R.string.qc_hasil_tolak, R.string.qc_hasil_tolak_ket, isian.hasil, aksi.onPilih)
        }
        val hasil = isian.hasil
        if (hasil != null && hasil != HasilQc.LULUS) {
            val panjang = isian.alasan.trim().length
            KolomTeksIkat(
                nilai = isian.alasan,
                onUbah = aksi.onAlasan,
                label = stringResource(
                    if (hasil == HasilQc.PERBAIKAN) R.string.qc_alasan_perbaikan else R.string.qc_alasan_tolak
                ),
                petunjuk = "$panjang/$PANJANG_MAKS_ALASAN_QC",
                pesanGalat = stringResource(R.string.pas_teks_pendek, PANJANG_MIN_ALASAN_QC)
                    .takeIf { panjang in 1 until PANJANG_MIN_ALASAN_QC },
                satuBaris = false
            )
        }
        if (hasil == HasilQc.PERBAIKAN) {
            Text(stringResource(R.string.qc_penanggung_jawab), style = MaterialTheme.typography.labelLarge)
            FlowRow(horizontalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j2)) {
                q.pilihanPenanggungJawab.forEach { o ->
                    FilterChip(
                        selected = isian.penanggungJawabId == o.id,
                        onClick = { aksi.onPenanggungJawab(o.id) },
                        label = { Text(o.nama) },
                        modifier = Modifier.heightIn(min = TokenDad.Jarak.areaSentuhMinimal)
                    )
                }
            }
        }
        if (hasil == HasilQc.TOLAK) Keterangan(stringResource(R.string.qc_tolak_manager))
    }
}

@Composable
private fun PilihanHasil(kode: String, judul: Int, ket: Int, terpilih: String?, onPilih: (String) -> Unit) {
    Row(
        Modifier
            .fillMaxWidth()
            .heightIn(min = TokenDad.Jarak.areaSentuhMinimal)
            .selectable(selected = kode == terpilih, role = Role.RadioButton, onClick = { onPilih(kode) })
            .padding(vertical = TokenDad.Jarak.j1),
        verticalAlignment = Alignment.CenterVertically
    ) {
        // Baris yang menangani ketukan; tombol radio hanya tampilan agar tidak dibacakan dua kali.
        RadioButton(selected = kode == terpilih, onClick = null)
        Column(Modifier.padding(start = TokenDad.Jarak.j2)) {
            Text(stringResource(judul), style = MaterialTheme.typography.bodyLarge)
            Keterangan(stringResource(ket))
        }
    }
}

/** Riwayat hasil per putaran, terbaru di atas. */
@Composable
internal fun BagianRiwayatQc(q: DetailQc) {
    if (q.riwayat.isEmpty()) return
    KartuDad(Modifier.fillMaxWidth()) {
        JudulBagian(stringResource(R.string.qc_riwayat))
        q.riwayat.forEachIndexed { i, r ->
            if (i > 0) HorizontalDivider()
            BarisRiwayat(q, r)
        }
    }
}

@Composable
private fun BarisRiwayat(q: DetailQc, r: RiwayatQc) {
    Column(
        Modifier.fillMaxWidth().semantics(mergeDescendants = true) {},
        verticalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j1)
    ) {
        val hasil = when (r.hasil) {
            HasilQc.LULUS -> R.string.qc_hasil_lulus
            HasilQc.PERBAIKAN -> R.string.qc_hasil_perbaikan
            else -> R.string.qc_hasil_tolak
        }
        Text(
            stringResource(R.string.qc_riwayat_baris, r.putaran, stringResource(hasil)),
            style = MaterialTheme.typography.labelLarge
        )
        Keterangan(stringResource(R.string.qc_riwayat_oleh, r.oleh.nama, waktuPasca(r.pada)))
        r.alasan?.let {
            Text(stringResource(R.string.qc_riwayat_alasan, it), style = MaterialTheme.typography.bodySmall)
        }
        r.penanggungJawab?.let {
            Text(stringResource(R.string.qc_riwayat_pj, it.nama), style = MaterialTheme.typography.bodySmall)
        }
        r.butirTidakSesuai.forEach { c ->
            val nama = q.butir.firstOrNull { it.id == c.butirId }?.nama ?: c.butirId
            Text(stringResource(R.string.qc_riwayat_butir, nama, c.catatan), style = MaterialTheme.typography.bodySmall)
        }
    }
}
