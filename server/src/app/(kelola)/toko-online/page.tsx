import type { Metadata } from "next";
import Link from "next/link";
import { Suspense, type ReactNode } from "react";
import { ChipStatus, ChipWarna, Lencana } from "@/komponen/Kartu";
import { KerangkaMemuat, LayarGalat } from "@/komponen/KeadaanLayar";
import { Tabel, type KolomTabel } from "@/komponen/Tabel";
import { teksRupiah } from "@/komponen/format-rupiah";
import { waktuSingkat } from "@/komponen/format-waktu";
import type { PermintaanPenawaranStaf, PesananStaf } from "@/kontrak/toko-staf/kontrak";
import { LABEL_STATUS_BAYAR } from "@/modul/toko/pembayaran";
import { PERAN_VERIFIKASI } from "@/modul/toko/staf";
import { JagaAkses } from "../_umum/JagaAkses";
import { KepalaHalaman } from "../_umum/KepalaHalaman";
import { bacaPelakuContoh } from "../_umum/peran-contoh";
import {
  bacaTampilan,
  DAFTAR_TAMPILAN,
  kasusTerbuka,
  perluPemeriksaan,
  saringPesanan,
  WARNA_STATUS_BAYAR,
  type Tampilan,
} from "./_data/label-toko-online";
import { repositoriTokoOnline } from "./_data/repositori-toko-online";
import gaya from "../_umum/layar.module.css";
import gayaToko from "./toko-online.module.css";

export const metadata: Metadata = { title: "Toko online · Sistem DAD" };

type PropsHalaman = { searchParams: Promise<Record<string, string | string[] | undefined>> };

const KOLOM_PESANAN: KolomTabel[] = ["Nomor", "Pelanggan", "Total", "Pembayaran", "Status pesanan", "Dibuat"].map(
  (judul) => ({ kunci: judul, judul }),
);
const KOLOM_PENAWARAN: KolomTabel[] = ["Nomor", "Pelanggan", "Kebutuhan", "Dibutuhkan", "Berkas", "Status"].map(
  (judul) => ({ kunci: judul, judul }),
);

