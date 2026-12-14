import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense, type ReactNode } from "react";
import { konfigurasiDariEnv } from "@/contoh/penyedia";
import { ChipWarna, Kartu } from "@/komponen/Kartu";
import { KerangkaMemuat, LayarGalat, LayarKosong } from "@/komponen/KeadaanLayar";
import { ribuan, teksRupiah } from "@/komponen/format-rupiah";
import { tanggalPanjang, waktuSingkat } from "@/komponen/format-waktu";
import { Tabel, type KolomTabel } from "@/komponen/Tabel";
import type { KelompokWarnaStatus } from "@/komponen/status-pesanan";
import type { LaporanHarianKasir, SesiLaporan } from "@/kontrak/kasir-laporan/kontrak";
import { JagaAkses } from "../_umum/JagaAkses";
import { KepalaHalaman } from "../_umum/KepalaHalaman";
import { wajibPelaku } from "../_umum/pelaku";
import { repositoriLaporanKasir } from "./_data/repositori-laporan-kasir";
import gaya from "../_umum/layar.module.css";
import gayaLaporan from "./laporan.module.css";

export const metadata: Metadata = { title: "Laporan · Sistem DAD" };

type PropsHalaman = { searchParams: Promise<Record<string, string | string[] | undefined>> };

const judulKolom = (judul: string[]): KolomTabel[] => judul.map((j) => ({ kunci: j, judul: j }));
const KOLOM_SESI = judulKolom(["Sesi", "Kasir", "Status", "Penjualan bersih", "Void", "Seharusnya di laci", "Uang fisik", "Selisih"]);
const KOLOM_PRODUK = judulKolom(["Produk", "Jumlah", "Nilai penjualan"]);
const KOLOM_NON_TUNAI = judulKolom(["Pesanan", "Sesi", "Metode", "Nominal", "Dicatat"]);

const LABEL_METODE = { TUNAI: "Tunai", QRIS: "QRIS", TRANSFER: "Transfer bank" } as const;

const STATUS_SESI: Record<SesiLaporan["status"], { label: string; warna: KelompokWarnaStatus }> = {
  DIBUKA: { label: "Masih dibuka", warna: "dikerjakan" },
  DITUTUP: { label: "Belum diverifikasi", warna: "menunggu" },
  TERVERIFIKASI: { label: "Terverifikasi", warna: "selesai" },
};

/** Selisih bertanda: `-Rp 2.000` (uang kurang), `+Rp 1.000` (lebih), `Rp 0`. */
function teksSelisih(nilai: number): string {
  if (nilai === 0) return "Rp 0";
  return `${nilai < 0 ? "-" : "+"}Rp ${ribuan(Math.abs(nilai))}`;
}

function bacaTanggal(nilai: string | string[] | undefined, bawaan: string): string {
  return typeof nilai === "string" && /^\d{4}-\d{2}-\d{2}$/.test(nilai) ? nilai : bawaan;
}

function RingkasanHari({ l }: { l: LaporanHarianKasir }): ReactNode {
  const r = l.ringkasan;
  return (
    <div className={gayaLaporan.ringkasanAngka}>
      <Kartu>
        <span className={gaya.samar}>Penjualan bersih</span>
        <span className={gayaLaporan.angkaBesar}>{teksRupiah(r.penjualanBersihRp)}</span>
        <span className={gayaLaporan.baris2}>
          {r.jumlahTransaksi - r.jumlahVoid} transaksi dari {r.jumlahSesi} sesi
        </span>
      </Kartu>
      {r.perMetode.map((m) => (
        <Kartu key={m.metode}>
          <span className={gaya.samar}>{LABEL_METODE[m.metode]}</span>
          <span className={gayaLaporan.angkaBesar}>{teksRupiah(m.totalRp)}</span>
          <span className={gayaLaporan.baris2}>{m.jumlahTransaksi} transaksi</span>
        </Kartu>
      ))}
      <Kartu>
        <span className={gaya.samar}>Selisih tutup kasir</span>
        <span className={`${gayaLaporan.angkaBesar} ${r.selisihRp < 0 ? gayaLaporan.kurang : ""}`}>{teksSelisih(r.selisihRp)}</span>
        <span className={gayaLaporan.baris2}>
          {r.sesiBelumDitutup > 0 ? `${String(r.sesiBelumDitutup)} sesi belum ditutup` : "Semua sesi sudah ditutup"}
          {r.sesiBelumDiverifikasi > 0 ? `; ${String(r.sesiBelumDiverifikasi)} belum diverifikasi` : ""}
        </span>
      </Kartu>
      <Kartu>
        <span className={gaya.samar}>Void disetujui</span>
        <span className={gayaLaporan.angkaBesar}>{r.jumlahVoid}</span>
        <span className={gayaLaporan.baris2}>
          {teksRupiah(r.voidRp)} dibatalkan{r.voidMenunggu > 0 ? `; ${String(r.voidMenunggu)} menunggu keputusan` : ""}
        </span>
      </Kartu>
      <Kartu>
        <span className={gaya.samar}>Non-tunai belum terverifikasi</span>
        <span className={gayaLaporan.angkaBesar}>{teksRupiah(r.nonTunaiMenungguRp)}</span>
        <span className={gayaLaporan.baris2}>{l.nonTunaiMenunggu.length} pembayaran menunggu mutasi</span>
      </Kartu>
    </div>
  );
}

