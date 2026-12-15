package id.desainajadulu.fitur.desain.layar

import android.net.Uri
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.text.input.rememberTextFieldState
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.font.FontWeight
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewmodel.compose.viewModel
import androidx.lifecycle.viewmodel.initializer
import androidx.lifecycle.viewmodel.viewModelFactory
import id.desainajadulu.core.data.desain.DesainRepository
import id.desainajadulu.core.data.desain.DetailDesain
import id.desainajadulu.core.data.desain.FakeDesainRepository
import id.desainajadulu.core.data.desain.JUMLAH_BERKAS_PER_VERSI
import id.desainajadulu.core.data.desain.KodeTindakanDesain
import id.desainajadulu.core.data.desain.StatusDesain
import id.desainajadulu.core.data.desain.TIPE_BERKAS_DESAIN
import id.desainajadulu.core.data.desain.VersiDesain
import id.desainajadulu.core.desain.TokenDad
import id.desainajadulu.core.desain.WarnaStatusDad
import id.desainajadulu.core.desain.komponen.BilahAtas
import id.desainajadulu.core.desain.komponen.KartuDad
import id.desainajadulu.core.desain.komponen.KerangkaMemuat
import id.desainajadulu.core.desain.komponen.KolomTeks
import id.desainajadulu.core.desain.komponen.LayarGalat
import id.desainajadulu.core.desain.komponen.LayarKosong
import id.desainajadulu.core.desain.komponen.TombolKedua
import id.desainajadulu.core.desain.komponen.TombolTeks
import id.desainajadulu.core.desain.komponen.TombolUtama
import id.desainajadulu.fitur.desain.R
import id.desainajadulu.fitur.desain.model.namaJalur
import id.desainajadulu.fitur.desain.model.namaStatusDesain
import id.desainajadulu.fitur.desain.model.namaStatusVersi
import id.desainajadulu.fitur.desain.model.tanggalDesain
import id.desainajadulu.fitur.desain.model.waktuDesain
import id.desainajadulu.fitur.desain.model.warnaStatusDesain
import id.desainajadulu.fitur.desain.model.warnaStatusVersi
import kotlinx.coroutines.launch

const val TAG_RINCIAN_DESAIN = "rincian_desain"

/**
 * Rincian pekerjaan desain (TASK-055; Stitch layar 2): jatah revisi, brief, file asli, riwayat versi dengan catatan
 * revisi pelanggan, lalu tombol dari daftar `tindakan` server. Persetujuan pelanggan tidak bisa dilakukan staf di sini
 * (DSN-04): pelanggan memutuskan dari tautan status.
 *
 * [hanyaLihat] menampilkan keterangan untuk peran yang hanya melihat (Manager, Admin). [pilihBerkas] mengganti
 * pemilih dokumen Android, dipakai di tes.
 */
@Composable
fun LayarDetailDesain(
    idDesain: String,
    onKembali: () -> Unit,
    onBukaSiapCetak: (String) -> Unit,
    onPesan: (String, Boolean) -> Unit,
    repositori: DesainRepository? = null,
    hanyaLihat: Boolean = false,
    pilihBerkas: (suspend () -> List<BerkasTerpilih>)? = null,
    model: DetailDesainViewModel = viewModel(
        key = "desain-$idDesain",
        factory = viewModelFactory {
            initializer { DetailDesainViewModel(repositori ?: FakeDesainRepository(), idDesain) }
        }
    )
) {
    val keadaan by model.keadaan.collectAsStateWithLifecycle()
    MuatUlangSaatKembali(model::muat)
    TampilkanPesan(keadaan.pesan, onPesan, model::pesanTerbaca)
    var bukaUnggah by rememberSaveable { mutableStateOf(false) }
    Column(Modifier.fillMaxSize()) {
        BilahAtas(judul = stringResource(R.string.dsn_rincian_judul), onKembali = onKembali)
        val d = keadaan.desain
        when {
            keadaan.memuat -> KerangkaMemuat(Modifier.padding(TokenDad.Jarak.j4))
            keadaan.tidakDitemukan -> LayarKosong(
                judul = stringResource(R.string.dsn_tidak_ditemukan),
                keterangan = keadaan.pesanGalat.orEmpty()
            )
            d == null -> LayarGalat(
                keterangan = keadaan.pesanGalat ?: stringResource(R.string.dsn_galat_rincian),
                onCobaLagi = model::muat
            )
            else -> IsiDetail(
                d = d,
                keadaan = keadaan,
                hanyaLihat = hanyaLihat,
                onUnggah = { bukaUnggah = true },
                onJalankan = model::jalankan,
                onBukaSiapCetak = { onBukaSiapCetak(d.id) }
            )
        }
    }
    val d = keadaan.desain
    if (bukaUnggah && d != null) {
        DialogUnggah(
            nomorVersi = keadaan.drafBelumLengkap?.nomor ?: (d.versiTerakhir + 1),
            lanjutan = keadaan.drafBelumLengkap != null,
            memuat = keadaan.proses == KodeTindakanDesain.UNGGAH_DRAF,
            pilihBerkas = pilihBerkas,
            onUnggah = { catatan, berkas ->
                model.unggahDraf(catatan, berkas)
                bukaUnggah = false
            },
            onTutup = { bukaUnggah = false }
        )
    }
}

