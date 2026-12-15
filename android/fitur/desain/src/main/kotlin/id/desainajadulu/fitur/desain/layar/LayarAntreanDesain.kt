package id.desainajadulu.fitur.desain.layar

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
import androidx.compose.material3.PrimaryScrollableTabRow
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
import id.desainajadulu.core.data.desain.DesainRepository
import id.desainajadulu.core.data.desain.FakeDesainRepository
import id.desainajadulu.core.data.desain.TabAntreanDesain
import id.desainajadulu.core.desain.TokenDad
import id.desainajadulu.core.desain.komponen.BilahAtas
import id.desainajadulu.core.desain.komponen.DaftarDad
import id.desainajadulu.core.desain.komponen.LayarKosong
import id.desainajadulu.fitur.desain.R
import id.desainajadulu.fitur.desain.model.kosongTab
import id.desainajadulu.fitur.desain.model.namaTab

const val TAG_ANTREAN_DESAIN = "antrean_desain"

/**
 * Antrean desain (TASK-055, F-051; Stitch layar 1): empat tab sesuai tahap kerja desainer, kartu dengan versi, tenggat,
 * dan sisa jatah revisi. Tidak ada data pembayaran di layar ini.
 */
@Composable
fun LayarAntreanDesain(
    onBukaDesain: (String) -> Unit,
    onKembali: (() -> Unit)? = null,
    repositori: DesainRepository? = null,
    hanyaSayaAwal: Boolean = false,
    model: AntreanDesainViewModel = viewModel(
        key = "antrean-desain",
        factory = viewModelFactory {
            initializer { AntreanDesainViewModel(repositori ?: FakeDesainRepository(), hanyaSayaAwal) }
        }
    )
) {
    val keadaan by model.keadaan.collectAsStateWithLifecycle()
    MuatUlangSaatKembali(model::muat)
    Column(Modifier.fillMaxSize()) {
        BilahAtas(judul = stringResource(R.string.dsn_antrean_judul), onKembali = onKembali)
        if (keadaan.item.any { it.demo }) LabelDemo()
        PrimaryScrollableTabRow(selectedTabIndex = keadaan.tab.ordinal, edgePadding = TokenDad.Jarak.j4) {
            TabAntreanDesain.entries.forEach { tab ->
                val nama = stringResource(namaTab(tab))
                val jumlah = keadaan.jumlahPerTab[tab]
                Tab(
                    selected = keadaan.tab == tab,
                    onClick = { model.pilihTab(tab) },
                    text = {
                        Text(
                            if (jumlah ==
                                null
                            ) {
                                nama
                            } else {
                                stringResource(R.string.dsn_tab_jumlah, nama, jumlah)
                            }
                        )
                    },
                    modifier = Modifier.heightIn(min = TokenDad.Jarak.areaSentuhMinimal)
                )
            }
        }
        SaklarHanyaSaya(keadaan.hanyaSaya, model::ubahHanyaSaya)
        DaftarDad(
            item = keadaan.item,
            kunci = { it.id },
            kosong = {
                LayarKosong(
                    judul = stringResource(kosongTab(keadaan.tab)),
                    keterangan = stringResource(R.string.dsn_kosong_keterangan)
                )
            },
            modifier = Modifier.fillMaxWidth().weight(1f).testTag(TAG_ANTREAN_DESAIN),
            memuat = keadaan.memuat,
            pesanGalat = if (keadaan.galat) keadaan.pesanGalat ?: stringResource(R.string.dsn_galat_muat) else null,
            onCobaLagi = model::muat,
            memuatBerikutnya = keadaan.memuatBerikutnya,
            onMuatBerikutnya = keadaan.kursor?.let { { model.muatBerikutnya() } }
        ) { d ->
            Column(
                Modifier.fillMaxWidth().padding(horizontal = TokenDad.Jarak.j4, vertical = TokenDad.Jarak.j1),
                horizontalAlignment = Alignment.CenterHorizontally
            ) {
                KartuRingkasDesain(d, onKlik = { onBukaDesain(d.id) }, Modifier.widthIn(max = LEBAR_ISI_MAKS))
            }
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
        Text(stringResource(R.string.dsn_saring_saya), style = MaterialTheme.typography.bodyMedium)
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
