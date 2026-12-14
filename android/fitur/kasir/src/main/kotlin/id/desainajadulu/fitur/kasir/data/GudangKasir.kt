package id.desainajadulu.fitur.kasir.data

import id.desainajadulu.fitur.kasir.model.BarisKeranjang
import id.desainajadulu.fitur.kasir.model.DrafKasir
import id.desainajadulu.fitur.kasir.model.Keranjang
import id.desainajadulu.fitur.kasir.model.LangkahKasir
import id.desainajadulu.fitur.kasir.model.MetodeBayar
import id.desainajadulu.fitur.kasir.model.MuatanKasir
import id.desainajadulu.fitur.kasir.model.PenutupanLokal
import id.desainajadulu.fitur.kasir.model.ProdukKasir
import id.desainajadulu.fitur.kasir.model.SesiLokal
import id.desainajadulu.fitur.kasir.model.TransaksiLokal

/**
 * Penyimpanan kasir di HP: sesi, transaksi (antrean kirim), dan draf transaksi yang belum selesai.
 * ViewModel hanya mengenal antarmuka ini, sehingga tes memakai [GudangKasirMemori] tanpa Room.
 */
interface GudangKasir {
    /** Sesi dibuka terakhir (dibuka atau sudah ditutup), draf, dan transaksi sesi itu. */
    suspend fun muat(): MuatanKasir

    suspend fun bukaSesi(sesi: SesiLokal)

    /** `null` menghapus draf (transaksi selesai atau ditinggalkan). */
    suspend fun simpanDraf(draf: DrafKasir?)

    /** Mencatat transaksi dan menghapus draf dalam satu langkah. */
    suspend fun catatTransaksi(transaksi: TransaksiLokal)

    /** `false` bila sesi tidak ada atau sudah ditutup sebelumnya. */
    suspend fun tutupSesi(sesiId: String, penutupan: PenutupanLokal): Boolean
}

/** Penyimpanan Room yang dipakai aplikasi. */
class GudangKasirRoom(private val dao: DaoKasir) : GudangKasir {
    override suspend fun muat(): MuatanKasir {
        val sesi = dao.sesiTerakhir()?.keModel()
        val transaksi = sesi?.let { muatTransaksi(it.id) }.orEmpty()
        val drafTransaksi = dao.drafTransaksi()
        val draf =
            drafTransaksi?.let { d ->
                DrafKasir(
                    langkah = enumAtau(d.langkah, LangkahKasir.BELANJA),
                    keranjang = Keranjang(dao.drafBaris().map { it.keBaris() }),
                    metode = enumAtau(d.metode, MetodeBayar.TUNAI),
                    diterimaRp = d.diterimaRp
                )
            }
        return MuatanKasir(sesi = sesi, draf = draf, transaksi = transaksi)
    }

    override suspend fun bukaSesi(sesi: SesiLokal) {
        dao.tambahSesi(EntitasSesiKasir(id = sesi.id, saldoAwalRp = sesi.saldoAwalRp, dibukaPada = sesi.dibukaPada))
    }

    override suspend fun simpanDraf(draf: DrafKasir?) {
        if (draf == null) {
            dao.gantiDraf(null, emptyList())
            return
        }
        val baris =
            draf.keranjang.baris.mapIndexed { urutan, b ->
                val p = b.produk
                EntitasDrafBaris(
                    p.kode,
                    urutan,
                    p.nama,
                    p.varian,
                    p.kategori,
                    p.satuan,
                    p.hargaRp,
                    p.moq,
                    b.jumlah,
                    b.catatan,
                    p.wajibCatatan
                )
            }
        dao.gantiDraf(
            EntitasDrafTransaksi(langkah = draf.langkah.name, metode = draf.metode.name, diterimaRp = draf.diterimaRp),
            baris
        )
    }

    override suspend fun catatTransaksi(transaksi: TransaksiLokal) {
        val baris =
            transaksi.keranjang.baris.mapIndexed { urutan, b ->
                val p = b.produk
                EntitasBarisTransaksi(
                    kunciTransaksi = transaksi.kunciIdempotensi,
                    urutan = urutan,
                    kodeProduk = p.kode,
                    nama = p.nama,
                    varian = p.varian,
                    kategori = p.kategori,
                    satuan = p.satuan,
                    hargaSatuanRp = p.hargaRp,
                    moq = p.moq,
                    jumlah = b.jumlah,
                    catatan = b.catatan
                )
            }
        val entitas =
            EntitasTransaksiKasir(
                nomor = transaksi.nomor,
                kunciIdempotensi = transaksi.kunciIdempotensi,
                sesiId = transaksi.sesiId,
                metode = transaksi.metode.name,
                totalRp = transaksi.totalRp,
                diterimaRp = transaksi.diterimaRp,
                kembalianRp = transaksi.kembalianRp,
                dibuatPada = transaksi.dibuatPada
            )
        dao.catatTransaksiDanBersihkanDraf(entitas, baris)
    }

