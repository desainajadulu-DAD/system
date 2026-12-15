package id.desainajadulu.fitur.pesanan.layar

import androidx.compose.runtime.Composable
import androidx.compose.ui.res.stringResource
import id.desainajadulu.core.data.pesanan.PerubahanOrder
import id.desainajadulu.core.data.pesanan.TindakanPerubahan
import id.desainajadulu.core.desain.komponen.DialogBerbahaya
import id.desainajadulu.core.desain.komponen.DialogKonfirmasi
import id.desainajadulu.fitur.pesanan.R

/** Dialog konfirmasi layar Perubahan order (TASK-043b-2); tombol batalnya "Kembali". */

@Composable
internal fun labelTindakanPerubahan(t: String): String = stringResource(
    when (t) {
        TindakanPerubahan.NILAI_DAMPAK -> R.string.ubah_aksi_nilai
        TindakanPerubahan.BUAT_REVISI -> R.string.ubah_aksi_revisi
        TindakanPerubahan.AJUKAN_OWNER -> R.string.ubah_aksi_ajukan
        TindakanPerubahan.TERAPKAN -> R.string.ubah_aksi_terapkan
        else -> R.string.ubah_aksi_batalkan
    }
)

@Composable
internal fun DialogPerubahan(keadaan: KeadaanPerubahan, model: PerubahanOrderViewModel) {
    val o = keadaan.data?.aktif
    val jenis = keadaan.konfirmasi
    if (o == null || jenis == null) return
    if (jenis == TindakanPerubahan.BATALKAN) {
        DialogBerbahaya(
            judul = stringResource(R.string.ubah_dialog_batalkan, o.nomor),
            isi = stringResource(R.string.ubah_dialog_isi_batalkan),
            teksKonfirmasi = stringResource(R.string.ubah_aksi_batalkan),
            onKonfirmasi = { alasan -> model.konfirmasi(alasan) },
            onTutup = model::tutupKonfirmasi,
            memuat = keadaan.mengirim,
            teksBatal = stringResource(R.string.batal_kembali)
        )
    } else {
        DialogKonfirmasiPerubahan(o, jenis, keadaan.mengirim, model)
    }
}

/** Konfirmasi tindakan maju (buat revisi, ajukan ke Owner, terapkan); isinya menjelaskan dampak uang. */
@Composable
private fun DialogKonfirmasiPerubahan(
    o: PerubahanOrder,
    jenis: String,
    mengirim: Boolean,
    model: PerubahanOrderViewModel
) {
    val naik = (o.revisi?.uang?.selisihRp ?: 0) > 0
    val (judul, isi) = when (jenis) {
        TindakanPerubahan.BUAT_REVISI ->
            stringResource(R.string.ubah_dialog_revisi, o.nomor) to stringResource(R.string.ubah_dialog_isi_revisi)
        TindakanPerubahan.AJUKAN_OWNER ->
            stringResource(R.string.ubah_dialog_ajukan, o.nomor) to stringResource(R.string.ubah_dialog_isi_ajukan)
        else -> stringResource(R.string.ubah_dialog_terapkan, o.nomor) to
            stringResource(if (naik) R.string.ubah_dialog_isi_terapkan_naik else R.string.ubah_dialog_isi_terapkan)
    }
    DialogKonfirmasi(
        judul = judul,
        isi = isi,
        teksKonfirmasi = labelTindakanPerubahan(jenis),
        onKonfirmasi = { model.konfirmasi() },
        onTutup = model::tutupKonfirmasi,
        memuat = mengirim,
        teksBatal = stringResource(R.string.batal_kembali)
    )
}