function SaringTampilan({ aktif, jumlah }: { aktif: Tampilan; jumlah: Record<Tampilan, number> }): ReactNode {
  return (
    <nav aria-label="Saring pesanan online">
      <ul className={gaya.saringan}>
        {DAFTAR_TAMPILAN.map((t) => (
          <li key={t.kode}>
            <Link
              href={t.kode === "perlu-verifikasi" ? "/toko-online" : `/toko-online?tampil=${t.kode}`}
              scroll={false}
              className={gaya.chipSaring}
              aria-current={t.kode === aktif ? "page" : undefined}
            >
              {t.label} <span className={gaya.jumlah}>({jumlah[t.kode]})</span>
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

function TabelPesanan({ baris, tampil }: { baris: PesananStaf[]; tampil: Tampilan }): ReactNode {
  return (
    <Tabel
      keterangan="Pesanan toko online"
      kolom={KOLOM_PESANAN}
      keadaan={baris.length === 0 ? "kosong" : "normal"}
      kosong={{
        judul: tampil === "perlu-verifikasi" ? "Tidak ada pembayaran yang menunggu verifikasi" : "Tidak ada pesanan di sini",
        penjelasan: "Pesanan baru dari toko online muncul di sini setelah pelanggan checkout atau menyetujui penawaran.",
        aksi: tampil === "semua" ? undefined : <Link href="/toko-online?tampil=semua">Lihat semua pesanan online</Link>,
      }}
    >
      {baris.map((s) => {
        const p = s.pesanan;
        const kasus = kasusTerbuka(s);
        return (
          <tr key={p.nomor}>
            <td>
              <Link href={`/toko-online/${encodeURIComponent(p.nomor)}`} className={gaya.tautanNama}>
                {p.nomor}
              </Link>{" "}
              {p.demo ? <Lencana warna="menunggu">DEMO</Lencana> : null}{" "}
              {perluPemeriksaan(s) ? <Lencana>Perlu pemeriksaan</Lencana> : null}{" "}
              {kasus > 0 ? <Lencana>{`${String(kasus)} kasus terbuka`}</Lencana> : null}
            </td>
            <td>{s.pelanggan.nama}</td>
            <td className={`${gaya.jumlah} ${gayaToko.tanpaPatah}`}>{teksRupiah(p.totalRp)}</td>
            <td>
              <ChipWarna warna={WARNA_STATUS_BAYAR[p.pembayaran.statusBayar]} label={LABEL_STATUS_BAYAR[p.pembayaran.statusBayar]} />
              <span className={gayaToko.baris2}>{p.pembayaran.metode === "TRANSFER" ? "Transfer bank" : "QRIS"}</span>
            </td>
            <td>
              <ChipStatus status={p.status} />
            </td>
            <td className={gayaToko.tanpaPatah}>{waktuSingkat(p.dibuatPada)}</td>
          </tr>
        );
      })}
    </Tabel>
  );
}

function TabelPermintaan({ baris }: { baris: PermintaanPenawaranStaf[] }): ReactNode {
  return (
    <Tabel
      keterangan="Permintaan penawaran dari toko online"
      kolom={KOLOM_PENAWARAN}
      keadaan={baris.length === 0 ? "kosong" : "normal"}
      kosong={{ judul: "Belum ada permintaan penawaran", penjelasan: "Brief dari tombol Minta Penawaran di toko muncul di sini." }}
    >
      {baris.map((r) => (
        <tr key={r.nomor}>
          <td>
            <span className={gaya.judulBaris}>{r.nomor}</span> {r.demo ? <Lencana warna="menunggu">DEMO</Lencana> : null}
            <span className={gayaToko.baris2}>{waktuSingkat(r.dibuatPada)}</span>
          </td>
          <td>
            {r.pelanggan.nama}
            <span className={gayaToko.baris2}>{r.pelanggan.whatsapp}</span>
          </td>
          <td>
            <span className={gaya.judulBaris}>{r.jenisKebutuhan}</span>
            <span className={gayaToko.baris2}>{r.ringkasan}</span>
          </td>
          <td>{r.tanggalDibutuhkan ?? <span className={gaya.samar}>Tidak disebut</span>}</td>
          <td className={gaya.jumlah}>{r.jumlahBerkas}</td>
          <td>
            {r.status === "INQUIRY" ? (
              <ChipWarna warna="menunggu" label="Perlu penawaran" />
            ) : (
              <>
                <ChipWarna warna="dikerjakan" label="Penawaran terkirim" />
                <span className={gayaToko.baris2}>{r.nomorPenawaran}</span>
              </>
            )}
          </td>
        </tr>
      ))}
    </Tabel>
  );
}

async function IsiTokoOnline({ searchParams }: PropsHalaman): Promise<ReactNode> {
  const [parameter, pelaku] = await Promise.all([searchParams, bacaPelakuContoh()]);
  const tampil = bacaTampilan(parameter.tampil);
  const repo = repositoriTokoOnline();
  const [hasil, permintaan] = await Promise.all([repo.daftar(pelaku), repo.permintaanPenawaran(pelaku)]);
  if (!hasil.ok) return <LayarGalat judul="Pesanan online gagal dimuat" penjelasan={hasil.galat.pesan} />;
  if (!permintaan.ok) return <LayarGalat judul="Permintaan penawaran gagal dimuat" penjelasan={permintaan.galat.pesan} />;

  const jumlah = Object.fromEntries(
    DAFTAR_TAMPILAN.map((t) => [
      t.kode,
      t.kode === "penawaran" ? permintaan.data.filter((r) => r.status === "INQUIRY").length : saringPesanan(hasil.data, t.kode).length,
    ]),
  ) as Record<Tampilan, number>;

  return (
    <>
      <p className={gaya.pesanInfo} role="note">
        Data DEMO. Hanya pembayaran berstatus Terverifikasi yang masuk antrean kasir DAD. Integrasi POS eksternal belum
        dikonfigurasi.
      </p>
      <div className={gaya.bilahAlat}>
        <SaringTampilan aktif={tampil} jumlah={jumlah} />
      </div>
      {tampil === "penawaran" ? (
        <TabelPermintaan baris={permintaan.data} />
      ) : (
        <TabelPesanan baris={saringPesanan(hasil.data, tampil)} tampil={tampil} />
      )}
    </>
  );
}

async function AksiKepala(): Promise<ReactNode> {
  const pelaku = await bacaPelakuContoh();
  if (!PERAN_VERIFIKASI.includes(pelaku.peran)) return null;
  return (
    <div className={gaya.aksiBaris}>
      <Link href="/toko-online/pengaturan" className={gayaToko.tautanTombol}>
        Pengaturan toko
      </Link>
      <Link href="/toko-online/produk" className={gayaToko.tautanTombol}>
        Produk toko
      </Link>
      <Link href="/toko-online/rekonsiliasi" className={gayaToko.tautanTombol}>
        Rekonsiliasi harian
      </Link>
      <Link href="/toko-online/checklist" className={gayaToko.tautanTombol}>
        Checklist produksi
      </Link>
    </div>
  );
}

/** Pesanan toko online untuk staf (TASK-132): verifikasi pembayaran, kasus, permintaan penawaran. */
export default function HalamanTokoOnline(props: PropsHalaman): ReactNode {
  return (
    <>
      <KepalaHalaman
        judul="Toko online"
        keterangan="Pesanan dari toko online, verifikasi pembayaran, dan permintaan penawaran."
        aksi={
          <Suspense fallback={null}>
            <AksiKepala />
          </Suspense>
        }
      />
      <Suspense fallback={<KerangkaMemuat baris={6} label="Memuat pesanan online" />}>
        <JagaAkses kode="toko-online">
          <IsiTokoOnline {...props} />
        </JagaAkses>
      </Suspense>
    </>
  );
}