function TabelSesi({ l }: { l: LaporanHarianKasir }): ReactNode {
  return (
    <Tabel
      keterangan={`Sesi kasir ${l.tanggal}`}
      kolom={KOLOM_SESI}
      keadaan={l.sesi.length === 0 ? "kosong" : "normal"}
      kosong={{ judul: "Tidak ada sesi kasir pada tanggal ini", penjelasan: "Pilih tanggal lain untuk melihat laporannya." }}
    >
      {l.sesi.map((s) => (
        <tr key={s.id}>
          <td>
            <span className={gayaLaporan.utuh}>{s.nomor}</span>
            <span className={gayaLaporan.baris2}>Dibuka {waktuSingkat(s.dibukaPada)}</span>
          </td>
          <td>{s.kasir.nama}</td>
          <td>
            <ChipWarna warna={STATUS_SESI[s.status].warna} label={STATUS_SESI[s.status].label} />
            {s.diverifikasiOleh !== null ? <span className={gaya.samar}> oleh {s.diverifikasiOleh.nama}</span> : null}
          </td>
          <td className={gaya.jumlah}>
            <span className={gayaLaporan.utuh}>{teksRupiah(s.penjualanBersihRp)}</span>
            <span className={gayaLaporan.baris2}>{s.jumlahTransaksi} transaksi</span>
          </td>
          <td className={gaya.jumlah}>
            {s.jumlahVoid > 0 ? (
              <>
                <span className={gayaLaporan.utuh}>{teksRupiah(s.voidRp)}</span>
                <span className={gayaLaporan.baris2}>{s.jumlahVoid} disetujui</span>
              </>
            ) : (
              "—"
            )}
            {s.voidMenunggu > 0 ? <span className={gayaLaporan.baris2}>{s.voidMenunggu} menunggu</span> : null}
          </td>
          <td className={`${gaya.jumlah} ${gayaLaporan.utuh}`}>{teksRupiah(s.seharusnyaDiLaciRp)}</td>
          <td className={s.uangFisikRp === null ? gaya.samar : `${gaya.jumlah} ${gayaLaporan.utuh}`}>
            {s.uangFisikRp === null ? "Belum ditutup" : teksRupiah(s.uangFisikRp)}
          </td>
          <td className={s.selisihRp !== null && s.selisihRp < 0 ? gayaLaporan.kurang : gaya.jumlah}>
            <span className={gayaLaporan.utuh}>{s.selisihRp === null ? "—" : teksSelisih(s.selisihRp)}</span>
            {s.alasanSelisih !== null ? <span className={`${gayaLaporan.baris2} ${gayaLaporan.alasan}`}>{s.alasanSelisih}</span> : null}
          </td>
        </tr>
      ))}
    </Tabel>
  );
}