@Composable
private fun IsiDetail(
    d: DetailDesain,
    keadaan: KeadaanDetailDesain,
    hanyaLihat: Boolean,
    onUnggah: () -> Unit,
    onJalankan: (String) -> Unit,
    onBukaSiapCetak: () -> Unit
) {
    val adaTombol = d.tindakan.isNotEmpty()
    KerangkaIsi(
        demo = d.demo,
        tag = TAG_RINCIAN_DESAIN,
        bawah = if (adaTombol) ({ BilahTindakan(d, keadaan, onUnggah, onJalankan, onBukaSiapCetak) }) else null
    ) {
        KepalaDesain(d)
        if (hanyaLihat) Keterangan(stringResource(R.string.dsn_lihat_saja))
        if (d.status ==
            StatusDesain.MENUNGGU_PERSETUJUAN
        ) {
            Keterangan(stringResource(R.string.dsn_persetujuan_pelanggan))
        }
        d.fileFinal?.let { final ->
            KartuDad {
                JudulBagian(stringResource(R.string.dsn_file_final, final.versi))
                final.berkas.forEach { BarisBerkas(it) }
                d.cekSiapCetak?.selesai?.let {
                    Text(
                        stringResource(R.string.dsn_cek_selesai, waktuDesain(it.pada), it.oleh.nama),
                        style = MaterialTheme.typography.bodySmall,
                        color = WarnaStatusDad.selesai.teks
                    )
                }
            }
        }
        KartuDad {
            JudulBagian(stringResource(R.string.dsn_brief))
            d.brief.item.forEach { item ->
                Text(item.nama, style = MaterialTheme.typography.bodyLarge, fontWeight = FontWeight.SemiBold)
                Text(
                    listOfNotNull(item.spesifikasi, item.jumlah).joinToString(" · "),
                    style = MaterialTheme.typography.bodyMedium,
                    color = MaterialTheme.colorScheme.onSurfaceVariant
                )
            }
            d.brief.catatan?.let {
                Text(stringResource(R.string.dsn_brief_catatan, it), style = MaterialTheme.typography.bodyMedium)
            }
        }
        KartuDad {
            JudulBagian(stringResource(R.string.dsn_file_asli))
            if (d.fileAsli.isEmpty()) {
                Text(stringResource(R.string.dsn_file_asli_kosong), style = MaterialTheme.typography.bodyMedium)
            }
            d.fileAsli.forEach { BarisBerkas(it) }
        }
        if (d.versi.isNotEmpty()) JudulBagian(stringResource(R.string.dsn_riwayat_versi))
        d.versi.forEach { KartuVersi(it) }
    }
}

@Composable
private fun KepalaDesain(d: DetailDesain) {
    Column(verticalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j1)) {
        Text(
            d.pesanan.nomor,
            style = MaterialTheme.typography.labelMedium,
            color = MaterialTheme.colorScheme.onSurfaceVariant
        )
        Text(d.pesanan.judul, style = MaterialTheme.typography.titleLarge)
        Text(d.pesanan.pelanggan.nama, style = MaterialTheme.typography.bodyMedium)
        FlowRow(
            horizontalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j2),
            verticalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j1)
        ) {
            ChipWarna(stringResource(namaStatusDesain(d.status)), warnaStatusDesain(d.status))
            ChipWarna(stringResource(namaJalur(d.jalur)), WarnaStatusDad.draf)
            if (d.terlambat) ChipWarna(stringResource(R.string.dsn_terlambat), WarnaStatusDad.bermasalah)
        }
        Text(
            d.tenggat?.let { stringResource(R.string.dsn_tenggat, tanggalDesain(it)) }
                ?: stringResource(R.string.dsn_tanpa_tenggat),
            style = MaterialTheme.typography.bodySmall
        )
        BilahJatahRevisi(d.revisi, Modifier.padding(top = TokenDad.Jarak.j2))
    }
}