    override suspend fun tutupSesi(sesiId: String, penutupan: PenutupanLokal): Boolean = dao.tutupSesi(
        sesiId = sesiId,
        ditutupPada = penutupan.ditutupPada,
        uangFisikRp = penutupan.uangFisikRp,
        seharusnyaRp = penutupan.seharusnyaRp,
        alasanSelisih = penutupan.alasanSelisih,
        rincianPecahan = penutupan.rincian.entries.joinToString(",") { "${it.key}:${it.value}" }
    ) == 1

    private suspend fun muatTransaksi(sesiId: String): List<TransaksiLokal> {
        val kepala = dao.transaksiSesi(sesiId)
        val barisPerKunci = dao.barisTransaksi(kepala.map { it.kunciIdempotensi }).groupBy { it.kunciTransaksi }
        return kepala.map { t ->
            TransaksiLokal(
                nomor = t.nomor,
                kunciIdempotensi = t.kunciIdempotensi,
                sesiId = t.sesiId,
                keranjang = Keranjang(barisPerKunci[t.kunciIdempotensi].orEmpty().map { it.keBaris() }),
                metode = enumAtau(t.metode, MetodeBayar.TUNAI),
                diterimaRp = t.diterimaRp,
                kembalianRp = t.kembalianRp,
                dibuatPada = t.dibuatPada
            )
        }
    }
}

private fun EntitasSesiKasir.keModel(): SesiLokal {
    val ditutup = ditutupPada
    val penutupan =
        if (ditutup == null) {
            null
        } else {
            PenutupanLokal(
                rincian = uraiRincian(rincianPecahan.orEmpty()),
                uangFisikRp = uangFisikRp ?: 0,
                seharusnyaRp = seharusnyaRp ?: 0,
                alasanSelisih = alasanSelisih,
                ditutupPada = ditutup
            )
        }
    return SesiLokal(id = id, saldoAwalRp = saldoAwalRp, dibukaPada = dibukaPada, penutupan = penutupan)
}

private fun uraiRincian(teks: String): Map<Long, Int> = teks.split(",").filter { it.isNotBlank() }.associate {
    val (pecahan, jumlah) = it.split(":")
    pecahan.toLong() to jumlah.toInt()
}

private fun EntitasDrafBaris.keBaris() = BarisKeranjang(
    ProdukKasir(kodeProduk, nama, varian, kategori, satuan, hargaRp, moq, wajibCatatan = wajibCatatan),
    jumlah,
    catatan
)

private fun EntitasBarisTransaksi.keBaris() =
    BarisKeranjang(ProdukKasir(kodeProduk, nama, varian, kategori, satuan, hargaSatuanRp, moq), jumlah, catatan)

private inline fun <reified T : Enum<T>> enumAtau(nama: String, bawaan: T): T =
    enumValues<T>().firstOrNull { it.name == nama } ?: bawaan

/** Penyimpanan di memori untuk tes dan pratinjau; perilakunya sama dengan [GudangKasirRoom]. */
class GudangKasirMemori(awal: MuatanKasir = MuatanKasir(null, null, emptyList())) : GudangKasir {
    var sesi: SesiLokal? = awal.sesi
        private set
    var draf: DrafKasir? = awal.draf
        private set
    val transaksi: MutableList<TransaksiLokal> = awal.transaksi.toMutableList()

    override suspend fun muat() = MuatanKasir(sesi, draf, transaksi.filter { it.sesiId == sesi?.id })

    override suspend fun bukaSesi(sesi: SesiLokal) {
        this.sesi = sesi
    }

    override suspend fun simpanDraf(draf: DrafKasir?) {
        this.draf = draf
    }

    override suspend fun catatTransaksi(transaksi: TransaksiLokal) {
        this.transaksi += transaksi
        draf = null
    }

    override suspend fun tutupSesi(sesiId: String, penutupan: PenutupanLokal): Boolean {
        val sekarang = sesi?.takeIf { it.id == sesiId && it.dibuka } ?: return false
        sesi = sekarang.copy(penutupan = penutupan)
        return true
    }
}
