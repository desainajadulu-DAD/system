package id.desainajadulu.fitur.pembayaran.layar

import androidx.core.content.FileProvider
import id.desainajadulu.fitur.pembayaran.R

/**
 * Penyedia berkas khusus foto kamera bukti pembayaran. Dibuat sebagai subkelas agar tidak bentrok dengan
 * penyedia berkas laporan kasir di manifest gabungan (satu nama kelas hanya boleh didaftarkan sekali).
 */
class PenyediaFotoBukti : FileProvider(R.xml.jalur_foto_bukti)