@Composable
private fun Keterangan(teks: String) {
    Surface(color = MaterialTheme.colorScheme.surfaceContainerHigh, shape = MaterialTheme.shapes.medium) {
        Text(teks, style = MaterialTheme.typography.bodyMedium, modifier = Modifier.padding(TokenDad.Jarak.j3))
    }
}

@Composable
private fun KartuVersi(v: VersiDesain) {
    KartuDad {
        FlowRow(horizontalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j2)) {
            JudulBagian(stringResource(R.string.dsn_versi_ke, v.nomor))
            ChipWarna(stringResource(namaStatusVersi(v.status)), warnaStatusVersi(v.status))
        }
        v.catatanDesainer?.let {
            Text(stringResource(R.string.dsn_catatan_desainer, it), style = MaterialTheme.typography.bodyMedium)
        }
        when {
            v.berkas.isEmpty() -> Text(
                stringResource(R.string.dsn_berkas_kosong),
                style = MaterialTheme.typography.bodySmall
            )
            v.berkas.size < v.jumlahBerkasDirencanakan -> Text(
                stringResource(R.string.dsn_berkas_belum_lengkap, v.berkas.size, v.jumlahBerkasDirencanakan),
                style = MaterialTheme.typography.bodySmall,
                color = WarnaStatusDad.menunggu.teks
            )
        }
        v.berkas.forEach { BarisBerkas(it) }
        Text(
            stringResource(R.string.dsn_dibuat_oleh, waktuDesain(v.dibuatPada), v.dibuatOleh.nama),
            style = MaterialTheme.typography.bodySmall,
            color = MaterialTheme.colorScheme.onSurfaceVariant
        )
        v.dikirimPada?.let {
            Text(stringResource(R.string.dsn_dikirim, waktuDesain(it)), style = MaterialTheme.typography.bodySmall)
        }
        v.keputusan?.let { k ->
            Text(
                stringResource(R.string.dsn_diputuskan, waktuDesain(k.pada)),
                style = MaterialTheme.typography.bodySmall
            )
            k.catatan?.let { catatan ->
                // Catatan revisi pelanggan disorot: inilah yang harus dikerjakan desainer di versi berikutnya.
                Surface(color = WarnaStatusDad.menunggu.latar, shape = MaterialTheme.shapes.small) {
                    Column(Modifier.fillMaxWidth().padding(TokenDad.Jarak.j2)) {
                        Text(
                            stringResource(R.string.dsn_catatan_pelanggan),
                            style = MaterialTheme.typography.labelMedium,
                            color = WarnaStatusDad.menunggu.teks
                        )
                        Text(catatan, style = MaterialTheme.typography.bodyMedium, color = WarnaStatusDad.menunggu.teks)
                    }
                }
            }
        }
    }
}

/** Tombol hanya dari daftar server; tombol yang belum boleh tampil nonaktif dengan alasannya. */
@Composable
private fun BilahTindakan(
    d: DetailDesain,
    keadaan: KeadaanDetailDesain,
    onUnggah: () -> Unit,
    onJalankan: (String) -> Unit,
    onBukaSiapCetak: () -> Unit
) {
    val sibuk = keadaan.proses != null
    keadaan.drafBelumLengkap?.let {
        TombolUtama(
            teks = stringResource(R.string.dsn_unggah_lanjutkan, it.nomor),
            onKlik = onUnggah,
            modifier = Modifier.fillMaxWidth(),
            aktif = !sibuk,
            memuat = keadaan.proses == KodeTindakanDesain.UNGGAH_DRAF
        )
    }
    d.tindakan.forEach { t ->
        val memuat = keadaan.proses == t.kode
        val aktif = t.boleh && !sibuk
        when (t.kode) {
            KodeTindakanDesain.UNGGAH_DRAF -> if (keadaan.drafBelumLengkap == null) {
                TombolUtama(
                    teks = stringResource(R.string.dsn_unggah_judul, d.versiTerakhir + 1),
                    onKlik = onUnggah,
                    modifier = Modifier.fillMaxWidth(),
                    aktif = aktif,
                    memuat = memuat,
                    alasanNonaktif = t.alasanTidakBoleh
                )
            }
            KodeTindakanDesain.TANDAI_SIAP_CETAK -> TombolUtama(
                teks = stringResource(R.string.dsn_buka_cek),
                onKlik = onBukaSiapCetak,
                modifier = Modifier.fillMaxWidth(),
                aktif = aktif,
                alasanNonaktif = t.alasanTidakBoleh
            )
            KodeTindakanDesain.KIRIM_KE_PELANGGAN -> TombolKedua(
                teks = t.label,
                onKlik = { onJalankan(t.kode) },
                modifier = Modifier.fillMaxWidth(),
                aktif = aktif,
                memuat = memuat,
                alasanNonaktif = t.alasanTidakBoleh
            )
            else -> TombolUtama(
                teks = t.label,
                onKlik = { onJalankan(t.kode) },
                modifier = Modifier.fillMaxWidth(),
                aktif = aktif,
                memuat = memuat,
                alasanNonaktif = t.alasanTidakBoleh
            )
        }
    }
}

