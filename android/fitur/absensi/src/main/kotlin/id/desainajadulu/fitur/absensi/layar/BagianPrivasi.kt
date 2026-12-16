package id.desainajadulu.fitur.absensi.layar

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.selection.toggleable
import androidx.compose.material3.Checkbox
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.semantics
import id.desainajadulu.core.data.absensi.PemberitahuanPrivasi
import id.desainajadulu.core.desain.TokenDad
import id.desainajadulu.core.desain.WarnaStatusDad
import id.desainajadulu.core.desain.komponen.KartuDad
import id.desainajadulu.core.desain.komponen.TombolTeks
import id.desainajadulu.core.desain.komponen.TombolUtama
import id.desainajadulu.fitur.absensi.R

const val TAG_PRIVASI = "privasi_absensi"
const val TAG_CENTANG_PRIVASI = "centang_privasi"
const val TAG_SETUJU_PRIVASI = "setuju_privasi"

private val IKON_BUTIR = listOf(R.drawable.abs_ikon_kamera, R.drawable.abs_ikon_lokasi, R.drawable.abs_ikon_jam)

/**
 * Pemberitahuan data absensi (Stitch layar 1; UU PDP): muncul sekali sebelum absen pertama dan setiap kali versinya
 * berganti. Isi butir, siapa yang melihat, dan masa simpan datang dari server agar sama dengan kebijakan yang berlaku.
 */
@Suppress("LongMethod") // urutan kartu sama dengan rancangan Stitch layar 1
@Composable
internal fun BagianPrivasi(
    privasi: PemberitahuanPrivasi,
    centang: Boolean,
    memuat: Boolean,
    onCentang: (Boolean) -> Unit,
    onSetuju: () -> Unit,
    onNanti: () -> Unit
) {
    val ungu = MaterialTheme.colorScheme
    val teal = WarnaStatusDad.dikerjakan
    KerangkaAbsensi(
        tag = TAG_PRIVASI,
        modifier = Modifier.fillMaxSize(),
        bawah = {
            Row(
                Modifier.fillMaxWidth().heightIn(min = TokenDad.Jarak.areaSentuhMinimal)
                    .toggleable(centang, role = Role.Checkbox, onValueChange = onCentang)
                    .testTag(TAG_CENTANG_PRIVASI),
                verticalAlignment = Alignment.CenterVertically
            ) {
                Checkbox(checked = centang, onCheckedChange = null)
                Text(stringResource(R.string.abs_privasi_centang), style = MaterialTheme.typography.bodyLarge)
            }
            TombolUtama(
                teks = stringResource(R.string.abs_privasi_setuju),
                onKlik = onSetuju,
                modifier = Modifier.fillMaxWidth().testTag(TAG_SETUJU_PRIVASI),
                aktif = centang,
                memuat = memuat,
                alasanNonaktif = stringResource(R.string.abs_privasi_alasan).takeUnless { centang }
            )
            TombolTeks(stringResource(R.string.abs_privasi_nanti), onNanti, Modifier.fillMaxWidth())
        }
    ) {
        KotakIkon(R.drawable.abs_ikon_perisai, ungu.primaryContainer, ungu.onPrimaryContainer)
        Text(
            stringResource(R.string.abs_privasi_judul),
            style = MaterialTheme.typography.headlineSmall,
            modifier = Modifier.semantics { heading() }
        )
        Keterangan(stringResource(R.string.abs_privasi_pengantar))
        KartuDad(Modifier.fillMaxWidth()) {
            Column(Modifier.fillMaxWidth(), verticalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j3)) {
                Text(
                    stringResource(R.string.abs_privasi_dicatat),
                    style = MaterialTheme.typography.titleMedium,
                    modifier = Modifier.semantics { heading() }
                )
                privasi.butir.forEachIndexed { i, butir ->
                    if (i > 0) HorizontalDivider(color = ungu.outlineVariant)
                    val ikon = IKON_BUTIR[i % IKON_BUTIR.size]
                    val (latar, warna) = if (ikon == R.drawable.abs_ikon_lokasi) {
                        teal.latar to teal.teks
                    } else {
                        ungu.primaryContainer to ungu.onPrimaryContainer
                    }
                    Row(
                        horizontalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j3),
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        KotakIkon(ikon, latar, warna)
                        Text(butir, style = MaterialTheme.typography.bodyLarge)
                    }
                }
            }
        }
        KartuInfo(R.drawable.abs_ikon_lihat, stringResource(R.string.abs_privasi_siapa), privasi.siapaMelihat, true)
        KartuInfo(R.drawable.abs_ikon_simpan, stringResource(R.string.abs_privasi_simpan), privasi.disimpanUntuk, false)
    }
}

@Composable
private fun KartuInfo(ikon: Int, judul: String, isi: String, teal: Boolean) {
    val warna = if (teal) {
        WarnaStatusDad.dikerjakan.latar to WarnaStatusDad.dikerjakan.teks
    } else {
        MaterialTheme.colorScheme.primaryContainer to MaterialTheme.colorScheme.onPrimaryContainer
    }
    KartuDad(Modifier.fillMaxWidth()) {
        Row(horizontalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j3)) {
            KotakIkon(ikon, warna.first, warna.second)
            Column(verticalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j1)) {
                Text(judul, style = MaterialTheme.typography.titleMedium, modifier = Modifier.semantics { heading() })
                Text(
                    isi,
                    style = MaterialTheme.typography.bodyMedium,
                    color = MaterialTheme.colorScheme.onSurfaceVariant
                )
            }
        }
    }
}
