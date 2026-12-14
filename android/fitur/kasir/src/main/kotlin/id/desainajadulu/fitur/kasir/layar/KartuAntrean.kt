package id.desainajadulu.fitur.kasir.layar

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import id.desainajadulu.core.data.kasir.PesananAntrean
import id.desainajadulu.core.data.kasir.RiwayatAntrean
import id.desainajadulu.core.desain.TokenDad
import id.desainajadulu.core.desain.WarnaStatus
import id.desainajadulu.core.desain.WarnaStatusDad
import id.desainajadulu.core.desain.komponen.KartuDad
import id.desainajadulu.core.desain.komponen.TombolKedua
import id.desainajadulu.core.desain.komponen.TombolUtama
import id.desainajadulu.core.desain.komponen.TombolWhatsApp
import id.desainajadulu.fitur.kasir.R
import id.desainajadulu.fitur.kasir.model.AksiAntrean
import id.desainajadulu.fitur.kasir.model.KEPALA_STRUK_DAD
import id.desainajadulu.fitur.kasir.model.MetodeBayar
import id.desainajadulu.fitur.kasir.model.TahapAntrean
import id.desainajadulu.fitur.kasir.model.pesanSiapDiambil
import java.time.OffsetDateTime
import java.time.format.DateTimeFormatter

private val FORMAT_JAM = DateTimeFormatter.ofPattern("HH.mm")

/** Satu pesanan: nomor ambil besar, barang dan catatannya, tahap, lalu tombol tahap berikutnya. */
@Composable
internal fun KartuAntrean(
    pesanan: PesananAntrean,
    memproses: Boolean,
    sibuk: Boolean,
    onAksi: (AksiAntrean) -> Unit,
    onGagalWhatsApp: (String) -> Unit,
    modifier: Modifier = Modifier
) {
    val tahap = TahapAntrean.dariKode(pesanan.tahap)
    KartuDad(modifier = modifier.fillMaxWidth().padding(horizontal = TokenDad.Jarak.j4, vertical = TokenDad.Jarak.j1)) {
        Row(horizontalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j3), verticalAlignment = Alignment.Top) {
            NomorAmbil(pesanan.nomorAmbil, tahap?.let(::warnaTahap) ?: WarnaStatusDad.draf)
            Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j1)) {
                Text(
                    pesanan.pelanggan?.nama ?: stringResource(R.string.antrean_umum),
                    style = MaterialTheme.typography.titleMedium,
                    modifier = Modifier.semantics { heading() }
                )
                Text(
                    pesanan.nomor,
                    style = MaterialTheme.typography.bodySmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant
                )
                tahap?.let { ChipTahap(it) }
            }
        }
        Column(
            Modifier.padding(top = TokenDad.Jarak.j3),
            verticalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j2)
        ) {
            pesanan.baris.forEach { b ->
                Text(
                    "${b.nama} · ${b.varian} · ${b.jumlah} ${b.satuan}",
                    style = MaterialTheme.typography.bodyMedium,
                    fontWeight = FontWeight.Medium
                )
                b.catatan?.let { CatatanBaris(it) }
            }
            InfoTahap(pesanan, tahap)
            pesanan.riwayat.lastOrNull()?.let { RiwayatTerakhir(it) }
        }
        TombolTahap(pesanan, tahap, memproses, sibuk, onAksi, onGagalWhatsApp)
    }
}

@Composable
private fun NomorAmbil(nomor: String, warna: WarnaStatus) {
    val bacaan = stringResource(R.string.antrean_nomor_ambil_pembacaan, nomor)
    Surface(
        color = warna.latar,
        contentColor = warna.teks,
        shape = RoundedCornerShape(TokenDad.Sudut.sedang),
        border = BorderStroke(1.dp, warna.garis),
        modifier = Modifier.clearAndSetSemantics { contentDescription = bacaan }
    ) {
        Column(
            horizontalAlignment = Alignment.CenterHorizontally,
            modifier = Modifier.padding(horizontal = TokenDad.Jarak.j3, vertical = TokenDad.Jarak.j2)
        ) {
            Text(stringResource(R.string.antrean_nomor_ambil), style = MaterialTheme.typography.labelSmall)
            Text(nomor, style = MaterialTheme.typography.headlineMedium, fontWeight = FontWeight.Bold)
        }
    }
}