/** Dialog unggah draf: catatan untuk pelanggan dan berkas (gambar atau PDF). */
@Composable
private fun DialogUnggah(
    nomorVersi: Int,
    lanjutan: Boolean,
    memuat: Boolean,
    pilihBerkas: (suspend () -> List<BerkasTerpilih>)?,
    onUnggah: (String, List<BerkasTerpilih>) -> Unit,
    onTutup: () -> Unit
) {
    val catatan = rememberTextFieldState()
    var berkas by remember { mutableStateOf(emptyList<BerkasTerpilih>()) }
    var gagalBaca by remember { mutableStateOf(false) }
    val lingkup = rememberCoroutineScope()
    val konteks = LocalContext.current
    val pembaca = remember(konteks) { PembacaBerkasAndroid(konteks) }
    val peluncur =
        rememberLauncherForActivityResult(ActivityResultContracts.OpenMultipleDocuments()) { uri: List<Uri> ->
            lingkup.launch {
                val hasil = uri.take(JUMLAH_BERKAS_PER_VERSI).map { pembaca.baca(it) }
                gagalBaca = hasil.any { it == null }
                berkas = hasil.filterNotNull()
            }
        }
    AlertDialog(
        onDismissRequest = onTutup,
        title = {
            Text(
                if (lanjutan) {
                    stringResource(R.string.dsn_unggah_lanjutkan, nomorVersi)
                } else {
                    stringResource(R.string.dsn_unggah_judul, nomorVersi)
                }
            )
        },
        text = {
            Column(verticalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j3)) {
                if (!lanjutan) KolomTeks(catatan, stringResource(R.string.dsn_unggah_catatan), satuBaris = false)
                TombolKedua(
                    teks = stringResource(R.string.dsn_unggah_pilih),
                    onKlik = {
                        if (pilihBerkas != null) {
                            lingkup.launch { berkas = pilihBerkas() }
                        } else {
                            peluncur.launch(TIPE_BERKAS_DESAIN.toTypedArray())
                        }
                    },
                    modifier = Modifier.fillMaxWidth()
                )
                KeteranganBerkas(berkas.size, gagalBaca)
            }
        },
        confirmButton = {
            TombolUtama(
                teks = stringResource(R.string.dsn_unggah_kirim),
                onKlik = { onUnggah(catatan.text.toString(), berkas) },
                aktif = berkas.isNotEmpty() && !memuat,
                memuat = memuat,
                modifier = Modifier.testTag(TAG_KIRIM_UNGGAH)
            )
        },
        dismissButton = { TombolTeks(teks = stringResource(R.string.dsn_unggah_batal), onKlik = onTutup) }
    )
}

@Composable
private fun KeteranganBerkas(jumlah: Int, gagalBaca: Boolean) {
    Text(
        if (jumlah == 0) {
            stringResource(R.string.dsn_unggah_petunjuk, JUMLAH_BERKAS_PER_VERSI)
        } else {
            stringResource(R.string.dsn_unggah_terpilih, jumlah)
        },
        style = MaterialTheme.typography.bodySmall
    )
    if (gagalBaca) {
        Text(
            stringResource(R.string.dsn_unggah_gagal_baca),
            style = MaterialTheme.typography.bodySmall,
            color = MaterialTheme.colorScheme.error
        )
    }
}

const val TAG_KIRIM_UNGGAH = "kirim_unggah_desain"

/** Menampilkan pesan tindakan sekali lewat [onPesan], lalu menandainya terbaca. */
@Composable
internal fun TampilkanPesan(pesan: PesanDesain?, onPesan: (String, Boolean) -> Unit, onTerbaca: () -> Unit) {
    val konteks = LocalContext.current
    LaunchedEffect(pesan) {
        when (pesan) {
            null -> Unit
            is PesanDesain.Berhasil -> onPesan(
                pesan.angka?.let { konteks.getString(pesan.teks, it) } ?: konteks.getString(pesan.teks),
                true
            )
            is PesanDesain.Gagal -> onPesan(
                pesan.pesan ?: pesan.angka?.let { konteks.getString(pesan.teks, it) } ?: konteks.getString(pesan.teks),
                false
            )
        }
        if (pesan != null) onTerbaca()
    }
}
