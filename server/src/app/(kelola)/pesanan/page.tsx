import type { Metadata } from "next";
import Link from "next/link";
import { Suspense, type ReactNode } from "react";
import { Ikon } from "@/komponen/ikon";
import { ChipStatus } from "@/komponen/Kartu";
import { LembarSamping, TautanLembar } from "@/komponen/LembarSamping";
import { Paginasi, Tabel, type KolomTabel } from "@/komponen/Tabel";
import { JagaAkses } from "../_umum/JagaAkses";
import { KepalaHalaman } from "../_umum/KepalaHalaman";
import { cariPesananContoh, LABEL_JALUR, PESANAN_CONTOH } from "./_data/pesanan-contoh";
import {
  bacaSaringan,
  terapkanSaringan,
  tulisQuery,
  ubahSaringan,
  type KolomUrut,
  type ParameterUrl,
  type SaringanPesanan,
} from "./_data/saringan-pesanan";
import { FormSaringPesanan } from "./FormSaringPesanan";
import { hariIniWib, RincianPesanan, Tenggat } from "./RincianPesanan";
import gaya from "./pesanan.module.css";

export const metadata: Metadata = { title: "Pesanan · Sistem DAD" };

type PropsHalaman = { searchParams: Promise<ParameterUrl> };

const KOLOM_MEMUAT: KolomTabel[] = ["Nomor", "Pelanggan", "Produk", "Jalur", "Status", "Tenggat", "Aksi"].map((judul) => ({
  kunci: judul,
  judul,
}));

const alamat = (saringan: SaringanPesanan): string => `/pesanan${tulisQuery(saringan)}`;

/** Kolom yang bisa diurutkan; mengetuk kolom aktif membalik arah. */
function kolomUrut(saringan: SaringanPesanan, kunci: KolomUrut, judul: string): KolomTabel {
  const aktif = saringan.urut === kunci;
  const arahBaru = aktif && saringan.arah === "naik" ? "turun" : "naik";
  return {
    kunci,
    judul,
    urut: {
      href: alamat(ubahSaringan(saringan, { urut: kunci, arah: arahBaru })),
      arah: aktif ? (saringan.arah === "naik" ? "ascending" : "descending") : "none",
    },
  };
}

async function IsiPesanan({ searchParams }: PropsHalaman): Promise<ReactNode> {
  const parameter = await searchParams;
  const saringan = bacaSaringan(parameter);
  const hasil = terapkanSaringan(PESANAN_CONTOH, saringan);
  const hariIni = await hariIniWib();
  const nomorLembar = typeof parameter.lembar === "string" ? parameter.lembar : undefined;
  const pesananLembar = nomorLembar === undefined ? undefined : cariPesananContoh(nomorLembar);
  const adaSaringan = saringan.status !== null || saringan.jalur !== null || saringan.cari !== "";

  const kolom: KolomTabel[] = [
    kolomUrut(saringan, "nomor", "Nomor"),
    kolomUrut(saringan, "pelanggan", "Pelanggan"),
    { kunci: "produk", judul: "Produk" },
    { kunci: "jalur", judul: "Jalur" },
    { kunci: "status", judul: "Status" },
    kolomUrut(saringan, "tenggat", "Tenggat"),
    { kunci: "aksi", judul: "Aksi" },
  ];

  return (
    <>
      {/* Kunci dari alamat: formulir dibuat ulang saat tombol kembali mengubah saringan, jadi isinya ikut pulih. */}
      <FormSaringPesanan key={tulisQuery(saringan)} saringan={saringan} />
      <Tabel
        keterangan="Daftar pesanan"
        kolom={kolom}
        keadaan={hasil.total === 0 ? "kosong" : "normal"}
        kosong={{
          judul: adaSaringan ? "Tidak ada pesanan yang cocok" : "Belum ada pesanan",
          penjelasan: adaSaringan
            ? "Ubah atau hapus saringan untuk melihat pesanan lain."
            : "Pesanan dibuat dari penawaran yang disetujui atau dari kasir.",
          aksi: adaSaringan ? <Link href="/pesanan">Hapus semua saringan</Link> : undefined,
        }}
      >
        {hasil.baris.map((p) => (
          <tr key={p.nomor}>
            <td>
              <Link href={`/pesanan/${p.nomor}`} className={gaya.nomor} data-testid="tautan-detail">
                {p.nomor}
              </Link>
            </td>
            <td>{p.pelanggan}</td>
            <td>{p.produk}</td>
            <td data-testid="sel-jalur">{LABEL_JALUR[p.jalur]}</td>
            <td>
              <ChipStatus status={p.status} />
            </td>
            <td>
              <Tenggat pesanan={p} hariIni={hariIni} />
            </td>
            <td>
              <TautanLembar
                href={`${alamat(saringan)}${tulisQuery(saringan) === "" ? "?" : "&"}lembar=${encodeURIComponent(p.nomor)}`}
                className={gaya.lihatCepat}
                aria-label={`Lihat cepat ${p.nomor}`}
                title="Lihat cepat"
              >
                <Ikon nama="titikTiga" ukuran={20} />
              </TautanLembar>
            </td>
          </tr>
        ))}
      </Tabel>
      <Paginasi
        halaman={hasil.halaman}
        jumlahHalaman={hasil.jumlahHalaman}
        total={hasil.total}
        satuan="pesanan"
        hrefSebelumnya={hasil.halaman > 1 ? alamat(ubahSaringan(saringan, { halaman: hasil.halaman - 1 })) : null}
        hrefBerikutnya={
          hasil.halaman < hasil.jumlahHalaman ? alamat(ubahSaringan(saringan, { halaman: hasil.halaman + 1 })) : null
        }
      />
      {pesananLembar !== undefined ? (
        <LembarSamping key={pesananLembar.nomor} judul={`Ringkasan pesanan ${pesananLembar.nomor}`} hrefTutup={alamat(saringan)}>
          <RincianPesanan pesanan={pesananLembar} hariIni={hariIni} />
          <p className={gaya.aksiLembar}>
            <Link href={`/pesanan/${pesananLembar.nomor}`} className={gaya.nomor}>
              Buka detail pesanan
            </Link>
          </p>
        </LembarSamping>
      ) : null}
    </>
  );
}

/**
 * Daftar pesanan (kerangka TASK-008) dengan data contoh. Saringan, kata cari, urutan, halaman,
 * dan lembar samping yang terbuka semuanya ada di URL (WEB-02, WEB-03).
 */
export default function HalamanPesanan({ searchParams }: PropsHalaman): ReactNode {
  return (
    <>
      <KepalaHalaman judul="Pesanan" keterangan="Data contoh. Pesanan asli tersambung setelah modul Pesanan dibuat." />
      <Suspense fallback={<Tabel keterangan="Daftar pesanan" kolom={KOLOM_MEMUAT} keadaan="memuat" />}>
        <JagaAkses kode="pesanan">
          <IsiPesanan searchParams={searchParams} />
        </JagaAkses>
      </Suspense>
    </>
  );
}