@Composable
private fun ChipTahap(tahap: TahapAntrean) {
    val warna = warnaTahap(tahap)
    val nama = labelTahap(tahap)
    val bacaan = stringResource(R.string.antrean_tahap_pembacaan, nama)
    Surface(
        color = warna.latar,
        contentColor = warna.teks,
        shape = RoundedCornerShape(TokenDad.Sudut.kecil),
        border = BorderStroke(1.dp, warna.garis),
        modifier = Modifier.clearAndSetSemantics { contentDescription = bacaan }
    ) {
        Text(
            nama,
            style = MaterialTheme.typography.labelMedium,
            modifier = Modifier.padding(horizontal = TokenDad.Jarak.j2, vertical = 2.dp)
        )
    }
}

/** Catatan baris (teks stempel, nama di ID card) ditampilkan utuh: inilah yang dicetak pengerja. */
@Composable
private fun CatatanBaris(catatan: String) {
    Surface(
        color = MaterialTheme.colorScheme.surfaceVariant,
        shape = RoundedCornerShape(TokenDad.Sudut.kecil),
        modifier = Modifier.fillMaxWidth()
    ) {
        Text(
            catatan,
            style = MaterialTheme.typography.bodyMedium,
            modifier = Modifier.padding(TokenDad.Jarak.j2)
        )
    }
}

@Composable
private fun InfoTahap(pesanan: PesananAntrean, tahap: TahapAntrean?) {
    val metode =
        MetodeBayar.entries.firstOrNull { it.name == pesanan.metode }?.let { labelMetode(it) } ?: pesanan.metode
    val (teks, warna) =
        when (tahap) {
            TahapAntrean.MENUNGGU_VERIFIKASI -> {
                val id = when {
                    pesanan.perluDikerjakan -> R.string.antrean_info_menunggu_kerja
                    else -> R.string.antrean_info_menunggu_serah
                }
                stringResource(id, metode) to WarnaStatusDad.menunggu.teks
            }
            TahapAntrean.PERBAIKAN ->
                stringResource(R.string.antrean_info_perbaikan, pesanan.alasanPerbaikan.orEmpty()) to
                    WarnaStatusDad.bermasalah.teks
            else -> return
        }
    Text(teks, style = MaterialTheme.typography.bodyMedium, fontWeight = FontWeight.Medium, color = warna)
}

@Composable
private fun RiwayatTerakhir(r: RiwayatAntrean) {
    val jam = runCatching { OffsetDateTime.parse(r.pada).format(FORMAT_JAM) }.getOrDefault(r.pada)
    val aksi = AksiAntrean.dariKode(r.aksi)?.let { labelRiwayat(it) } ?: r.aksi
    Text(
        stringResource(R.string.antrean_riwayat_terakhir, aksi, r.oleh.nama, jam),
        style = MaterialTheme.typography.bodySmall,
        color = MaterialTheme.colorScheme.onSurfaceVariant
    )
}

