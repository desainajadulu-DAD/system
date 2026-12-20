package id.desainajadulu.fitur.kasir.data

import id.desainajadulu.core.data.HasilData
import id.desainajadulu.core.data.kasir.BarisPermintaanKasir
import id.desainajadulu.core.data.kasir.KasirRepository
import id.desainajadulu.core.data.kasir.PermintaanBukaKasir
import id.desainajadulu.core.data.kasir.PermintaanTransaksiKasir
import id.desainajadulu.core.data.kasir.PermintaanTutupKasir
import id.desainajadulu.core.data.kasir.RincianPecahan
import id.desainajadulu.core.data.kasir.SesiKasir
import id.desainajadulu.core.data.kasir.TransaksiKasir
import id.desainajadulu.fitur.kasir.model.BarisKeranjang
import id.desainajadulu.fitur.kasir.model.Keranjang
import id.desainajadulu.fitur.kasir.model.KirimanTransaksi
import id.desainajadulu.fitur.kasir.model.MetodeBayar
import id.desainajadulu.fitur.kasir.model.PelangganKasir
import id.desainajadulu.fitur.kasir.model.PenutupanLokal
import id.desainajadulu.fitur.kasir.model.ProdukKasir
import id.desainajadulu.fitur.kasir.model.RingkasanSesi
import id.desainajadulu.fitur.kasir.model.SesiLokal
import id.desainajadulu.fitur.kasir.model.TransaksiLokal
import java.time.OffsetDateTime

/** Jawaban server untuk layar kasir: berhasil, atau gagal dengan kode dan pesan galat yang bisa ditampilkan. */
sealed interface HasilServer<out T> {
    data class Berhasil<T>(val data: T) : HasilServer<T>

    /** [pesan] `null` bila server tidak memberi pesan (misalnya jaringan putus); layar memakai teks bawaan. */
    data class Gagal(val kode: String, val pesan: String?) : HasilServer<Nothing>
}

/** Sesi dari server beserta ringkasan uangnya (jumlah seharusnya di laci dihitung server). */
data class SesiServer(val sesi: SesiLokal, val ringkasan: RingkasanSesi, val seharusnyaDiLaciRp: Long)

/**
 * Penghubung layar kasir dengan server (TASK-070; keputusan N38). Dipakai hanya bila [KasirRepository.sumberResmi];
 * dengan data contoh layar tetap mencatat di HP saja.
 *
 * Server adalah sumber kebenaran: harga dihitung server dari kode varian dan jumlah, nomor transaksi dan sesi
 * berasal dari server, dan setiap tindakan uang membawa kunci idempotensi yang sama saat dikirim ulang.
 */
class ServerKasir(private val repositori: KasirRepository) {
    suspend fun daftarProduk(): HasilServer<List<ProdukKasir>> = repositori.daftarProduk().peta { respons ->
        respons.produk.map {
            ProdukKasir(
                it.kode,
                it.nama,
                it.varian,
                it.kategori,
                it.satuan,
                it.hargaRp,
                it.moq,
                it.kelipatan,
                it.wajibCatatan,
                it.perluDikerjakan
            )
        }
    }

    /** Sesi yang sedang dibuka pengguna ini di server, atau `null`. */
    suspend fun sesiAktif(): HasilServer<SesiServer?> = repositori.sesiAktif().peta { it.sesi?.keSesiServer() }

    suspend fun buka(saldoAwalRp: Long, kunci: String): HasilServer<SesiServer> =
        repositori.bukaKasir(PermintaanBukaKasir(kunci, saldoAwalRp)).peta { it.sesi.keSesiServer() }

    suspend fun catatTransaksi(sesiId: String, kiriman: KirimanTransaksi, kunci: String): HasilServer<TransaksiLokal> {
        val permintaan =
            PermintaanTransaksiKasir(
                kunciIdempotensi = kunci,
                sesiId = sesiId,
                pelangganId = kiriman.pelanggan?.id,
                baris = kiriman.keranjang.baris.map {
                    BarisPermintaanKasir(it.produk.kode, it.jumlah, it.catatan, it.produk.hargaRp)
                },
                metode = kiriman.metode.name,
                diterimaRp = if (kiriman.metode == MetodeBayar.TUNAI) kiriman.diterimaRp else null
            )
        return repositori.buatTransaksi(permintaan).peta { it.transaksi.keLokal(kiriman.keranjang, kunci) }
    }

