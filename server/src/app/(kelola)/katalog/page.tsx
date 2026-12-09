import type { Metadata } from "next";
import Link from "next/link";
import { Suspense, type ReactNode } from "react";
import { ChipWarna, Lencana } from "@/komponen/Kartu";
import { LayarGalat } from "@/komponen/KeadaanLayar";
import { Tabel, type KolomTabel } from "@/komponen/Tabel";
import type { ProdukKelola } from "@/kontrak/master-produk/kontrak";
import { JagaAkses } from "../_umum/JagaAkses";
import { KepalaHalaman } from "../_umum/KepalaHalaman";
import { bacaPelakuContoh } from "../_umum/peran-contoh";
import { PERAN_KELOLA_PRODUK } from "./_data/aturan-produk";
import {
  adalahJalur,
  adalahStatusProduk,
  DAFTAR_STATUS_PRODUK,
  LABEL_JALUR,
  LABEL_STATUS_PRODUK,
  WARNA_STATUS_PRODUK,
  type Jalur,
  type StatusProduk,
} from "./_data/label-produk";
import { repositoriMasterProduk } from "./_data/repositori-master-produk";
import gayaKelola from "../_umum/kelola.module.css";
import gaya from "../_umum/layar.module.css";

export const metadata: Metadata = { title: "Katalog dan harga · Sistem DAD" };

type PropsHalaman = { searchParams: Promise<Record<string, string | string[] | undefined>> };

const KOLOM: KolomTabel[] = ["Kode", "Produk", "Jalur", "Kategori", "Satuan", "Harga", "Checklist", "Status"].map((judul) => ({
  kunci: judul,
  judul,
}));

interface Saringan {
  status: StatusProduk | null;
  jalur: Jalur | null;
}

function alamat(s: Saringan): string {
  const parameter = new URLSearchParams();
  if (s.status !== null) parameter.set("status", s.status);
  if (s.jalur !== null) parameter.set("jalur", s.jalur);
  const teks = parameter.toString();
  return teks === "" ? "/katalog" : `/katalog?${teks}`;
}

function ChipSaring({ href, aktif, children }: { href: string; aktif: boolean; children: ReactNode }): ReactNode {
  return (
    <li>
      <Link href={href} scroll={false} className={gaya.chipSaring} aria-current={aktif ? "page" : undefined}>
        {children}
      </Link>
    </li>
  );
}

function SaringKatalog({ saringan, produk }: { saringan: Saringan; produk: ProdukKelola[] }): ReactNode {
  const sejalur = saringan.jalur === null ? produk : produk.filter((p) => p.jalur === saringan.jalur);
  const jumlah = (status: StatusProduk | null) => (status === null ? sejalur.length : sejalur.filter((p) => p.status === status).length);
  return (
    <div className={gaya.bilahAlat}>
      <nav aria-label="Saring status produk">
        <ul className={gaya.saringan}>
          {[null, ...DAFTAR_STATUS_PRODUK].map((status) => (
            <ChipSaring key={status ?? "semua"} href={alamat({ ...saringan, status })} aktif={saringan.status === status}>
              {status === null ? "Semua" : LABEL_STATUS_PRODUK[status]} <span className={gaya.jumlah}>({jumlah(status)})</span>
            </ChipSaring>
          ))}
        </ul>
      </nav>
      <nav aria-label="Saring jalur produk">
        <ul className={gaya.saringan}>
          {([null, "CETAK", "PROYEK"] as const).map((jalur) => (
            <ChipSaring key={jalur ?? "semua"} href={alamat({ ...saringan, jalur })} aktif={saringan.jalur === jalur}>
              {jalur === null ? "Semua jalur" : `Jalur ${LABEL_JALUR[jalur]}`}
            </ChipSaring>
          ))}
        </ul>
      </nav>
    </div>
  );
}

