import { connection } from "next/server";
import { Suspense, type ReactNode } from "react";
import { Kartu } from "@/komponen/Kartu";
import { KerangkaMemuat, LayarGalat } from "@/komponen/KeadaanLayar";
import { teksRupiah } from "@/komponen/format-rupiah";
import { tanggalPanjang, waktuSingkat } from "@/komponen/format-waktu";
import { Tabel, type KolomTabel } from "@/komponen/Tabel";
import type { LaporanKasirHarian } from "@/kontrak/laporan-kasir/kontrak";
import { tanggalWib } from "@/umum/waktu";
import { JagaAkses } from "../_umum/JagaAkses";
import { KepalaHalaman } from "../_umum/KepalaHalaman";
import { wajibPelaku } from "../_umum/pelaku";
import { LABEL_METODE, LABEL_STATUS_SESI, porsiMetode, teksSelisih, teksVoid } from "./_data/label-laporan-kasir";
import { repositoriLaporanKasir, TANGGAL_CONTOH } from "./_data/repositori-laporan-kasir";
import gaya from "../_umum/layar.module.css";
import gayaKelola from "../_umum/kelola.module.css";
import gayaLaporan from "./laporan-kasir.module.css";

type PropsHalaman = { searchParams: Promise<Record<string, string | string[] | undefined>> };

const kolom = (judul: string[]): KolomTabel[] => judul.map((j) => ({ kunci: j, judul: j }));
const KOLOM_SESI = kolom(["Sesi", "Status", "Transaksi", "Penjualan bersih", "Void", "Tutup kasir"]);
const KOLOM_PRODUK = kolom(["Produk", "Varian", "Jumlah", "Nilai penjualan"]);
const KOLOM_NON_TUNAI = kolom(["Pesanan", "Sesi", "Metode", "Nominal", "Dicatat oleh", "Waktu"]);

export function generateMetadata(): { title: string } {
  return { title: "Laporan harian kasir · Sistem DAD" };
}

/** Tanggal dari URL bila sah; selain itu hari ini menurut WIB. */
function bacaTanggal(nilai: string | string[] | undefined): string {
  return typeof nilai === "string" && /^\d{4}-\d{2}-\d{2}$/.test(nilai) ? nilai : tanggalWib(new Date());
}

function KartuAngka({ label, nilai, keterangan, kurang = false }: { label: string; nilai: string; keterangan?: string; kurang?: boolean }): ReactNode {
  return (
    <Kartu>
      <span className={gaya.samar}>{label}</span>
      <span className={`${gayaLaporan.angkaBesar} ${kurang ? gayaLaporan.kurang : ""}`}>{nilai}</span>
      {keterangan !== undefined ? <span className={gayaLaporan.keterangan}>{keterangan}</span> : null}
    </Kartu>
  );
}

function Ringkasan({ l }: { l: LaporanKasirHarian }): ReactNode {
  const t = l.total;
  const [tunai, qris, transfer] = t.perMetode;
  return (
    <div className={gayaLaporan.ringkasanAngka}>
      <KartuAngka label="Penjualan bersih" nilai={teksRupiah(t.penjualanBersihRp)} keterangan={`${String(t.jumlahTransaksi)} transaksi dari ${String(t.jumlahSesi)} sesi`} />
      <KartuAngka label="Tunai" nilai={teksRupiah(tunai.totalRp)} keterangan={`${String(tunai.jumlahTransaksi)} transaksi`} />
      <KartuAngka label="QRIS" nilai={teksRupiah(qris.totalRp)} keterangan={`${String(qris.jumlahTransaksi)} transaksi`} />
      <KartuAngka label="Transfer bank" nilai={teksRupiah(transfer.totalRp)} keterangan={`${String(transfer.jumlahTransaksi)} transaksi`} />
      <KartuAngka
        label={t.selisihRp === 0 ? "Selisih kas" : t.selisihRp < 0 ? "Selisih kas: kurang" : "Selisih kas: lebih"}
        nilai={teksRupiah(Math.abs(t.selisihRp))}
        kurang={t.selisihRp < 0}
        keterangan={t.sesiBelumDitutup > 0 ? `${String(t.sesiBelumDitutup)} sesi belum ditutup` : "Semua sesi sudah ditutup"}
      />
      <KartuAngka
        label="Void disetujui"
        nilai={String(t.jumlahDibatalkan)}
        keterangan={`Tunai dikembalikan ${teksRupiah(t.tunaiDikembalikanRp)}`}
      />
      <KartuAngka
        label="Non-tunai menunggu verifikasi"
        nilai={teksRupiah(t.nonTunaiMenungguRp)}
        keterangan={`${String(l.nonTunaiMenunggu.length)} pembayaran, belum dicocokkan dengan mutasi`}
      />
    </div>
  );
}