    suspend fun tutup(sesiId: String, penutupan: PenutupanLokal, kunci: String): HasilServer<PenutupanLokal> {
        val permintaan =
            PermintaanTutupKasir(
                kunciIdempotensi = kunci,
                rincianPecahan = penutupan.rincian.toSortedMap(compareByDescending { it })
                    .filterValues { it > 0 }
                    .map { (pecahan, jumlah) -> RincianPecahan(pecahan, jumlah) },
                uangFisikRp = penutupan.uangFisikRp,
                alasanSelisih = penutupan.alasanSelisih
            )
        return repositori.tutupKasir(sesiId, permintaan).peta { respons ->
            val tutup = checkNotNull(respons.sesi.penutupan) { "Server tidak mengirim data penutupan" }
            penutupan.copy(
                uangFisikRp = tutup.uangFisikRp,
                seharusnyaRp = tutup.uangFisikRp - tutup.selisihRp,
                alasanSelisih = tutup.alasanSelisih,
                ditutupPada = waktu(tutup.ditutupPada)
            )
        }
    }

    private fun <A, B> HasilData<A>.peta(ubah: (A) -> B): HasilServer<B> = when (this) {
        is HasilData.Berhasil -> HasilServer.Berhasil(ubah(data))
        is HasilData.Galat -> HasilServer.Gagal(kode, pesan)
    }

    private fun SesiKasir.keSesiServer(): SesiServer = SesiServer(
        sesi = SesiLokal(id = id, saldoAwalRp = saldoAwalRp, dibukaPada = waktu(dibukaPada)),
        ringkasan = RingkasanSesi(
            jumlahTransaksi = ringkasan.jumlahTransaksi,
            tunaiMasukRp = ringkasan.tunaiMasukRp,
            nonTunaiMenungguRp = ringkasan.nonTunaiMenungguRp,
            jumlahVoid = ringkasan.jumlahVoid,
            tunaiDikembalikanRp = ringkasan.tunaiDikembalikanRp,
            voidMenunggu = ringkasan.voidMenunggu
        ),
        seharusnyaDiLaciRp = ringkasan.seharusnyaDiLaciRp
    )

    /**
     * Transaksi resmi dari server. Keranjang dibangun ulang dari salinan harga server, sehingga struk selalu
     * mencetak harga yang tercatat, bukan harga di HP.
     */
    private fun TransaksiKasir.keLokal(asal: Keranjang, kunci: String): TransaksiLokal {
        val keranjang =
            Keranjang(
                baris.map { b ->
                    val produkAsal = asal.baris.firstOrNull { it.produk.kode == b.kodeProduk }?.produk
                    val produk =
                        ProdukKasir(
                            kode = b.kodeProduk,
                            nama = b.nama,
                            varian = b.varian,
                            kategori = produkAsal?.kategori ?: "",
                            satuan = b.satuan,
                            hargaRp = b.hargaSatuanRp,
                            moq = produkAsal?.moq ?: 1,
                            kelipatan = produkAsal?.kelipatan,
                            wajibCatatan = produkAsal?.wajibCatatan ?: false,
                            // Server yang menentukan antrean; tanda di baris pertama cukup untuk layar selesai.
                            perluDikerjakan = perluDikerjakan
                        )
                    BarisKeranjang(produk, b.jumlah, b.catatan)
                }
            )
        return TransaksiLokal(
            nomor = nomor,
            kunciIdempotensi = kunci,
            sesiId = sesiId,
            keranjang = keranjang,
            metode = MetodeBayar.valueOf(metode),
            diterimaRp = diterimaRp,
            kembalianRp = kembalianRp,
            dibuatPada = waktu(dibuatPada),
            pelanggan = pelanggan?.let { PelangganKasir(it.id, it.nama, it.whatsapp) },
            nomorAmbil = nomorAmbil
        )
    }

    private fun waktu(iso: String): Long = OffsetDateTime.parse(iso).toInstant().toEpochMilli()
}
