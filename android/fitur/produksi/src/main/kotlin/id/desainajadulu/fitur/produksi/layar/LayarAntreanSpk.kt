package id.desainajadulu.fitur.produksi.layar

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.selection.toggleable
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.PrimaryTabRow
import androidx.compose.material3.Switch
import androidx.compose.material3.Tab
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.Role
import androidx.lifecycle.compose.LifecycleResumeEffect
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewmodel.compose.viewModel
import androidx.lifecycle.viewmodel.initializer
import androidx.lifecycle.viewmodel.viewModelFactory
import id.desainajadulu.core.data.spk.FakeSpkRepository
import id.desainajadulu.core.data.spk.SpkRepository
import id.desainajadulu.core.data.spk.TabAntreanSpk
import id.desainajadulu.core.desain.TokenDad
import id.desainajadulu.core.desain.komponen.BilahAtas
import id.desainajadulu.core.desain.komponen.DaftarDad
import id.desainajadulu.core.desain.komponen.LayarKosong
import id.desainajadulu.fitur.produksi.R
import id.desainajadulu.fitur.produksi.model.kosongTabSpk
import id.desainajadulu.fitur.produksi.model.namaTabSpk
import id.desainajadulu.fitur.produksi.model.urutanTabSpk

const val TAG_ANTREAN_SPK = "antrean_spk"

/**
 * Antrean SPK (TASK-056, F-052; Stitch layar 1): tab sesuai peran (Cetak, Proyek, Tertahan), tab Proyek dikelompokkan
 * per tahap aktif, kartu dengan progres tahap, tenggat, penanggung jawab, dan foto yang masih menunggu sinyal.
 */
@Composable
fun LayarAntreanSpk(
    onBukaSpk: (String) -> Unit,
    onKembali: (() -> Unit)? = null,
    repositori: SpkRepository? = null,
    antreanFoto: AntreanFotoProgres? = null,
    hanyaSayaAwal: Boolean = false,
    model: AntreanSpkViewModel = viewModel(
        key = "antrean-spk",
        factory = viewModelFactory {
            initializer { AntreanSpkViewModel(repositori ?: FakeSpkRepository(), antreanFoto, hanyaSayaAwal) }
        }
    )
) {
    val keadaan by model.keadaan.collectAsStateWithLifecycle()
    MuatUlangSaatKembali(model::muat)
    Column(Modifier.fillMaxSize()) {
        BilahAtas(judul = stringResource(R.string.prd_antrean_judul), onKembali = onKembali)
        if (keadaan.item.any { it.demo }) LabelDemo()
        TabSpk(keadaan, model::pilihTab)
        SaklarHanyaSaya(keadaan.hanyaSaya, model::ubahHanyaSaya)
        keadaan.tab?.let {
            Keterangan(stringResource(urutanTabSpk(it)), Modifier.padding(horizontal = TokenDad.Jarak.j4))
        }
        DaftarDad(
            item = barisAntrean(keadaan.tab, keadaan.item),
            kunci = { it.kunci },
            kosong = {
                LayarKosong(
                    judul = stringResource(kosongTabSpk(keadaan.tab ?: TabAntreanSpk.CETAK)),
                    keterangan = stringResource(R.string.prd_kosong_keterangan)
                )
            },
            modifier = Modifier.fillMaxWidth().weight(1f).testTag(TAG_ANTREAN_SPK),
            memuat = keadaan.memuat,
            pesanGalat = if (keadaan.galat) keadaan.pesanGalat ?: stringResource(R.string.prd_galat_muat) else null,
            onCobaLagi = model::muat,
            memuatBerikutnya = keadaan.memuatBerikutnya,
            onMuatBerikutnya = keadaan.kursor?.let { { model.muatBerikutnya() } }
        ) { baris ->
            Column(
                Modifier.fillMaxWidth().padding(horizontal = TokenDad.Jarak.j4, vertical = TokenDad.Jarak.j1),
                horizontalAlignment = Alignment.CenterHorizontally
            ) {
                val lebar = Modifier.widthIn(max = LEBAR_ISI_MAKS).fillMaxWidth()
                when (baris) {
                    is BarisAntreanSpk.Kelompok -> JudulBagian(
                        stringResource(
                            R.string.prd_kelompok_jumlah,
                            baris.nama ?: stringResource(R.string.prd_semua_tahap_selesai),
                            baris.jumlah
                        ),
                        lebar.padding(top = TokenDad.Jarak.j2)
                    )
                    is BarisAntreanSpk.Kartu -> KartuRingkasSpk(
                        baris.spk,
                        keadaan.fotoTertunda[baris.spk.id] ?: FotoTertunda(),
                        onKlik = { onBukaSpk(baris.spk.id) },
                        modifier = lebar
                    )
                }
            }
        }
    }
}

@Composable
private fun TabSpk(keadaan: KeadaanAntreanSpk, onPilih: (TabAntreanSpk) -> Unit) {
    val tab = keadaan.tab
    if (keadaan.tabTersedia.isEmpty() || tab == null) return
    PrimaryTabRow(selectedTabIndex = keadaan.tabTersedia.indexOf(tab).coerceAtLeast(0)) {
        keadaan.tabTersedia.forEach { t ->
            val nama = stringResource(namaTabSpk(t))
            val jumlah = keadaan.jumlahPerTab[t]
            Tab(
                selected = tab == t,
                onClick = { onPilih(t) },
                text = { Text(if (jumlah == null) nama else stringResource(R.string.prd_tab_jumlah, nama, jumlah)) },
                modifier = Modifier.heightIn(min = TokenDad.Jarak.areaSentuhMinimal)
            )
        }
    }
}

@Composable
private fun SaklarHanyaSaya(nilai: Boolean, onUbah: (Boolean) -> Unit) {
    Row(
        Modifier
            .fillMaxWidth()
            .heightIn(min = TokenDad.Jarak.areaSentuhMinimal)
            .toggleable(value = nilai, role = Role.Switch, onValueChange = onUbah)
            .padding(horizontal = TokenDad.Jarak.j4),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.SpaceBetween
    ) {
        Text(stringResource(R.string.prd_saring_saya), style = MaterialTheme.typography.bodyMedium)
        // Baris yang menangani ketukan; saklar hanya tampilan agar tidak dibacakan dua kali.
        Switch(checked = nilai, onCheckedChange = null)
    }
}

/** Memuat ulang saat layar kembali tampil (misalnya setelah kembali dari rincian), tidak pada tampil pertama. */
@Composable
internal fun MuatUlangSaatKembali(muat: () -> Unit) {
    val pertama = remember { mutableStateOf(true) }
    LifecycleResumeEffect(Unit) {
        if (pertama.value) pertama.value = false else muat()
        onPauseOrDispose {}
    }
}