function SelHarga({ p }: { p: ProdukKelola }): ReactNode {
  const menunggu = p.varian.filter((v) => v.hargaMenunggu !== null).length;
  return (
    <>
      {p.adaHarga ? "Ada harga resmi" : <span className={gaya.samar}>Lewat penawaran</span>}
      {menunggu > 0 ? (
        <>
          {" "}
          <Lencana warna="menunggu">{menunggu} usulan menunggu</Lencana>
        </>
      ) : null}
    </>
  );
}

async function IsiKatalog({ searchParams }: PropsHalaman): Promise<ReactNode> {
  const [parameter, pelaku] = await Promise.all([searchParams, bacaPelakuContoh()]);
  const saringan: Saringan = {
    status: adalahStatusProduk(parameter.status) ? parameter.status : null,
    jalur: adalahJalur(parameter.jalur) ? parameter.jalur : null,
  };
  const hasil = await repositoriMasterProduk().daftar(pelaku);
  if (!hasil.ok) return <LayarGalat judul="Katalog gagal dimuat" penjelasan={hasil.galat.pesan} />;

  const baris = hasil.data.filter(
    (p) => (saringan.status === null || p.status === saringan.status) && (saringan.jalur === null || p.jalur === saringan.jalur),
  );
  const bolehKelola = PERAN_KELOLA_PRODUK.has(pelaku.peran);
  const tersaring = saringan.status !== null || saringan.jalur !== null;

  return (
    <>
      <SaringKatalog saringan={saringan} produk={hasil.data} />
      {bolehKelola ? (
        <div className={gaya.bilahAlat}>
          <span />
          <Link href="/katalog/baru" className={gayaKelola.tautanAksi}>
            Tambah produk
          </Link>
        </div>
      ) : null}
      <Tabel
        keterangan="Daftar master produk"
        kolom={KOLOM}
        keadaan={baris.length === 0 ? "kosong" : "normal"}
        kosong={{
          judul: "Tidak ada produk dengan saringan ini",
          penjelasan: "Ubah saringan status atau jalur untuk melihat produk lain.",
          aksi: tersaring ? <Link href="/katalog">Lihat semua produk</Link> : undefined,
        }}
      >
        {baris.map((p) => {
          const terpenuhi = p.checklist.filter((c) => c.terpenuhi).length;
          return (
            <tr key={p.id}>
              <td className={gaya.jumlah}>{p.kode}</td>
              <td>
                <Link href={`/katalog/${p.kode}`} className={gaya.tautanNama} data-testid="tautan-produk">
                  {p.nama}
                </Link>
              </td>
              <td data-testid="sel-jalur">{LABEL_JALUR[p.jalur]}</td>
              <td>{p.kategori}</td>
              <td>{p.satuanJual}</td>
              <td>
                <SelHarga p={p} />
              </td>
              <td className={gaya.jumlah}>
                {terpenuhi}/{p.checklist.length}
              </td>
              <td>
                <ChipWarna warna={WARNA_STATUS_PRODUK[p.status]} label={LABEL_STATUS_PRODUK[p.status]} />
              </td>
            </tr>
          );
        })}
      </Tabel>
    </>
  );
}

/**
 * Master produk dan harga (F-018, F-019; MST-02, MST-03, MST-05). Owner mengelola produk dan aktivasi; Manager
 * dan Admin mengusulkan harga lewat persetujuan; Periklanan melihat saja (keputusan N34). Saringan di URL
 * sehingga tombol kembali dan muat ulang memulihkannya.
 */
export default function HalamanKatalog({ searchParams }: PropsHalaman): ReactNode {
  return (
    <>
      <KepalaHalaman
        judul="Katalog dan harga"
        keterangan="Produk dua jalur, varian, harga resmi, dan checklist aktivasi. Data contoh, harga rekaan (N31)."
      />
      <Suspense fallback={<Tabel keterangan="Daftar master produk" kolom={KOLOM} keadaan="memuat" />}>
        <JagaAkses kode="katalog">
          <IsiKatalog searchParams={searchParams} />
        </JagaAkses>
      </Suspense>
    </>
  );
}
