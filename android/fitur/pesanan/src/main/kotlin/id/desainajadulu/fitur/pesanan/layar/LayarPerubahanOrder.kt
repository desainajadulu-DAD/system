package id.desainajadulu.fitur.pesanan.layar

import androidx.activity.compose.BackHandler
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ColumnScope
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.text.input.rememberTextFieldState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.runtime.snapshotFlow
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewmodel.compose.viewModel
import androidx.lifecycle.viewmodel.initializer
import androidx.lifecycle.viewmodel.viewModelFactory
import id.desainajadulu.core.data.pesanan.FakePerubahanOrderRepository
import id.desainajadulu.core.data.pesanan.PerubahanOrder
import id.desainajadulu.core.data.pesanan.PerubahanOrderRepository
import id.desainajadulu.core.data.pesanan.ResponsPerubahanOrder
import id.desainajadulu.core.data.pesanan.TindakanPerubahan
import id.desainajadulu.core.desain.TokenDad
import id.desainajadulu.core.desain.komponen.BilahAtas
import id.desainajadulu.core.desain.komponen.DialogBuangPerubahan
import id.desainajadulu.core.desain.komponen.KerangkaMemuat
import id.desainajadulu.core.desain.komponen.KolomTeks
import id.desainajadulu.core.desain.komponen.LayarGalat
import id.desainajadulu.core.desain.komponen.LayarKosong
import id.desainajadulu.core.desain.komponen.TombolKedua
import id.desainajadulu.core.desain.komponen.TombolTeks
import id.desainajadulu.core.desain.komponen.TombolUtama
import id.desainajadulu.fitur.pesanan.R

const val TAG_PERUBAHAN_ORDER = "perubahan_order"
private const val KODE_TIDAK_DITEMUKAN = "TIDAK_DITEMUKAN"
private val LEBAR_ISI_MAKS = 720.dp

/** Ikon tombol utama sesuai rancangan Stitch: kirim untuk ajukan, centang untuk terapkan. */
private val IKON_TINDAKAN = mapOf(
    TindakanPerubahan.BUAT_REVISI to R.drawable.ubah_ikon_revisi,
    TindakanPerubahan.AJUKAN_OWNER to R.drawable.ubah_ikon_kirim,
    TindakanPerubahan.TERAPKAN to R.drawable.ubah_ikon_centang
)

/** Tindakan yang ditampilkan sebagai tombol di bilah bawah (penilaian dampak punya formulir sendiri). */
private val TINDAKAN_TOMBOL = listOf(
    TindakanPerubahan.BUAT_REVISI,
    TindakanPerubahan.AJUKAN_OWNER,
    TindakanPerubahan.TERAPKAN
)

/**
 * Perubahan order (TASK-043b-2; PSN-06; N67; Stitch `docs/desain/stitch/TASK-043b`). Menampilkan permintaan yang
 * terbuka beserta tahapannya, dampak, revisi penawaran, dan riwayat; tombolnya dari server. Desainer (Jalur Cetak)
 * dan tim produksi (Jalur Proyek) menilai dampak di sini. [onBerubah] dipanggil setelah tindakan berhasil agar detail
 * pesanan dimuat ulang.
 */