function KomposisiMetode({ l }: { l: LaporanKasirHarian }): ReactNode {
  const porsi = porsiMetode(l.total.perMetode);
  if (l.total.penjualanBersihRp === 0) return null;
  return (
    <section className={gayaLaporan.bagian} aria-labelledby="judul-komposisi">
      <h2 id="judul-komposisi" className={gayaKelola.judulBagian}>
        Komposisi metode bayar
      </h2>
      <Kartu>
        <div className={gayaLaporan.bilahKomposisi} aria-hidden="true">
          {porsi.map((p) => (
            <span key={p.metode} className={gayaLaporan[`warna${p.metode}`]} style={{ width: `${String(p.persen)}%` }} />
          ))}
        </div>
        <ul className={gayaLaporan.legenda}>
          {porsi.map((p, i) => (
            <li key={p.metode}>
              <span className={`${gayaLaporan.titik} ${gayaLaporan[`warna${p.metode}`]}`} aria-hidden="true" />
              {LABEL_METODE[p.metode]} {p.persen}% · {teksRupiah(l.total.perMetode[i].totalRp)}
            </li>
          ))}
        </ul>
      </Kartu>
    </section>
  );
}

function TabelSesi({ l }: { l: LaporanKasirHarian }): ReactNode {
  return (
    <section className={gayaLaporan.bagian} aria-labelledby="judul-sesi">
      <h2 id="judul-sesi" className={gayaKelola.judulBagian}>
        Sesi kasir
      </h2>
      <Tabel
        keterangan={`Sesi kasir ${l.tanggal}`}
        kolom={KOLOM_SESI}
        keadaan={l.sesi.length === 0 ? "kosong" : "normal"}
        kosong={{ judul: "Tidak ada sesi kasir pada tanggal ini", penjelasan: "Pilih tanggal lain di atas." }}
      >
        {l.sesi.map((s) => (
          <tr key={s.id}>
            <td>
              <span className={gayaLaporan.tanpaPatah}>{s.nomor}</span>
              <span className={gayaLaporan.keterangan}>
                {s.kasir.nama} · dibuka {waktuSingkat(s.dibukaPada)}
              </span>
            </td>
            <td>
              {LABEL_STATUS_SESI[s.status]}
              {s.diverifikasiOleh !== null ? <span className={gayaLaporan.keterangan}>oleh {s.diverifikasiOleh.nama}</span> : null}
            </td>
            <td className={gaya.jumlah}>
              {s.jumlahTransaksi}
              {s.jumlahDibatalkan > 0 ? <span className={gayaLaporan.keterangan}>{s.jumlahDibatalkan} dibatalkan</span> : null}
            </td>
            <td className={`${gaya.jumlah} ${gayaLaporan.tanpaPatah}`}>{teksRupiah(s.penjualanBersihRp)}</td>
            <td>
              {teksVoid(s.void)}
              {s.void.tunaiDikembalikanRp > 0 ? (
                <span className={gayaLaporan.keterangan}>Tunai kembali {teksRupiah(s.void.tunaiDikembalikanRp)}</span>
              ) : null}
            </td>
            <td>
              {s.penutupan === null ? (
                "Belum ditutup"
              ) : (
                <>
                  <span className={s.penutupan.selisihRp < 0 ? gayaLaporan.kurang : undefined}>{teksSelisih(s.penutupan.selisihRp)}</span>
                  <span className={gayaLaporan.keterangan}>
                    Seharusnya {teksRupiah(s.penutupan.seharusnyaRp)} · fisik {teksRupiah(s.penutupan.uangFisikRp)}
                  </span>
                  {s.penutupan.alasanSelisih !== null ? <span className={gayaLaporan.keterangan}>{s.penutupan.alasanSelisih}</span> : null}
                </>
              )}
            </td>
          </tr>
        ))}
      </Tabel>
    </section>
  );
}

function TabelProduk({ l }: { l: LaporanKasirHarian }): ReactNode {
  return (
    <section className={gayaLaporan.bagian} aria-labelledby="judul-produk">
      <h2 id="judul-produk" className={gayaKelola.judulBagian}>
        Produk terlaris
      </h2>
      <Tabel
        keterangan="Lima produk dengan nilai penjualan tertinggi, tanpa transaksi yang dibatalkan"
        kolom={KOLOM_PRODUK}
        keadaan={l.produkTerlaris.length === 0 ? "kosong" : "normal"}
        kosong={{ judul: "Belum ada barang terjual", penjelasan: "Produk muncul di sini setelah ada transaksi kasir." }}
      >
        {l.produkTerlaris.map((p) => (
          <tr key={`${p.kodeVarian}-${p.namaVarian}`}>
            <td>{p.namaProduk}</td>
            <td>{p.namaVarian}</td>
            <td className={gaya.jumlah}>
              {p.jumlah} {p.satuan}
            </td>
            <td className={gaya.jumlah}>{teksRupiah(p.totalRp)}</td>
          </tr>
        ))}
      </Tabel>
    </section>
  );
}