@Composable
private fun TombolTahap(
    pesanan: PesananAntrean,
    tahap: TahapAntrean?,
    memproses: Boolean,
    sibuk: Boolean,
    onAksi: (AksiAntrean) -> Unit,
    onGagalWhatsApp: (String) -> Unit
) {
    val aksi = pesanan.aksi.mapNotNull { AksiAntrean.dariKode(it) }
    val whatsapp = pesanan.pelanggan?.whatsapp
    if (aksi.isEmpty() && tahap != TahapAntrean.SIAP_DIAMBIL) return
    Column(
        modifier = Modifier.fillMaxWidth().padding(top = TokenDad.Jarak.j3),
        verticalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j2)
    ) {
        aksi.forEach { a ->
            val teks = labelAksi(a)
            if (a == AksiAntrean.PERLU_PERBAIKAN) {
                TombolKedua(teks = teks, onKlik = { onAksi(a) }, aktif = !sibuk, modifier = Modifier.fillMaxWidth())
            } else {
                TombolUtama(
                    teks = teks,
                    onKlik = { onAksi(a) },
                    aktif = !sibuk || memproses,
                    memuat = memproses,
                    modifier = Modifier.fillMaxWidth()
                )
            }
        }
        if (tahap == TahapAntrean.SIAP_DIAMBIL) {
            if (whatsapp != null) {
                val gagal = stringResource(R.string.antrean_kabari_gagal)
                TombolWhatsApp(
                    nomor = whatsapp,
                    pesan = pesanSiapDiambil(pesanan, KEPALA_STRUK_DAD.nama),
                    onGagalMembuka = { onGagalWhatsApp(gagal) },
                    teks = stringResource(R.string.antrean_kabari),
                    modifier = Modifier.fillMaxWidth()
                )
            } else if (pesanan.pelanggan != null) {
                Text(
                    stringResource(R.string.antrean_tanpa_wa),
                    style = MaterialTheme.typography.bodySmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant
                )
            }
        }
    }
}

/** Warna tahap mengikuti kelompok warna status PRD 5.2 (`docs/desain/arah-visual.md` bagian 2). */
internal fun warnaTahap(tahap: TahapAntrean): WarnaStatus = when (tahap) {
    TahapAntrean.MENUNGGU_VERIFIKASI, TahapAntrean.ANTRE -> WarnaStatusDad.menunggu
    TahapAntrean.DIKERJAKAN, TahapAntrean.DIPERIKSA -> WarnaStatusDad.dikerjakan
    TahapAntrean.PERBAIKAN -> WarnaStatusDad.bermasalah
    TahapAntrean.SIAP_DIAMBIL, TahapAntrean.DISERAHKAN -> WarnaStatusDad.selesai
}

@Composable
private fun labelTahap(tahap: TahapAntrean): String = stringResource(
    when (tahap) {
        TahapAntrean.MENUNGGU_VERIFIKASI -> R.string.antrean_tahap_menunggu
        TahapAntrean.ANTRE -> R.string.antrean_tahap_antre
        TahapAntrean.DIKERJAKAN -> R.string.antrean_tahap_dikerjakan
        TahapAntrean.DIPERIKSA -> R.string.antrean_tahap_diperiksa
        TahapAntrean.PERBAIKAN -> R.string.antrean_tahap_perbaikan
        TahapAntrean.SIAP_DIAMBIL -> R.string.antrean_tahap_siap
        TahapAntrean.DISERAHKAN -> R.string.antrean_tahap_diserahkan
    }
)

@Composable
private fun labelAksi(aksi: AksiAntrean): String = stringResource(
    when (aksi) {
        AksiAntrean.MULAI -> R.string.antrean_aksi_mulai
        AksiAntrean.SELESAI_DIKERJAKAN -> R.string.antrean_aksi_selesai
        AksiAntrean.LULUS_PERIKSA -> R.string.antrean_aksi_lulus
        AksiAntrean.PERLU_PERBAIKAN -> R.string.antrean_aksi_perbaikan
        AksiAntrean.SELESAI_DIPERBAIKI -> R.string.antrean_aksi_selesai_perbaikan
        AksiAntrean.SERAHKAN -> R.string.antrean_aksi_serahkan
    }
)

@Composable
private fun labelRiwayat(aksi: AksiAntrean): String = stringResource(
    when (aksi) {
        AksiAntrean.MULAI -> R.string.antrean_riwayat_mulai
        AksiAntrean.SELESAI_DIKERJAKAN -> R.string.antrean_riwayat_selesai
        AksiAntrean.LULUS_PERIKSA -> R.string.antrean_riwayat_lulus
        AksiAntrean.PERLU_PERBAIKAN -> R.string.antrean_riwayat_perbaikan
        AksiAntrean.SELESAI_DIPERBAIKI -> R.string.antrean_riwayat_selesai_perbaikan
        AksiAntrean.SERAHKAN -> R.string.antrean_riwayat_serahkan
    }
)