@Composable
fun LayarPerubahanOrder(
    idPesanan: String,
    onKeluar: () -> Unit,
    onBerubah: () -> Unit,
    onPesan: (teks: String, berhasil: Boolean) -> Unit,
    onAdaPerubahan: (Boolean) -> Unit = {},
    repositori: PerubahanOrderRepository? = null,
    model: PerubahanOrderViewModel = viewModel(
        key = "perubahan-$idPesanan",
        factory = viewModelFactory {
            initializer { PerubahanOrderViewModel(repositori ?: FakePerubahanOrderRepository(), idPesanan) }
        }
    )
) {
    val keadaan by model.keadaan.collectAsStateWithLifecycle()
    var dialogBuang by rememberSaveable { mutableStateOf(false) }
    val adaIsian = keadaan.adaIsian
    BackHandler(enabled = adaIsian) { dialogBuang = true }
    LaunchedEffect(adaIsian) { onAdaPerubahan(adaIsian) }
    EfekPerubahan(keadaan, onBerubah, onPesan, model::pesanDitampilkan)

    Column(Modifier.fillMaxSize()) {
        val nomor = keadaan.data?.pesanan?.nomor
        val judul = if (nomor ==
            null
        ) {
            stringResource(R.string.ubah_judul)
        } else {
            stringResource(R.string.ubah_judul_nomor, nomor)
        }
        BilahAtas(judul = judul, onKembali = {
            if (adaIsian) dialogBuang = true else onKeluar()
        })
        val data = keadaan.data
        when {
            data != null -> IsiPerubahan(data, keadaan, model)
            keadaan.memuat -> KerangkaMemuat(Modifier.padding(TokenDad.Jarak.j4))
            keadaan.kodeGalatMuat == KODE_TIDAK_DITEMUKAN -> LayarKosong(
                judul = stringResource(R.string.pesanan_tidak_ditemukan),
                keterangan = keadaan.pesanGalatMuat.orEmpty()
            )
            else -> LayarGalat(
                keterangan = keadaan.pesanGalatMuat ?: stringResource(R.string.pesanan_galat_muat),
                onCobaLagi = model::muat
            )
        }
    }
    DialogPerubahan(keadaan, model)
    if (dialogBuang) {
        DialogBuangPerubahan(
            onSimpanDraf = null,
            onBuang = {
                dialogBuang = false
                onKeluar()
            },
            onBatal = { dialogBuang = false }
        )
    }
}

@Composable
private fun EfekPerubahan(
    keadaan: KeadaanPerubahan,
    onBerubah: () -> Unit,
    onPesan: (String, Boolean) -> Unit,
    onSelesai: () -> Unit
) {
    val nomor = keadaan.data?.pesanan?.nomor.orEmpty()
    val teksGagal = stringResource(R.string.pesanan_galat_tindakan)
    val teksAlasan = stringResource(R.string.ubah_galat_alasan_pendek, AturanPerubahan.ALASAN_MIN)
    val teksBerhasil = mapOf(
        PerubahanOrderViewModel.JENIS_CATAT to stringResource(R.string.ubah_pesan_catat, nomor),
        TindakanPerubahan.NILAI_DAMPAK to stringResource(R.string.ubah_pesan_nilai, nomor),
        TindakanPerubahan.BUAT_REVISI to stringResource(R.string.ubah_pesan_revisi, nomor),
        TindakanPerubahan.AJUKAN_OWNER to stringResource(R.string.ubah_pesan_ajukan, nomor),
        TindakanPerubahan.TERAPKAN to stringResource(R.string.ubah_pesan_terapkan, nomor),
        TindakanPerubahan.BATALKAN to stringResource(R.string.ubah_pesan_batalkan, nomor)
    )
    LaunchedEffect(keadaan.pesan) {
        when (val p = keadaan.pesan) {
            is PesanPerubahan.Berhasil -> {
                onBerubah()
                onPesan(teksBerhasil[p.jenis].orEmpty(), true)
            }
            is PesanPerubahan.Gagal -> onPesan(p.pesan ?: teksGagal, false)
            PesanPerubahan.AlasanPendek -> onPesan(teksAlasan, false)
            null -> return@LaunchedEffect
        }
        onSelesai()
    }
}