function TabelNonTunai({ l }: { l: LaporanKasirHarian }): ReactNode {
  return (
    <section className={gayaLaporan.bagian} aria-labelledby="judul-non-tunai">
      <h2 id="judul-non-tunai" className={gayaKelola.judulBagian}>
        Non-tunai belum terverifikasi
      </h2>
      <p className={gaya.samar}>Dana dianggap masuk setelah cocok dengan mutasi rekening atau laporan QRIS, bukan dari tangkapan layar.</p>
      <Tabel
        keterangan={`Pembayaran QRIS dan transfer yang menunggu verifikasi ${l.tanggal}`}
        kolom={KOLOM_NON_TUNAI}
        keadaan={l.nonTunaiMenunggu.length === 0 ? "kosong" : "normal"}
        kosong={{ judul: "Semua pembayaran non-tunai sudah diverifikasi" }}
      >
        {l.nonTunaiMenunggu.map((n) => (
          <tr key={n.pembayaranId}>
            <td className={gayaLaporan.tanpaPatah}>{n.nomorPesanan}</td>
            <td className={gayaLaporan.tanpaPatah}>{n.nomorSesi}</td>
            <td>{LABEL_METODE[n.metode]}</td>
            <td className={`${gaya.jumlah} ${gayaLaporan.tanpaPatah}`}>{teksRupiah(n.nominalRp)}</td>
            <td>{n.dicatatOleh.nama}</td>
            <td>{waktuSingkat(n.dicatatPada)}</td>
          </tr>
        ))}
      </Tabel>
    </section>
  );
}

async function IsiLaporan({ searchParams }: PropsHalaman): Promise<ReactNode> {
  const [parameter, pelaku] = await Promise.all([searchParams, wajibPelaku()]);
  // Hari ini dihitung saat diminta, bukan saat dibangun.
  await connection();
  const tanggal = bacaTanggal(parameter.tanggal);
  const repositori = repositoriLaporanKasir();
  const hasil = await repositori.harian(pelaku, tanggal);
  if (!hasil.ok) {
    const penjelasan =
      hasil.galat.kode === "AKSES_DITOLAK"
        ? `${hasil.galat.pesan} Transaksi dan tutup kasir dikerjakan di aplikasi Android.`
        : hasil.galat.pesan;
    return <LayarGalat judul="Laporan kasir tidak bisa dibuka" penjelasan={penjelasan} />;
  }
  const l = hasil.data;
  return (
    <>
      <KepalaHalaman
        judul="Laporan harian kasir"
        keterangan={`Sesi kasir yang dibuka pada ${tanggalPanjang(l.tanggal)} (WIB)`}
        aksi={
          <a className={gayaLaporan.tautanTombol} href={`/kasir/csv?tanggal=${l.tanggal}`} download={`laporan-kasir-${l.tanggal}.csv`}>
            Unduh CSV
          </a>
        }
      />
      {repositori.contoh ? (
        <p className={gaya.pesanInfo} role="note">
          DATA CONTOH. Angka di bawah bukan transaksi sungguhan. Data contoh lengkap ada pada{" "}
          <a href={`/kasir?tanggal=${TANGGAL_CONTOH}`}>{tanggalPanjang(TANGGAL_CONTOH)}</a>.
        </p>
      ) : null}
      <form className={`${gaya.saringan} ${gayaLaporan.formTanggal}`} method="get" action="/kasir">
        <label className={gayaLaporan.labelTanggal}>
          Tanggal <input type="date" name="tanggal" defaultValue={l.tanggal} className={gayaLaporan.isianTanggal} />
        </label>
        <button type="submit" className={gayaLaporan.tautanTombol}>
          Tampilkan
        </button>
      </form>
      {l.total.sesiBelumDitutup > 0 ? (
        <p className={gaya.pesanInfo} role="status">
          {l.total.sesiBelumDitutup} sesi masih dibuka. Angka bisa bertambah sampai kasir ditutup.
        </p>
      ) : null}
      <Ringkasan l={l} />
      <KomposisiMetode l={l} />
      <TabelSesi l={l} />
      <TabelProduk l={l} />
      <TabelNonTunai l={l} />
    </>
  );
}

/** Laporan harian kasir untuk Owner dan Manager (TASK-119): penjualan, metode bayar, void, selisih kas, non-tunai. */
export default function HalamanLaporanKasir(props: PropsHalaman): ReactNode {
  return (
    <Suspense fallback={<KerangkaMemuat baris={8} label="Memuat laporan kasir" />}>
      <JagaAkses kode="kasir">
        <IsiLaporan {...props} />
      </JagaAkses>
    </Suspense>
  );
}