async function IsiLaporan({ searchParams }: PropsHalaman): Promise<ReactNode> {
  const [parameter, pelaku] = await Promise.all([searchParams, wajibPelaku()]);
  // Hari ini dihitung saat diminta, bukan saat dibangun.
  await connection();
  const repo = repositoriLaporanKasir();
  const tanggal = bacaTanggal(parameter.tanggal, repo.tanggalBawaan());
  const hasil = await repo.laporan(pelaku, tanggal);
  if (!hasil.ok) {
    if (hasil.galat.kode === "AKSES_DITOLAK") {
      return <LayarKosong ikon="laporan" judul="Laporan harian kasir khusus Owner dan Manager" penjelasan={hasil.galat.pesan} />;
    }
    return <LayarGalat judul="Laporan tidak bisa dibuka" penjelasan={hasil.galat.pesan} />;
  }
  const l = hasil.data;
  return (
    <>
      <KepalaHalaman
        judul="Laporan harian kasir"
        keterangan={`Penjualan, metode bayar, void, dan selisih tutup kasir untuk sesi yang dibuka ${tanggalPanjang(l.tanggal)} (WIB)`}
        aksi={
          <a className={gayaLaporan.tautanTombol} href={`/laporan/kasir/csv?tanggal=${l.tanggal}`} download={`laporan-kasir-${l.tanggal}.csv`}>
            Unduh spreadsheet (CSV)
          </a>
        }
      />
      {konfigurasiDariEnv().sumber === "contoh" ? (
        <p className={gaya.pesanInfo} role="note">
          DATA CONTOH. Angka di bawah untuk tinjauan tampilan, bukan penjualan sungguhan.
        </p>
      ) : null}
      <form className={gayaLaporan.saringTanggal} method="get" action="/laporan">
        <label>
          Tanggal <input type="date" name="tanggal" defaultValue={l.tanggal} className={gayaLaporan.isianTanggal} />
        </label>
        <button type="submit" className={gayaLaporan.tautanTombol}>
          Tampilkan
        </button>
      </form>
      <RingkasanHari l={l} />
      <section className={gayaLaporan.bagian} aria-labelledby="judul-sesi">
        <h2 id="judul-sesi">Per sesi kasir</h2>
        <TabelSesi l={l} />
      </section>
      <section className={gayaLaporan.bagian} aria-labelledby="judul-produk">
        <h2 id="judul-produk">Produk terlaris</h2>
        <Tabel
          keterangan="Produk terlaris menurut nilai penjualan"
          kolom={KOLOM_PRODUK}
          keadaan={l.produkTerlaris.length === 0 ? "kosong" : "normal"}
          kosong={{ judul: "Belum ada produk terjual", penjelasan: "Transaksi yang dibatalkan tidak dihitung." }}
        >
          {l.produkTerlaris.map((p) => (
            <tr key={p.kodeVarian}>
              <td>
                {p.namaProduk}
                <span className={gaya.samar}> · {p.namaVarian}</span>
              </td>
              <td className={`${gaya.jumlah} ${gayaLaporan.utuh}`}>
                {ribuan(p.jumlah)} {p.satuan}
              </td>
              <td className={`${gaya.jumlah} ${gayaLaporan.utuh}`}>{teksRupiah(p.totalRp)}</td>
            </tr>
          ))}
        </Tabel>
      </section>
      <section className={gayaLaporan.bagian} aria-labelledby="judul-non-tunai">
        <h2 id="judul-non-tunai">Non-tunai belum terverifikasi</h2>
        <p className={gaya.samar}>Cocokkan dengan mutasi rekening dan laporan QRIS. Barang ditahan sampai pembayaran terverifikasi.</p>
        <Tabel
          keterangan="Pembayaran QRIS dan transfer yang belum dicocokkan"
          kolom={KOLOM_NON_TUNAI}
          keadaan={l.nonTunaiMenunggu.length === 0 ? "kosong" : "normal"}
          kosong={{ judul: "Semua pembayaran non-tunai sudah terverifikasi" }}
        >
          {l.nonTunaiMenunggu.map((p) => (
            <tr key={p.pembayaranId}>
              <td>{p.nomorPesanan}</td>
              <td>{p.nomorSesi}</td>
              <td>{LABEL_METODE[p.metode]}</td>
              <td className={`${gaya.jumlah} ${gayaLaporan.utuh}`}>{teksRupiah(p.nominalRp)}</td>
              <td>
                {waktuSingkat(p.dicatatPada)}
                <span className={gaya.samar}> · {p.dicatatOleh.nama}</span>
              </td>
            </tr>
          ))}
        </Tabel>
      </section>
    </>
  );
}

/** Laporan harian kasir untuk Owner dan Manager (TASK-119; keputusan N44). Tanggal ada di URL agar tombol kembali memulihkannya. */
export default function HalamanLaporan(props: PropsHalaman): ReactNode {
  return (
    <Suspense fallback={<KerangkaMemuat baris={8} label="Memuat laporan" />}>
      <JagaAkses kode="laporan">
        <IsiLaporan {...props} />
      </JagaAkses>
    </Suspense>
  );
}