@Composable
private fun IsiPerubahan(data: ResponsPerubahanOrder, keadaan: KeadaanPerubahan, model: PerubahanOrderViewModel) {
    val o = data.aktif
    KerangkaPerubahan(data.demo, tombol = { BilahTindakan(data, keadaan, model) }) {
        // Urutan mengikuti rancangan Stitch Android: tahapan, info produksi, permintaan, dampak, revisi.
        o?.let { KartuTahapan(it) }
        KotakInfoProduksi()
        if (o == null) {
            if (data.bolehDicatat) {
                FormulirCatat(keadaan, model)
            } else {
                KartuUbah { Text(data.alasanTidakBoleh.orEmpty()) }
            }
        } else {
            KartuPermintaan(o)
            if (TindakanPerubahan.NILAI_DAMPAK in o.tindakan) FormulirDampak(keadaan, model) else KartuDampak(o)
            o.revisi?.let { KartuRevisi(it) }
            KartuTertahan(o)
        }
        KartuRiwayatPerubahan(data.riwayat)
        if (o == null && data.riwayat.isEmpty()) TeksSamar(stringResource(R.string.ubah_kosong))
    }
}

@Composable
private fun KerangkaPerubahan(
    demo: Boolean,
    tombol: @Composable ColumnScope.() -> Unit,
    isi: @Composable ColumnScope.() -> Unit
) {
    Column(Modifier.fillMaxSize()) {
        if (demo) LabelDemo()
        Column(
            Modifier.weight(1f).fillMaxWidth().verticalScroll(rememberScrollState()).testTag(TAG_PERUBAHAN_ORDER),
            horizontalAlignment = Alignment.CenterHorizontally
        ) {
            Column(
                Modifier.widthIn(max = LEBAR_ISI_MAKS).fillMaxWidth().padding(TokenDad.Jarak.j4),
                verticalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j3),
                content = isi
            )
        }
        Column(
            Modifier
                .widthIn(max = LEBAR_ISI_MAKS)
                .fillMaxWidth()
                .align(Alignment.CenterHorizontally),
            content = tombol
        )
    }
}

@Composable
private fun FormulirCatat(keadaan: KeadaanPerubahan, model: PerubahanOrderViewModel) {
    val teks = rememberTextFieldState(keadaan.permintaan)
    LaunchedEffect(Unit) { snapshotFlow { teks.text.toString() }.collect(model::ubahPermintaan) }
    KartuUbah {
        JudulBagian(stringResource(R.string.ubah_catat_judul))
        KolomTeks(
            status = teks,
            label = stringResource(R.string.ubah_permintaan),
            petunjuk = stringResource(R.string.ubah_permintaan_petunjuk, AturanPerubahan.PERMINTAAN_MIN),
            pesanGalat = when (keadaan.galatPermintaan) {
                GalatIsian.PANJANG -> stringResource(
                    R.string.ubah_galat_permintaan_panjang,
                    AturanPerubahan.PERMINTAAN_MAKS
                )
                null -> null
                else -> stringResource(R.string.ubah_galat_permintaan_pendek, AturanPerubahan.PERMINTAAN_MIN)
            },
            aktif = !keadaan.mengirim,
            satuBaris = false
        )
    }
}

