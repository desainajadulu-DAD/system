package id.desainajadulu.core.data.asisten

import id.desainajadulu.core.data.HasilData
import id.desainajadulu.core.data.contoh.PembacaContoh
import id.desainajadulu.core.data.kasir.IndikatorKasir
import id.desainajadulu.core.data.kasir.ResponsIndikatorKasir
import id.desainajadulu.core.data.kasir.ResponsSesiKasir
import id.desainajadulu.core.data.kasir.SesiKasir
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.flow
import kotlinx.serialization.json.Json
import kotlinx.serialization.json.JsonPrimitive

/**
 * Asisten tiruan untuk tahap frontend: tidak memanggil model. Jawaban OpenUI Lang disusun dari data contoh
 * kontrak kasir (bukan angka karangan), lalu dialirkan sepotong-sepotong seperti jawaban model.
 * Komponen yang dipakai sama dengan pustaka Android (`fitur/asisten/pustaka`).
 */
class FakeAsistenRepository(private val pembaca: PembacaContoh = PembacaContoh(), private val jedaMs: Long = JEDA_MS) :
    AsistenRepository {
    override fun alirkan(riwayat: List<PesanAsisten>): Flow<PotonganAsisten> = flow {
        val tanya = riwayat.lastOrNull()?.isi.orEmpty().lowercase()
        val program = when {
            "internet" in tanya || "harga" in tanya || "web" in tanya -> programTanpaServer()
            "cari" in tanya -> programCari()
            "pesanan" in tanya || "ambil" in tanya -> {
                emit(PotonganAsisten.Status("Menghitung pesanan…"))
                delay(jedaMs * JEDA_ALAT)
                indikator()?.let(::programPesanan)
            }
            else -> {
                emit(PotonganAsisten.Status("Mengambil data kasir…"))
                delay(jedaMs * JEDA_ALAT)
                sesi()?.let(::programKasir)
            }
        }
        if (program == null) {
            emit(PotonganAsisten.Galat("Data contoh tidak bisa dibaca."))
            return@flow
        }
        program.chunked(PANJANG_POTONGAN).forEach {
            delay(jedaMs)
            emit(PotonganAsisten.Teks(it))
        }
    }

    private fun sesi(): SesiKasir? =
        (pembaca.jawab("kasir", "tutupKasir", null, ResponsSesiKasir.serializer()) as? HasilData.Berhasil)?.data?.sesi

    private fun indikator(): IndikatorKasir? =
        (pembaca.jawab("kasir", "indikatorKasir", null, ResponsIndikatorKasir.serializer()) as? HasilData.Berhasil)
            ?.data
            ?.indikator

    companion object {
        private const val JEDA_MS = 25L
        private const val JEDA_ALAT = 8
        private const val PANJANG_POTONGAN = 48
        private const val LABEL_CONTOH = "Data contoh, belum data asli."

        /** Teks aman untuk OpenUI Lang (tanda kutip dan garis miring terbalik di-escape seperti JSON). */
        internal fun lang(teks: String): String = Json.encodeToString(JsonPrimitive.serializer(), JsonPrimitive(teks))

        internal fun rupiah(nilai: Long): String {
            val angka = nilai.toString().removePrefix("-").reversed().chunked(3).joinToString(".").reversed()
            return (if (nilai < 0) "-Rp " else "Rp ") + angka
        }

        internal fun programKasir(sesi: SesiKasir): String {
            val r = sesi.ringkasan
            val p = sesi.penutupan
            val selisih = p?.selisihRp ?: 0L
            val nadaSelisih = if (selisih == 0L) "good" else "warning"
            val alasan = lang(p?.alasanSelisih ?: "Belum ditutup")
            val penutup = lang("Ditutup " + (p?.ditutupOleh?.nama ?: "-"))
            val baris = p?.rincianPecahan.orEmpty().joinToString(", ") {
                "[${lang(
                    rupiah(it.pecahanRp)
                )}, ${lang(it.jumlah.toString())}, ${lang(rupiah(it.pecahanRp * it.jumlah))}]"
            }
            return """
                root = Screen([info, angka, grafik, kartu, lanjut], ${lang("Kasir " + sesi.nomor)})
                info = Callout(${lang(LABEL_CONTOH)}, "warning")
                angka = MetricRow([m1, m2, m3, m4])
                m1 = Metric("Saldo awal", ${lang(rupiah(sesi.saldoAwalRp))})
                m2 = Metric("Tunai masuk", ${lang(rupiah(r.tunaiMasukRp))}, null, "good")
                m3 = Metric("Seharusnya di laci", ${lang(rupiah(r.seharusnyaDiLaciRp))})
                m4 = Metric("Selisih", ${lang(rupiah(selisih))}, $alasan, "$nadaSelisih")
                grafik = BarChart(["Tunai", "Non-tunai menunggu"], [Series("Masuk", [${r.tunaiMasukRp}, ${r.nonTunaiMenungguRp}])], "rupiah")
                kartu = Card("Hitungan uang fisik", [tabel], $penutup)
                tabel = Table(["Pecahan", "Lembar", "Jumlah"], [$baris])
                lanjut = Buttons([b1, b2])
                b1 = Button("Pesanan siap diambil")
                b2 = Button("Cari pesanan")
            """.trimIndent()
        }

        internal fun programPesanan(indikator: IndikatorKasir): String {
            val baris = indikator.pesananSiap.joinToString(", ") {
                "[${lang(it.nomor)}, ${lang(it.pelanggan)}, ${lang(it.ringkasan)}]"
            }
            return """
                root = Screen([info, angka, tabel, lanjut], "Pesanan hari ini")
                info = Callout(${lang(LABEL_CONTOH)}, "warning")
                angka = MetricRow([m1, m2])
                m1 = Metric("Siap diambil", ${lang(indikator.siapDiambil.toString())}, null, "good")
                m2 = Metric("Jatuh tempo hari ini", ${lang(indikator.jatuhTempoHariIni.toString())}, null, "warning")
                tabel = Table(["Nomor", "Pelanggan", "Isi"], [$baris])
                lanjut = Buttons([b1])
                b1 = Button("Ringkasan kasir hari ini")
            """.trimIndent()
        }

        internal fun programCari(): String = """
            ${'$'}kata = ""
            root = Screen([kartu], "Cari pesanan")
            kartu = Card("Saring pesanan", [form], "Isi nama pelanggan atau nomor pesanan")
            form = Form("cari", [kolom, kirim])
            kolom = TextField("kata", "Nama atau nomor", {required: true}, ${'$'}kata)
            kirim = Button("Cari", @ToAssistant("Tampilkan pesanan siap diambil"), "primary")
        """.trimIndent()

        internal fun programTanpaServer(): String = """
            root = Screen([info, lanjut], "Pencarian internet")
            info = Callout("Pencarian internet hanya bisa saat aplikasi tersambung ke server DAD.", "warning")
            lanjut = Buttons([b1])
            b1 = Button("Ringkasan kasir hari ini")
        """.trimIndent()
    }
}