@Composable
private fun FormulirDampak(keadaan: KeadaanPerubahan, model: PerubahanOrderViewModel) {
    val bahan = rememberTextFieldState(keadaan.bahan)
    val jadwal = rememberTextFieldState(keadaan.jadwal)
    val pekerjaan = rememberTextFieldState(keadaan.pekerjaan)
    LaunchedEffect(Unit) { snapshotFlow { bahan.text.toString() }.collect { model.ubahDampak(KolomDampak.BAHAN, it) } }
    LaunchedEffect(Unit) {
        snapshotFlow { jadwal.text.toString() }.collect { model.ubahDampak(KolomDampak.JADWAL, it) }
    }
    LaunchedEffect(Unit) {
        snapshotFlow { pekerjaan.text.toString() }.collect { model.ubahDampak(KolomDampak.PEKERJAAN, it) }
    }
    val galatKosong = stringResource(R.string.ubah_galat_kosong)
    val galatPanjang = stringResource(R.string.ubah_galat_dampak_panjang, AturanPerubahan.DAMPAK_MAKS)
    val pesan: (KolomDampak) -> String? = { k ->
        when (keadaan.galatDampak[k]) {
            null -> null
            GalatIsian.PANJANG -> galatPanjang
            else -> galatKosong
        }
    }
    KartuUbah {
        JudulBagian(stringResource(R.string.ubah_dampak))
        listOf(
            Triple(bahan, R.string.ubah_bahan to R.string.ubah_bahan_petunjuk, KolomDampak.BAHAN),
            Triple(jadwal, R.string.ubah_jadwal to R.string.ubah_jadwal_petunjuk, KolomDampak.JADWAL),
            Triple(pekerjaan, R.string.ubah_pekerjaan to R.string.ubah_pekerjaan_petunjuk, KolomDampak.PEKERJAAN)
        ).forEach { (status, teks, kolom) ->
            KolomTeks(
                status = status,
                label = stringResource(teks.first),
                petunjuk = stringResource(teks.second),
                pesanGalat = pesan(kolom),
                aktif = !keadaan.mengirim,
                satuBaris = false
            )
        }
    }
}

/** Tindakan yang belum boleh, tampil nonaktif dengan alasannya. */
@Composable
private fun KartuTertahan(o: PerubahanOrder) {
    if (o.tindakanTertahan.isEmpty() && o.status != "MENUNGGU_OWNER") return
    KartuUbah {
        o.tindakanTertahan.forEach { t ->
            TombolKedua(
                teks = labelTindakanPerubahan(t.tindakan),
                onKlik = {},
                aktif = false,
                alasanNonaktif = t.alasan,
                modifier = Modifier.fillMaxWidth()
            )
        }
        o.persetujuan?.takeIf { o.status == "MENUNGGU_OWNER" }?.let {
            TeksSamar(stringResource(R.string.ubah_menunggu_owner, it.nomor))
        }
    }
}

/** Bilah bawah: satu tombol utama dan tombol teks pembatalan, sesuai tindakan dari server. */
@Composable
private fun ColumnScope.BilahTindakan(
    data: ResponsPerubahanOrder,
    keadaan: KeadaanPerubahan,
    model: PerubahanOrderViewModel
) {
    val o = data.aktif
    val utama: Triple<String, Int, () -> Unit>? = when {
        o == null -> if (data.bolehDicatat) {
            Triple(stringResource(R.string.ubah_aksi_catat), R.drawable.ubah_ikon_centang, model::catat)
        } else {
            null
        }
        TindakanPerubahan.NILAI_DAMPAK in o.tindakan ->
            Triple(stringResource(R.string.ubah_aksi_nilai), R.drawable.ubah_ikon_centang, model::simpanPenilaian)
        else -> TINDAKAN_TOMBOL.firstOrNull { it in o.tindakan }?.let { t ->
            Triple(labelTindakanPerubahan(t), IKON_TINDAKAN.getValue(t)) { model.minta(t) }
        }
    }
    val batal = o != null && TindakanPerubahan.BATALKAN in o.tindakan
    if (utama == null && !batal) return
    HorizontalDivider()
    Column(
        Modifier.fillMaxWidth().padding(horizontal = TokenDad.Jarak.j4, vertical = TokenDad.Jarak.j2),
        verticalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j1)
    ) {
        utama?.let { (label, ikon, aksi) ->
            TombolUtama(
                teks = label,
                onKlik = aksi,
                memuat = keadaan.mengirim,
                modifier = Modifier.fillMaxWidth(),
                ikon = painterResource(ikon)
            )
        }
        if (batal) {
            TombolTeks(
                teks = stringResource(R.string.ubah_aksi_batalkan),
                onKlik = { model.minta(TindakanPerubahan.BATALKAN) },
                aktif = !keadaan.mengirim,
                modifier = Modifier.fillMaxWidth()
            )
        }
    }
}
